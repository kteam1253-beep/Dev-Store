import { Router } from "express";
import { ChannelType, EmbedBuilder, PermissionFlagsBits } from "discord.js";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.js";
import { asyncHandler, HttpError } from "../utils/http.js";
import { validateBody } from "../middleware/validate.js";
import { prisma } from "../config/prisma.js";
import { resolveMobileAccess, isMobileStaff, canAccessMobileTicket, mobileRoleIds } from "../services/mobileAccess.js";
import { buildTicketButtons, sendLogTranscript } from "../bot/client.js";

export const mobileRouter = Router();
mobileRouter.use(requireAuth);

const ticketInput = z.object({ categoryId: z.string().min(1), details: z.string().max(2000).optional().or(z.literal("")) });
const messageInput = z.object({ content: z.string().trim().min(1).max(2000) });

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
    : { guildId: access.savedGuild.id, openerDiscordId: access.member.id };
  const tickets = await prisma.ticket.findMany({ where, orderBy: { updatedAt: "desc" }, take: 100 });
  const avatar = access.member.user.avatar
    ? `https://cdn.discordapp.com/avatars/${access.member.id}/${access.member.user.avatar}.png?size=128`
    : null;
  res.json({
    role: access.role,
    user: { id: access.member.id, username: access.member.user.username, avatar },
    guild: { id: access.guild.id, name: access.guild.name, icon: access.guild.icon },
    ticketsEnabled: access.setting.ticketsEnabled,
    services: Array.isArray(access.setting.ticketCategories) ? access.setting.ticketCategories : [],
    tickets
  });
}));

mobileRouter.post("/tickets", validateBody(ticketInput), asyncHandler(async (req, res) => {
  const access = await resolveMobileAccess(req.user);
  if (!access.setting.ticketsEnabled) throw new HttpError(409, "Ticket system is currently unavailable.");
  const category = (Array.isArray(access.setting.ticketCategories) ? access.setting.ticketCategories : [])
    .find((item) => item.id === req.body.categoryId);
  if (!category) throw new HttpError(404, "This service is no longer available.");

  const existing = await prisma.ticket.findFirst({
    where: { guildId: access.savedGuild.id, openerDiscordId: access.member.id, status: "OPEN" }
  });
  if (existing) throw new HttpError(409, "You already have an open ticket.", { ticketId: existing.id });

  const staffRoleIds = [...new Set([
    ...(Array.isArray(access.setting.ticketStaffRoleIds) ? access.setting.ticketStaffRoleIds.filter(Boolean) : []),
    mobileRoleIds.owner,
    mobileRoleIds.assistant
  ])];
  const channel = await access.guild.channels.create({
    name: `ticket-${access.member.user.username.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").slice(0, 75)}`,
    type: ChannelType.GuildText,
    parent: category.categoryId || access.setting.ticketCategoryId || undefined,
    topic: `DEVCORE_TICKET owner:${access.member.id} category:${category.id} status:open`,
    permissionOverwrites: [
      { id: access.guild.id, deny: [PermissionFlagsBits.ViewChannel] },
      { id: access.member.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles, PermissionFlagsBits.EmbedLinks] },
      ...staffRoleIds.map((id) => ({ id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles, PermissionFlagsBits.EmbedLinks, PermissionFlagsBits.ManageMessages] })),
      { id: access.client.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles, PermissionFlagsBits.EmbedLinks, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ManageMessages] }
    ]
  });

  const ticket = await prisma.ticket.create({
    data: { guildId: access.savedGuild.id, openerDiscordId: access.member.id, channelId: channel.id, subject: category.label }
  });
  const serviceList = Array.isArray(category.services) && category.services.length
    ? category.services.map((service) => `• ${service}`).join("\n")
    : category.description || "The support team will help with your request.";
  const embed = new EmbedBuilder()
    .setTitle(`${category.emoji || "🎫"} ${category.label}`)
    .setDescription(req.body.details || "Opiši svoj zahtjev što detaljnije kako bi ti tim mogao pomoći.")
    .setColor(0x5865f2)
    .addFields(
      { name: "Korisnik", value: `<@${access.member.id}>`, inline: true },
      { name: "Usluga", value: category.label, inline: true },
      { name: "Uključeno", value: serviceList.slice(0, 1024), inline: false }
    )
    .setTimestamp();
  await channel.send({
    content: `<@${access.member.id}> ${staffRoleIds.map((id) => `<@&${id}>`).join(" ")}`,
    embeds: [embed],
    components: buildTicketButtons(),
    allowedMentions: { users: [access.member.id], roles: staffRoleIds }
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
    content: `**${access.member.user.username} · Portal:**\n${req.body.content}`,
    allowedMentions: { parse: [] }
  });
  res.status(201).json({ id: message.id, createdAt: message.createdAt });
}));

mobileRouter.post("/tickets/:ticketId/close", asyncHandler(async (req, res) => {
  const access = await resolveMobileAccess(req.user);
  const ticket = await getTicket(access, req.params.ticketId);
  if (ticket.status === "CLOSED") return res.json({ ...ticket, status: "CLOSED" });
  const channel = await access.guild.channels.fetch(ticket.channelId).catch(() => null);
  if (!channel?.isTextBased()) throw new HttpError(404, "Discord ticket channel is unavailable.");
  await sendLogTranscript(access.guild, channel, access.setting, "Zatvoren iz mobilne aplikacije", access.member.user).catch((error) => {
    console.error("Mobile ticket transcript failed:", error.message);
  });
  await channel.permissionOverwrites.edit(ticket.openerDiscordId, { SendMessages: false, AttachFiles: false }).catch(() => undefined);
  const opener = await access.guild.members.fetch(ticket.openerDiscordId).catch(() => null);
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
