import { Router } from "express";
import jwt from "jsonwebtoken";
import rateLimit from "express-rate-limit";
import { EmbedBuilder } from "discord.js";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.js";
import { asyncHandler, HttpError } from "../utils/http.js";
import { validatePlainBody } from "../middleware/validate.js";
import { prisma } from "../config/prisma.js";
import { resolveMobileAccess, isMobileStaff, canAccessMobileTicket } from "../services/mobileAccess.js";
import {
  announceTicket,
  channelSlug,
  createPortalChannel,
  fetchTicketChannel,
  findLiveOpenTicket,
  parseImage,
  readMessages,
  requireTicketChannel,
  resolveOpeners,
  serializeMessage,
  signPortalMessage
} from "../services/portalTickets.js";
import { buildTicketButtons, sendLogTranscript } from "../bot/client.js";
import { env } from "../config/env.js";

export const mobileRouter = Router();
export const guestSupportRouter = Router();
mobileRouter.use(requireAuth);

// Discord dopušta 2000 znakova po poruci, a dio zauzima potpis s imenom ili emailom pošiljatelja.
const MESSAGE_LIMIT = 1700;

const ticketInput = z.object({
  categoryId: z.string().min(1).max(80),
  details: z.string().trim().max(2000).optional()
});
const guestMessageInput = z.object({ content: z.string().trim().min(1).max(MESSAGE_LIMIT) });
const messageInput = z.object({
  content: z.string().trim().max(MESSAGE_LIMIT).default(""),
  image: z.string().max(6_000_000).optional()
}).refine((value) => value.content || value.image, { message: "Message is empty" });
const supportInput = z.object({ message: z.string().trim().min(1).max(4000) });
const guestSupportInput = z.object({
  email: z.string().trim().email().max(254),
  message: z.string().trim().min(1).max(4000)
});

const guestSupportLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many requests. Try again in 15 minutes." }
});

const ticketsDisabled = () =>
  new HttpError(409, "New conversations are currently unavailable.", { code: "TICKETS_DISABLED" });
const ticketClosed = () => new HttpError(409, "This conversation is closed.", { code: "TICKET_CLOSED" });
const openTicketExists = (ticket) =>
  new HttpError(409, "You already have an open conversation.", { code: "OPEN_TICKET_EXISTS", ticketId: ticket.id });

const portalName = (access) => access.member?.user.username || access.user.username;
const portalViewer = (access) => ({
  discordId: access.user.discordId,
  name: portalName(access),
  isStaff: isMobileStaff(access)
});

/* ---------- Podrška za goste (bez računa) ---------- */

const resolveGuestAccess = (email) =>
  resolveMobileAccess({ id: null, discordId: null, username: email.split("@")[0], email });
const guestViewer = (email) => ({ discordId: null, name: email, isStaff: false });

const getGuestTicket = async (req) => {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, "");
  if (!token) throw new HttpError(401, "Support conversation access is required.", { code: "GUEST_EXPIRED" });
  let payload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET);
  } catch {
    throw new HttpError(401, "This support conversation has expired.", { code: "GUEST_EXPIRED" });
  }
  if (payload.scope !== "guest-support" || payload.ticketId !== req.params.ticketId) {
    throw new HttpError(403, "You do not have access to this conversation.");
  }
  const ticket = await prisma.ticket.findFirst({ where: { id: payload.ticketId, guildId: payload.guildId } });
  if (!ticket) throw new HttpError(404, "Support conversation not found.", { code: "GUEST_EXPIRED" });
  return { ticket, email: payload.email };
};

guestSupportRouter.post("/", guestSupportLimiter, validatePlainBody(guestSupportInput), asyncHandler(async (req, res) => {
  const email = req.body.email.toLowerCase();
  const access = await resolveGuestAccess(email);
  if (!access.setting.ticketsEnabled) throw ticketsDisabled();

  const channel = await createPortalChannel({
    access,
    name: `support-${channelSlug(email.split("@")[0], 40) || "guest"}`,
    topic: `DEVCORE_TICKET owner: portalguest:true portalemail:${email} category:support status:open`
  });
  const ticket = await prisma.ticket.create({
    data: { guildId: access.savedGuild.id, channelId: channel.id, subject: "Kontakt administracije" }
  });
  await announceTicket({
    access,
    channel,
    title: "Novi razgovor s administracijom",
    description: req.body.message,
    fields: [{ name: "Email korisnika", value: email, inline: true }],
    components: buildTicketButtons()
  });

  const token = jwt.sign(
    { scope: "guest-support", ticketId: ticket.id, guildId: access.savedGuild.id, email },
    env.JWT_SECRET,
    { expiresIn: "365d" }
  );
  res.status(201).json({
    ticketId: ticket.id,
    token,
    status: ticket.status,
    messages: await readMessages(access, guestViewer(email), channel)
  });
}));

