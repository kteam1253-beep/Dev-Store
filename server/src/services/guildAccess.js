import { prisma } from "../config/prisma.js";
import { getManageableGuilds } from "./discordApi.js";
import { getBotClient } from "../bot/client.js";
import { HttpError } from "../utils/http.js";
import { mobileRoleIds } from "./mobileAccess.js";

const guildCache = new Map();
const guildCacheTtlMs = 60 * 1000;

const getCachedManageableGuilds = async (user, botGuildIds) => {
  const cached = guildCache.get(user.id);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.guilds.map((guild) => ({
      ...guild,
      botJoined: botGuildIds.has(guild.id)
    }));
  }

  const guilds = await getManageableGuilds(user.accessToken, botGuildIds);
  guildCache.set(user.id, {
    guilds,
    expiresAt: Date.now() + guildCacheTtlMs
  });
  return guilds;
};

export const syncUserGuilds = async (user) => {
  const client = getBotClient();
  const botGuildIds = new Set(client.guilds.cache.map((guild) => guild.id));
  const guilds = await getCachedManageableGuilds(user, botGuildIds);

  for (const discordGuild of client.guilds.cache.values()) {
    if (guilds.some((guild) => guild.id === discordGuild.id) || !discordGuild.roles.cache.has(mobileRoleIds.owner)) continue;
    const member = await discordGuild.members.fetch({ user: user.discordId, force: true }).catch(() => null);
    if (member?.roles.cache.has(mobileRoleIds.owner)) {
      guilds.push({ id: discordGuild.id, name: discordGuild.name, icon: discordGuild.icon, owner: true, botJoined: true });
    }
  }

  for (const guild of guilds) {
    try {
      const savedGuild = await prisma.guild.upsert({
        where: { discordId: guild.id },
        update: {
          name: guild.name,
          icon: guild.icon,
          ownerId: guild.owner ? user.discordId : undefined,
          botJoined: botGuildIds.has(guild.id)
        },
        create: {
          discordId: guild.id,
          name: guild.name,
          icon: guild.icon,
          ownerId: guild.owner ? user.discordId : null,
          botJoined: botGuildIds.has(guild.id)
        }
      });

      await prisma.setting.upsert({
        where: { guildId: savedGuild.id },
        update: {},
        create: { guildId: savedGuild.id }
      });
    } catch (error) {
      console.error(`Failed to sync guild ${guild.id}`, error);
    }
  }

  return guilds;
};

export const requireManageableGuild = async (user, guildDiscordId) => {
  const guilds = await syncUserGuilds(user);
  const allowed = guilds.some((guild) => guild.id === guildDiscordId);
  if (!allowed) throw new HttpError(403, "You need Administrator or Manage Server permission");

  const guild = await prisma.guild.upsert({
    where: { discordId: guildDiscordId },
    update: {},
    create: { discordId: guildDiscordId, name: "Unknown guild" },
    include: { settings: true }
  });

  if (!guild.settings) {
    guild.settings = await prisma.setting.upsert({
      where: { guildId: guild.id },
      update: {},
      create: { guildId: guild.id }
    });
  }

  return guild;
};

export const requireBotGuild = async (user, guildDiscordId) => {
  const guild = await requireManageableGuild(user, guildDiscordId);
  const client = getBotClient();

  if (!client.guilds.cache.has(guildDiscordId)) {
    throw new HttpError(409, "Invite the bot to this server first");
  }

  return guild;
};
