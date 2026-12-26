import { Router } from "express";
import jwt from "jsonwebtoken";
import rateLimit from "express-rate-limit";
import { ChannelType, EmbedBuilder, PermissionFlagsBits } from "discord.js";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.js";
import { asyncHandler, HttpError } from "../utils/http.js";
import { validateBody } from "../middleware/validate.js";
import { prisma } from "../config/prisma.js";
import { resolveMobileAccess, isMobileStaff, canAccessMobileTicket, mobileRoleIds } from "../services/mobileAccess.js";
import { buildTicketButtons, sendLogTranscript } from "../bot/client.js";
import { env } from "../config/env.js";

export const mobileRouter = Router();
export const guestSupportRouter = Router();
mobileRouter.use(requireAuth);

const ticketInput = z.object({ categoryId: z.string().min(1), details: z.string().max(2000).optional().or(z.literal("")) });
const messageInput = z.object({ content: z.string().trim().min(1).max(2000) });
const supportInput = z.object({ message: z.string().trim().min(1).max(4000) });
const guestSupportInput = z.object({
  email: z.string().trim().email().max(254),
  message: z.string().trim().min(1).max(4000)
});

const guestSupportLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 5, standardHeaders: true, legacyHeaders: false });

const getGuestTicket = async (req) => {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, "");
  if (!token) throw new HttpError(401, "Support conversation access is required.");
  let payload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET);
  } catch {
    throw new HttpError(401, "This support conversation link has expired. Contact support to reopen it.");
  }
  if (payload.scope !== "guest-support" || payload.ticketId !== req.params.ticketId) {
    throw new HttpError(403, "You do not have access to this conversation.");
  }
  const ticket = await prisma.ticket.findFirst({ where: { id: payload.ticketId, guildId: payload.guildId } });
  if (!ticket) throw new HttpError(404, "Support conversation not found.");
  return { ticket, email: payload.email };
};

const readGuestMessages = async (access, ticket) => {
  const channel = await access.guild.channels.fetch(ticket.channelId).catch(() => null);
  if (!channel?.isTextBased()) throw new HttpError(404, "Support conversation is unavailable.");
  const messages = await channel.messages.fetch({ limit: 50 });
  return [...messages.values()].reverse().map((message) => ({
    id: message.id,
    content: message.content,
    author: message.author.username,
    avatar: message.author.avatar ? `https://cdn.discordapp.com/avatars/${message.author.id}/${message.author.avatar}.png?size=64` : null,
    isBot: message.author.bot,
    createdAt: message.createdAt,
    attachments: [...message.attachments.values()].map((attachment) => ({ name: attachment.name, url: attachment.url })),
    embeds: message.embeds.map((embed) => ({ title: embed.title, description: embed.description }))
  }));
};

guestSupportRouter.post("/", guestSupportLimiter, validateBody(guestSupportInput), asyncHandler(async (req, res) => {
  const email = req.body.email.toLowerCase();
  const access = await resolveMobileAccess({ id: null, discordId: null, username: email.split("@")[0], email });
  if (!access.setting.ticketsEnabled) throw new HttpError(409, "Portal support is currently unavailable.");
  const staffRoleIds = [...new Set([
    ...(Array.isArray(access.setting.ticketStaffRoleIds) ? access.setting.ticketStaffRoleIds.filter(Boolean) : []),
    mobileRoleIds.owner,
    mobileRoleIds.assistant
  ])];
  const username = email.split("@")[0].toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").slice(0, 40) || "guest";
  const channel = await access.guild.channels.create({
    name: `support-${username}`,
    type: ChannelType.GuildText,
    parent: access.setting.ticketCategoryId || undefined,
    topic: `DEVCORE_TICKET owner: portalguest:true portalemail:${email} category:support status:open`,
    permissionOverwrites: [
      { id: access.guild.id, deny: [PermissionFlagsBits.ViewChannel] },
      ...staffRoleIds.map((id) => ({ id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles, PermissionFlagsBits.EmbedLinks, PermissionFlagsBits.ManageMessages] })),
      { id: access.client.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles, PermissionFlagsBits.EmbedLinks, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ManageMessages] }
    ]
  });
  const ticket = await prisma.ticket.create({
    data: { guildId: access.savedGuild.id, channelId: channel.id, subject: "Kontakt administracije" }
  });
  const embed = new EmbedBuilder()
    .setTitle("Novi razgovor s administracijom")
    .setDescription(req.body.message)
    .setColor(0x5865f2)
    .addFields({ name: "Email korisnika", value: email, inline: true })
    .setTimestamp();
  await channel.send({
    content: staffRoleIds.map((id) => `<@&${id}>`).join(" "),
    embeds: [embed],
    components: buildTicketButtons(),
    allowedMentions: { roles: staffRoleIds }
  });
  const token = jwt.sign({ scope: "guest-support", ticketId: ticket.id, guildId: access.savedGuild.id, email }, env.JWT_SECRET, { expiresIn: "365d" });
  res.status(201).json({ ticketId: ticket.id, token, status: ticket.status, messages: await readGuestMessages(access, ticket) });
}));