guestSupportRouter.get("/:ticketId", asyncHandler(async (req, res) => {
  const { ticket, email } = await getGuestTicket(req);
  const access = await resolveGuestAccess(email);
  const channel = await fetchTicketChannel(access, ticket);
  res.json({
    ticketId: ticket.id,
    status: channel ? ticket.status : "CLOSED",
    messages: channel ? await readMessages(access, guestViewer(email), channel) : []
  });
}));

guestSupportRouter.post("/:ticketId/messages", validatePlainBody(guestMessageInput), asyncHandler(async (req, res) => {
  const { ticket, email } = await getGuestTicket(req);
  if (ticket.status !== "OPEN") throw ticketClosed();
  const access = await resolveGuestAccess(email);
  const channel = await requireTicketChannel(access, ticket);
  const message = await channel.send({
    content: signPortalMessage(email, req.body.content),
    allowedMentions: { parse: [] }
  });
  res.status(201).json(serializeMessage(access, guestViewer(email), message));
}));

/* ---------- Prijavljeni korisnici ---------- */

const getTicket = async (access, ticketId) => {
  const ticket = await prisma.ticket.findFirst({ where: { id: ticketId, guildId: access.savedGuild.id } });
  if (!ticket) throw new HttpError(404, "Ticket not found.", { code: "TICKET_NOT_FOUND" });
  if (!canAccessMobileTicket(access, ticket)) throw new HttpError(403, "You do not have access to this ticket.");
  return ticket;
};

