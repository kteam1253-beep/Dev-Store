import { AttachmentBuilder, ChannelType, EmbedBuilder, PermissionFlagsBits } from "discord.js";
import { prisma } from "../config/prisma.js";
import { HttpError } from "../utils/http.js";
import { mobileRoleIds } from "./mobileAccess.js";

// Portal poruke bot šalje u Discord s potpisom u prvom redu. Iz njega se kasnije čita tko je autor.
const PORTAL_SIGNATURE = /^\*\*(.+?) · (Portal|Tim):\*\*(?:\n|$)/;
const ONLY_MENTIONS = /^(?:\s*<(?:@[!&]?|#)\d+>\s*)+$/;
const UNKNOWN_CHANNEL = 10003;
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

const BASE_PERMISSIONS = [
  PermissionFlagsBits.ViewChannel,
  PermissionFlagsBits.SendMessages,
  PermissionFlagsBits.ReadMessageHistory,
  PermissionFlagsBits.AttachFiles,
  PermissionFlagsBits.EmbedLinks
];

export const getStaffRoleIds = (setting) => [...new Set([
  ...(Array.isArray(setting.ticketStaffRoleIds) ? setting.ticketStaffRoleIds.filter(Boolean) : []),
  mobileRoleIds.owner,
  mobileRoleIds.assistant
])];

export const channelSlug = (value, maxLength) =>
  value.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").slice(0, maxLength);

export const createPortalChannel = ({ access, name, topic, parent }) =>
  access.guild.channels.create({
    name,
    type: ChannelType.GuildText,
    parent: parent || access.setting.ticketCategoryId || undefined,
    topic: topic.slice(0, 1024),
    permissionOverwrites: [
      { id: access.guild.id, deny: [PermissionFlagsBits.ViewChannel] },
      ...(access.member ? [{ id: access.member.id, allow: BASE_PERMISSIONS }] : []),
      ...getStaffRoleIds(access.setting).map((id) => ({ id, allow: [...BASE_PERMISSIONS, PermissionFlagsBits.ManageMessages] })),
      { id: access.client.user.id, allow: [...BASE_PERMISSIONS, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.ManageMessages] }
    ]
  });

export const announceTicket = ({ access, channel, title, description, fields, components }) => {
  const staffRoleIds = getStaffRoleIds(access.setting);
  const embed = new EmbedBuilder()
    .setTitle(title)
    .setDescription(description)
    .setColor(0x5865f2)
    .addFields(fields)
    .setTimestamp();
  return channel.send({
    content: `${access.member ? `<@${access.member.id}> ` : ""}${staffRoleIds.map((id) => `<@&${id}>`).join(" ")}`,
    embeds: [embed],
    components,
    allowedMentions: { users: access.member ? [access.member.id] : [], roles: staffRoleIds }
  });
};

/**
 * Dohvaća Discord kanal ticketa. Ako je kanal obrisan u Discordu, ticket se zatvara
 * u bazi da korisnik ne ostane blokiran, a funkcija vraća null.
 */
export const fetchTicketChannel = async (access, ticket) => {
  try {
    const channel = ticket.channelId ? await access.guild.channels.fetch(ticket.channelId) : null;
    if (channel?.isTextBased()) return channel;
  } catch (error) {
    if (error.code !== UNKNOWN_CHANNEL) {
      console.error(`Ticket channel ${ticket.channelId} could not be loaded:`, error.message);
      throw new HttpError(503, "Discord is not responding. Try again shortly.", { code: "DISCORD_UNAVAILABLE" });
    }
  }
  if (ticket.status === "OPEN") {
    await prisma.ticket.updateMany({ where: { id: ticket.id }, data: { status: "CLOSED" } });
  }
  return null;
};

export const requireTicketChannel = async (access, ticket) => {
  const channel = await fetchTicketChannel(access, ticket);
  if (!channel) throw new HttpError(410, "This conversation was removed from Discord.", { code: "CHANNEL_GONE" });
  return channel;
};

/** Vraća otvoreni ticket korisnika, ali samo ako njegov Discord kanal još postoji. */
export const findLiveOpenTicket = async (access) => {
  const tickets = await prisma.ticket.findMany({
    where: {
      guildId: access.savedGuild.id,
      status: "OPEN",
      ...(access.user.discordId ? { openerDiscordId: access.user.discordId } : { openerUserId: access.user.id })
    }
  });
  for (const ticket of tickets) {
    if (await fetchTicketChannel(access, ticket)) return ticket;
  }
  return null;
};

export const signPortalMessage = (name, content, isStaff = false) =>
  `**${name} · ${isStaff ? "Tim" : "Portal"}:**${content ? `\n${content}` : ""}`;

const isTeamMember = (access, userId) => {
  const roles = access.guild.members.cache.get(userId)?.roles.cache;
  return Boolean(roles && getStaffRoleIds(access.setting).some((id) => roles.has(id)));
};

/** viewer: { discordId, name, isStaff } */
export const serializeMessage = (access, viewer, message) => {
  const fromBot = message.author.id === access.client.user.id;
  const signature = fromBot ? message.content.match(PORTAL_SIGNATURE) : null;
  const signedByTeam = signature?.[2] === "Tim";
  const raw = fromBot && ONLY_MENTIONS.test(message.content) ? "" : message.cleanContent;

  return {
    id: message.id,
    content: signature ? raw.replace(PORTAL_SIGNATURE, "") : raw,
    author: signature ? signature[1] : message.author.globalName || message.author.username,
    avatar: !signature && message.author.avatar
      ? `https://cdn.discordapp.com/avatars/${message.author.id}/${message.author.avatar}.png?size=64`
      : null,
    kind: signature || !message.author.bot ? "user" : "system",
    team: signature ? signedByTeam : !message.author.bot && isTeamMember(access, message.author.id),
    // Klijentova poruka nikad ne smije izgledati kao poruka tima, i obrnuto, ni kad se imena podudaraju.
    mine: signature
      ? signature[1] === viewer.name && (!signedByTeam || viewer.isStaff)
      : Boolean(viewer.discordId) && message.author.id === viewer.discordId,
    createdAt: message.createdAt,
    attachments: [...message.attachments.values()].map((file) => ({
      id: file.id,
      name: file.name,
      url: file.url,
      size: file.size,
      isImage: Boolean(file.contentType?.startsWith("image/")),
      width: file.width,
      height: file.height
    })),
    embeds: message.embeds
      .map((embed) => ({ title: embed.title, description: embed.description }))
      .filter((embed) => embed.title || embed.description)
  };
};

export const readMessages = async (access, viewer, channel) => {
  const messages = await channel.messages.fetch({ limit: 100 });
  return [...messages.values()]
    .reverse()
    .map((message) => serializeMessage(access, viewer, message))
    .filter((message) => message.content || message.attachments.length || message.embeds.length);
};

const imageSignatures = {
  "image/jpeg": (bytes) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
  "image/png": (bytes) => bytes.subarray(0, 4).toString("hex") === "89504e47",
  "image/webp": (bytes) => bytes.subarray(0, 4).toString("latin1") === "RIFF" && bytes.subarray(8, 12).toString("latin1") === "WEBP"
};

export const parseImage = (dataUrl) => {
  const comma = dataUrl.indexOf(",");
  const type = dataUrl.slice(0, comma).match(/^data:(image\/(?:jpeg|png|webp));base64$/)?.[1];
  const bytes = type ? Buffer.from(dataUrl.slice(comma + 1), "base64") : null;
  if (!bytes?.length || bytes.length > MAX_IMAGE_BYTES || !imageSignatures[type](bytes)) {
    throw new HttpError(400, "Upload a PNG, JPG, or WebP image smaller than 4 MB.", { code: "IMAGE_INVALID" });
  }
  return new AttachmentBuilder(bytes, { name: `slika-${Date.now()}.${type === "image/jpeg" ? "jpg" : type.slice(6)}` });
};

const memberLookups = new Map();
const MEMBER_LOOKUP_TTL = 10 * 60 * 1000;

/** Imena i avatari vlasnika ticketa, da tim ne vidi samo Discord ID. */
export const resolveOpeners = async (access, tickets) => {
  const ids = [...new Set(tickets.map((ticket) => ticket.openerDiscordId).filter(Boolean))];
  const missing = ids.filter((id) =>
    !access.guild.members.cache.has(id) && !(memberLookups.get(id) > Date.now()));
  if (missing.length) {
    missing.forEach((id) => memberLookups.set(id, Date.now() + MEMBER_LOOKUP_TTL));
    await access.guild.members.fetch({ user: missing, time: 5000 }).catch(() => undefined);
  }
  return new Map(ids.map((id) => {
    const user = access.guild.members.cache.get(id)?.user;
    return [id, user && {
      name: user.globalName || user.username,
      avatar: user.avatar ? `https://cdn.discordapp.com/avatars/${id}/${user.avatar}.png?size=64` : null
    }];
  }));
};