guestSupportRouter.get("/:ticketId", asyncHandler(async (req, res) => {
  const { ticket, email } = await getGuestTicket(req);
  const access = await resolveMobileAccess({ id: null, discordId: null, username: email.split("@")[0], email });
  res.json({ ticketId: ticket.id, status: ticket.status, messages: await readGuestMessages(access, ticket) });
}));

guestSupportRouter.post("/:ticketId/messages", validateBody(messageInput), asyncHandler(async (req, res) => {
  const { ticket, email } = await getGuestTicket(req);
  if (ticket.status !== "OPEN") throw new HttpError(409, "This conversation has been closed by the administration.");
  const access = await resolveMobileAccess({ id: null, discordId: null, username: email.split("@")[0], email });
  const channel = await access.guild.channels.fetch(ticket.channelId).catch(() => null);
  if (!channel?.isTextBased()) throw new HttpError(404, "Support conversation is unavailable.");
  const message = await channel.send({ content: `**${email} · Portal:**\n${req.body.content}`, allowedMentions: { parse: [] } });
  res.status(201).json({ id: message.id, createdAt: message.createdAt });
}));

const getTicket = async (access, ticketId) => {
  const ticket = await prisma.ticket.findFirst({ where: { id: ticketId, guildId: access.savedGuild.id } });
  if (!ticket) throw new HttpError(404, "Ticket not found.");
  if (!canAccessMobileTicket(access, ticket)) throw new HttpError(403, "You do not have access to this ticket.");
  return ticket;
};

mobileRouter.get("/bootstrap", asyncHandler(async (req, res) => {
  const access = await resolveMobileAccess(req.user);
  const where = isMobileStaff(access)
    ? { guildId: access.savedGuild.id }
    : access.user.discordId
      ? { guildId: access.savedGuild.id, openerDiscordId: access.user.discordId }
      : { guildId: access.savedGuild.id, openerUserId: access.user.id };
  const tickets = await prisma.ticket.findMany({
    where,
    orderBy: { updatedAt: "desc" },
    take: 100,
    include: { openerUser: { select: { email: true, username: true } } }
  });
  const avatar = access.member?.user.avatar
    ? `https://cdn.discordapp.com/avatars/${access.member.id}/${access.member.user.avatar}.png?size=128`
    : null;
  res.json({
    role: access.role,
    user: { id: access.user.discordId || access.user.id, username: access.member?.user.username || access.user.username, email: access.user.email, avatar },
    guild: { id: access.guild.id, name: access.guild.name, icon: access.guild.icon },
    ticketsEnabled: access.setting.ticketsEnabled,
    services: Array.isArray(access.setting.ticketCategories) ? access.setting.ticketCategories : [],
    tickets
  });
}));

mobileRouter.get("/users", asyncHandler(async (req, res) => {
  const access = await resolveMobileAccess(req.user);
  if (access.role !== "OWNER") throw new HttpError(403, "Only the owner can view portal users.");
  const users = await prisma.user.findMany({
    where: { email: { not: null }, passwordHash: { not: null } },
    orderBy: { createdAt: "desc" },
    select: { id: true, email: true, username: true, createdAt: true }
  });
  res.json(users);
}));

