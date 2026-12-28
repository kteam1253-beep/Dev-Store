import { getBotClient } from "../bot/client.js";
import { prisma } from "../config/prisma.js";
import { HttpError } from "../utils/http.js";

export const mobileRoleIds = {
  owner: "1510695446039887882",
  assistant: "1510700217920651445",
  member: "1510700556275159260"
};

export const resolveMobileAccess = async (user) => {
  let client;
  try {
    client = getBotClient();
  } catch {
    throw new HttpError(503, "Discord bot is still starting. Try again shortly.", { code: "PORTAL_STARTING" });
  }

  const roleIds = Object.values(mobileRoleIds);
  const guild = client.guilds.cache.find((candidate) => roleIds.some((roleId) => candidate.roles.cache.has(roleId)));
  if (!guild) throw new HttpError(503, "The Discord server for the mobile portal is not connected to the bot.", { code: "PORTAL_STARTING" });

  const member = user.discordId
    ? await guild.members.fetch({ user: user.discordId, force: true }).catch(() => null)
    : null;
  let role = user.discordId ? null : "MEMBER";
  if (user.discordId && !member) throw new HttpError(403, "Join the DevCore Discord server to use this portal.", { code: "NOT_IN_SERVER" });
  if (member?.roles.cache.has(mobileRoleIds.owner)) role = "OWNER";
  else if (member?.roles.cache.has(mobileRoleIds.assistant)) role = "ASSISTANT";
  else if (member?.roles.cache.has(mobileRoleIds.member)) role = "MEMBER";
  if (!role) throw new HttpError(403, "Your Discord account does not have a portal access role.", { code: "NO_ROLE" });

  const savedGuild = await prisma.guild.upsert({
    where: { discordId: guild.id },
    update: { name: guild.name, icon: guild.icon, botJoined: true },
    create: { discordId: guild.id, name: guild.name, icon: guild.icon, botJoined: true, settings: { create: {} } },
    include: { settings: true }
  });
  const setting = savedGuild.settings || await prisma.setting.upsert({
    where: { guildId: savedGuild.id },
    update: {},
    create: { guildId: savedGuild.id }
  });

  return { client, guild, member, user, savedGuild, setting, role };
};

export const isMobileStaff = (access) => access.role === "OWNER" || access.role === "ASSISTANT";

export const canAccessMobileTicket = (access, ticket) =>
  isMobileStaff(access) || (access.user.discordId
    ? ticket.openerDiscordId === access.user.discordId
    : ticket.openerUserId === access.user.id);