mobileRouter.get("/bootstrap", asyncHandler(async (req, res) => {
  const access = await resolveMobileAccess(req.user);
  const staff = isMobileStaff(access);
  const ownTickets = access.user.discordId
    ? { openerDiscordId: access.user.discordId }
    : { openerUserId: access.user.id };
  const now = new Date();
  const tickets = await prisma.ticket.findMany({
    where: { guildId: access.savedGuild.id, ...(staff ? {} : ownTickets) },
    orderBy: { updatedAt: "desc" },
    take: 100,
    include: { openerUser: { select: { email: true, username: true } } }
  });
  const openers = staff ? await resolveOpeners(access, tickets) : new Map();

  res.json({
    now,
    role: access.role,
    user: {
      id: access.user.discordId || access.user.id,
      username: portalName(access),
      displayName: access.member?.displayName || access.user.username,
      email: access.user.email,
      avatar: access.member?.user.avatar
        ? `https://cdn.discordapp.com/avatars/${access.member.id}/${access.member.user.avatar}.png?size=128`
        : null
    },
    guild: { id: access.guild.id, name: access.guild.name, icon: access.guild.icon },
    ticketsEnabled: access.setting.ticketsEnabled,
    services: Array.isArray(access.setting.ticketCategories) ? access.setting.ticketCategories : [],
    tickets: tickets.map((ticket) => {
      const opener = openers.get(ticket.openerDiscordId);
      // Gosti nemaju račun; njihov email zapisan je u opisu Discord kanala.
      const guestEmail = staff && !ticket.openerDiscordId && !ticket.openerUser
        ? access.guild.channels.cache.get(ticket.channelId)?.topic?.match(/portalemail:(\S+)/)?.[1]
        : null;
      return {
        id: ticket.id,
        channelId: ticket.channelId,
        subject: ticket.subject,
        status: ticket.status,
        createdAt: ticket.createdAt,
        updatedAt: ticket.updatedAt,
        mine: access.user.discordId
          ? ticket.openerDiscordId === access.user.discordId
          : ticket.openerUserId === access.user.id,
        opener: staff ? {
          name: opener?.name || ticket.openerUser?.username || null,
          email: ticket.openerUser?.email || guestEmail || null,
          discordId: ticket.openerDiscordId,
          avatar: opener?.avatar || null
        } : null
      };
    })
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

const openTicket = async ({ access, name, category, parent, subject, title, description, fields }) => {
  const existing = await findLiveOpenTicket(access);
  if (existing) throw openTicketExists(existing);

  const { user } = access;
  const channel = await createPortalChannel({
    access,
    name: `${name}-${channelSlug(portalName(access), 75)}`,
    topic: `DEVCORE_TICKET owner:${user.discordId || ""} portaluser:${user.id} portalemail:${user.email || ""} category:${category} status:open`,
    parent
  });
  const ticket = await prisma.ticket.create({
    data: {
      guildId: access.savedGuild.id,
      openerDiscordId: user.discordId,
      openerUserId: user.discordId ? null : user.id,
      channelId: channel.id,
      subject
    }
  });
  const customer = access.member ? `<@${access.member.id}>` : `${user.username} (${user.email})`;
  await announceTicket({
    access,
    channel,
    title,
    description,
    fields: [{ name: "Korisnik", value: customer, inline: true }, ...fields],
    components: buildTicketButtons()
  });
  return { ...ticket, channelUrl: `https://discord.com/channels/${access.guild.id}/${channel.id}` };
};

mobileRouter.post("/tickets", validatePlainBody(ticketInput), asyncHandler(async (req, res) => {
  const access = await resolveMobileAccess(req.user);
  if (!access.setting.ticketsEnabled) throw ticketsDisabled();
  const category = (Array.isArray(access.setting.ticketCategories) ? access.setting.ticketCategories : [])
    .find((item) => item.id === req.body.categoryId);
  if (!category) throw new HttpError(404, "This service is no longer available.", { code: "SERVICE_GONE" });

  const serviceList = Array.isArray(category.services) && category.services.length
    ? category.services.map((service) => `• ${service}`).join("\n")
    : category.description || "Tim će ti pomoći oko zahtjeva.";
  res.status(201).json(await openTicket({
    access,
    name: "ticket",
    category: category.id,
    parent: category.categoryId,
    subject: category.label,
    title: `${category.emoji || "🎫"} ${category.label}`,
    description: req.body.details || "Opiši svoj zahtjev što detaljnije kako bi ti tim mogao pomoći.",
    fields: [
      { name: "Usluga", value: category.label, inline: true },
      { name: "Uključeno", value: serviceList.slice(0, 1024), inline: false }
    ]
  }));
}));

mobileRouter.post("/support", validatePlainBody(supportInput), asyncHandler(async (req, res) => {
  const access = await resolveMobileAccess(req.user);
  if (!access.setting.ticketsEnabled) throw ticketsDisabled();
  res.status(201).json(await openTicket({
    access,
    name: "support",
    category: "support",
    subject: "Kontakt administracije",
    title: "Novi razgovor s administracijom",
    description: req.body.message,
    fields: []
  }));
}));

mobileRouter.get("/tickets/:ticketId/messages", asyncHandler(async (req, res) => {
  const access = await resolveMobileAccess(req.user);
  const ticket = await getTicket(access, req.params.ticketId);
  const now = new Date();
  const channel = await fetchTicketChannel(access, ticket);
  res.json({
    now,
    status: channel ? ticket.status : "CLOSED",
    channelMissing: !channel,
    messages: channel ? await readMessages(access, portalViewer(access), channel) : []
  });
}));

mobileRouter.post("/tickets/:ticketId/messages", validatePlainBody(messageInput), asyncHandler(async (req, res) => {
  const access = await resolveMobileAccess(req.user);
  const ticket = await getTicket(access, req.params.ticketId);
  if (ticket.status !== "OPEN") throw ticketClosed();
  const files = req.body.image ? [parseImage(req.body.image)] : [];
  const channel = await requireTicketChannel(access, ticket);
  const viewer = portalViewer(access);
  const message = await channel.send({
    content: signPortalMessage(viewer.name, req.body.content, viewer.isStaff),
    files,
    allowedMentions: { parse: [] }
  });
  res.status(201).json(serializeMessage(access, viewer, message));
}));

mobileRouter.post("/tickets/:ticketId/close", asyncHandler(async (req, res) => {
  const access = await resolveMobileAccess(req.user);
  if (!isMobileStaff(access)) throw new HttpError(403, "Only administration can close conversations.");
  const ticket = await getTicket(access, req.params.ticketId);
  const closed = { id: ticket.id, status: "CLOSED" };
  if (ticket.status === "CLOSED") return res.json(closed);
  const channel = await fetchTicketChannel(access, ticket);
  if (!channel) return res.json(closed);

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
  const messages = await channel.messages.fetch({ limit: 100 }).catch(() => null);
  const controls = messages?.find((message) => message.author.id === access.client.user.id && message.components.length);
  await controls?.edit({ components: buildTicketButtons(true) }).catch(() => undefined);
  res.json(closed);
}));