mobileRouter.post("/tickets", validateBody(ticketInput), asyncHandler(async (req, res) => {
  const access = await resolveMobileAccess(req.user);
  if (!access.setting.ticketsEnabled) throw new HttpError(409, "Ticket system is currently unavailable.");
  const category = (Array.isArray(access.setting.ticketCategories) ? access.setting.ticketCategories : [])
    .find((item) => item.id === req.body.categoryId);
  if (!category) throw new HttpError(404, "This service is no longer available.");

  const existing = await prisma.ticket.findFirst({
    where: {
      guildId: access.savedGuild.id,
      status: "OPEN",
      ...(access.user.discordId ? { openerDiscordId: access.user.discordId } : { openerUserId: access.user.id })
    }
  });
  if (existing) throw new HttpError(409, "You already have an open ticket.", { ticketId: existing.id });

  const staffRoleIds = [...new Set([
    ...(Array.isArray(access.setting.ticketStaffRoleIds) ? access.setting.ticketStaffRoleIds.filter(Boolean) : []),
    mobileRoleIds.owner,
    mobileRoleIds.assistant
  ])];
  const channel = await access.guild.channels.create({
    name: `ticket-${(access.member?.user.username || access.user.username).toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").slice(0, 75)}`,
    type: ChannelType.GuildText,
    parent: category.categoryId || access.setting.ticketCategoryId || undefined,
    topic: `DEVCORE_TICKET owner:${access.user.discordId || ""} portaluser:${access.user.id} portalemail:${access.user.email || ""} category:${category.id} status:open`,
    permissionOverwrites: [
      { id: access.guild.id, deny: [PermissionFlagsBits.ViewChannel] },
      ...(access.member ? [{ id: access.member.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles, PermissionFlagsBits.EmbedLinks] }] : []),
      ...staffRoleIds.map((id) => ({ id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles, PermissionFlagsBits.EmbedLinks, PermissionFlagsBits.ManageMessages] })),
      { id: access.client.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles, PermissionFlagsBits.EmbedLinks, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ManageMessages] }
    ]
  });

  const ticket = await prisma.ticket.create({
    data: {
      guildId: access.savedGuild.id,
      openerDiscordId: access.user.discordId,
      openerUserId: access.user.discordId ? null : access.user.id,
      channelId: channel.id,
      subject: category.label
    }
  });
  const serviceList = Array.isArray(category.services) && category.services.length
    ? category.services.map((service) => `• ${service}`).join("\n")
    : category.description || "The support team will help with your request.";
  const embed = new EmbedBuilder()
    .setTitle(`${category.emoji || "🎫"} ${category.label}`)
    .setDescription(req.body.details || "Opiši svoj zahtjev što detaljnije kako bi ti tim mogao pomoći.")
    .setColor(0x5865f2)
    .addFields(
      { name: "Korisnik", value: access.member ? `<@${access.member.id}>` : `${access.user.username} (${access.user.email})`, inline: true },
      { name: "Usluga", value: category.label, inline: true },
      { name: "Uključeno", value: serviceList.slice(0, 1024), inline: false }
    )
    .setTimestamp();
  await channel.send({
    content: `${access.member ? `<@${access.member.id}> ` : ""}${staffRoleIds.map((id) => `<@&${id}>`).join(" ")}`,
    embeds: [embed],
    components: buildTicketButtons(),
    allowedMentions: { users: access.member ? [access.member.id] : [], roles: staffRoleIds }
  });

  res.status(201).json({ ...ticket, channelUrl: `https://discord.com/channels/${access.guild.id}/${channel.id}` });
}));

mobileRouter.post("/support", validateBody(supportInput), asyncHandler(async (req, res) => {
  const access = await resolveMobileAccess(req.user);
  if (!access.setting.ticketsEnabled) throw new HttpError(409, "Portal support is currently unavailable.");
  const ownerWhere = access.user.discordId
    ? { openerDiscordId: access.user.discordId }
    : { openerUserId: access.user.id };
  const existing = await prisma.ticket.findFirst({
    where: { guildId: access.savedGuild.id, status: "OPEN", ...ownerWhere }
  });
  if (existing) throw new HttpError(409, "You already have an open conversation.", { ticketId: existing.id });

  const staffRoleIds = [...new Set([
    ...(Array.isArray(access.setting.ticketStaffRoleIds) ? access.setting.ticketStaffRoleIds.filter(Boolean) : []),
    mobileRoleIds.owner,
    mobileRoleIds.assistant
  ])];
  const username = access.member?.user.username || access.user.username;
  const channel = await access.guild.channels.create({
    name: `support-${username.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").slice(0, 75)}`,
    type: ChannelType.GuildText,
    parent: access.setting.ticketCategoryId || undefined,
    topic: `DEVCORE_TICKET owner:${access.user.discordId || ""} portaluser:${access.user.id} portalemail:${access.user.email || ""} category:support status:open`,
    permissionOverwrites: [
      { id: access.guild.id, deny: [PermissionFlagsBits.ViewChannel] },
      ...(access.member ? [{ id: access.member.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles, PermissionFlagsBits.EmbedLinks] }] : []),
      ...staffRoleIds.map((id) => ({ id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles, PermissionFlagsBits.EmbedLinks, PermissionFlagsBits.ManageMessages] })),
      { id: access.client.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles, PermissionFlagsBits.EmbedLinks, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ManageMessages] }
    ]
  });

  const ticket = await prisma.ticket.create({
    data: {
      guildId: access.savedGuild.id,
      openerDiscordId: access.user.discordId,
      openerUserId: access.user.discordId ? null : access.user.id,
      channelId: channel.id,
      subject: "Kontakt administracije"
    }
  });
  const embed = new EmbedBuilder()
    .setTitle("Novi razgovor s administracijom")
    .setDescription(req.body.message)
    .setColor(0x5865f2)
    .addFields({
      name: "Korisnik",
      value: access.member ? `<@${access.member.id}>` : `${access.user.username} (${access.user.email})`,
      inline: true
    })
    .setTimestamp();
  await channel.send({
    content: `${access.member ? `<@${access.member.id}> ` : ""}${staffRoleIds.map((id) => `<@&${id}>`).join(" ")}`,
    embeds: [embed],
    components: buildTicketButtons(),
    allowedMentions: { users: access.member ? [access.member.id] : [], roles: staffRoleIds }
  });

  res.status(201).json({ ...ticket, channelUrl: `https://discord.com/channels/${access.guild.id}/${channel.id}` });
}));

mobileRouter.get("/tickets/:ticketId/messages", asyncHandler(async (req, res) => {
  const access = await resolveMobileAccess(req.user);
  const ticket = await getTicket(access, req.params.ticketId);
  if (!ticket.channelId) return res.json([]);
  const channel = await access.guild.channels.fetch(ticket.channelId).catch(() => null);
  if (!channel?.isTextBased()) throw new HttpError(404, "Discord ticket channel is unavailable.");
  const messages = await channel.messages.fetch({ limit: 50 });
  res.json([...messages.values()].reverse().map((message) => ({
    id: message.id,
    content: message.content,
    author: message.author.username,
    authorId: message.author.id,
    avatar: message.author.avatar ? `https://cdn.discordapp.com/avatars/${message.author.id}/${message.author.avatar}.png?size=64` : null,
    isBot: message.author.bot,
    createdAt: message.createdAt,
    attachments: [...message.attachments.values()].map((attachment) => ({ name: attachment.name, url: attachment.url })),
    embeds: message.embeds.map((embed) => ({ title: embed.title, description: embed.description }))
  })));
}));

mobileRouter.post("/tickets/:ticketId/messages", validateBody(messageInput), asyncHandler(async (req, res) => {
  const access = await resolveMobileAccess(req.user);
  const ticket = await getTicket(access, req.params.ticketId);
  if (ticket.status !== "OPEN") throw new HttpError(409, "This ticket is closed.");
  const channel = await access.guild.channels.fetch(ticket.channelId).catch(() => null);
  if (!channel?.isTextBased()) throw new HttpError(404, "Discord ticket channel is unavailable.");
  const message = await channel.send({
    content: `**${access.member?.user.username || access.user.username} · Portal:**\n${req.body.content}`,
    allowedMentions: { parse: [] }
  });
  res.status(201).json({ id: message.id, createdAt: message.createdAt });
}));

mobileRouter.post("/tickets/:ticketId/close", asyncHandler(async (req, res) => {
  const access = await resolveMobileAccess(req.user);
  if (!isMobileStaff(access)) throw new HttpError(403, "Only administration can close conversations.");
  const ticket = await getTicket(access, req.params.ticketId);
  if (ticket.status === "CLOSED") return res.json({ ...ticket, status: "CLOSED" });
  const channel = await access.guild.channels.fetch(ticket.channelId).catch(() => null);
  if (!channel?.isTextBased()) throw new HttpError(404, "Discord ticket channel is unavailable.");
  const actor = access.member?.user || { id: access.user.id, username: access.user.email || access.user.username };
  await sendLogTranscript(access.guild, channel, access.setting, "Zatvoren iz mobilne aplikacije", actor).catch((error) => {
    console.error("Mobile ticket transcript failed:", error.message);
  });
  if (ticket.openerDiscordId) await channel.permissionOverwrites.edit(ticket.openerDiscordId, { SendMessages: false, AttachFiles: false }).catch(() => undefined);
  const opener = ticket.openerDiscordId ? await access.guild.members.fetch(ticket.openerDiscordId).catch(() => null) : null;
  await opener?.send({ embeds: [new EmbedBuilder()
    .setTitle("🔒 Ticket zatvoren")
    .setDescription(`Tvoj ticket **#${channel.name}** je zatvoren. Transcript je spremljen u log kanal.`)
    .setColor(0x5865f2)
    .setTimestamp()] }).catch(() => undefined);
  await channel.setTopic(`${channel.topic || ""} status:closed`.replace("status:open", "status:closed")).catch(() => undefined);
  await prisma.ticket.update({ where: { id: ticket.id }, data: { status: "CLOSED" } });
  const messages = await channel.messages.fetch({ limit: 50 }).catch(() => null);
  const controls = messages?.find((message) => message.author.id === access.client.user.id && message.components.length);
  await controls?.edit({ components: buildTicketButtons(true) }).catch(() => undefined);
  res.json({ ...ticket, status: "CLOSED" });
}));
