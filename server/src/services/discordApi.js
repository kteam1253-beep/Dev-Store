import { env } from "../config/env.js";
import { DISCORD_API, rest } from "../config/discord.js";
import { canManageGuild } from "../utils/discordPermissions.js";
import { HttpError } from "../utils/http.js";

const discordFetch = async (path, token, options = {}) => {
  const response = await fetch(`${DISCORD_API}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: token.startsWith("Bot ") ? token : `Bearer ${token}`,
      ...options.headers
    }
  });
  if (!response.ok) {
    const text = await response.text();
    if (response.status === 429) {
      throw new HttpError(429, "Discord rate limit reached. Please wait a moment and try again.");
    }
    throw new Error(`Discord API error ${response.status}: ${text}`);
  }
  return response.status === 204 ? null : response.json();
};

export const exchangeCode = async (code) => {
  const params = new URLSearchParams({
    client_id: env.DISCORD_CLIENT_ID,
    client_secret: env.DISCORD_CLIENT_SECRET,
    grant_type: "authorization_code",
    code,
    redirect_uri: env.DISCORD_REDIRECT_URI
  });
  const response = await fetch(`${DISCORD_API}/oauth2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params
  });
  if (!response.ok) throw new Error(`OAuth exchange failed: ${await response.text()}`);
  return response.json();
};

export const refreshAccessToken = async (refreshToken) => {
  const params = new URLSearchParams({
    client_id: env.DISCORD_CLIENT_ID,
    client_secret: env.DISCORD_CLIENT_SECRET,
    grant_type: "refresh_token",
    refresh_token: refreshToken
  });
  const response = await fetch(`${DISCORD_API}/oauth2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params
  });
  if (!response.ok) throw new Error(`OAuth refresh failed: ${await response.text()}`);
  return response.json();
};

export const fetchCurrentUser = (accessToken) => discordFetch("/users/@me", accessToken);
export const fetchCurrentUserGuilds = (accessToken) => discordFetch("/users/@me/guilds", accessToken);

export const getManageableGuilds = async (accessToken, botGuildIds) => {
  const guilds = await fetchCurrentUserGuilds(accessToken);
  return guilds
    .filter((guild) => canManageGuild(guild.permissions))
    .map((guild) => ({ ...guild, botJoined: botGuildIds.has(guild.id) }));
};

export const getGuildChannels = async (guildId) => rest.get(`/guilds/${guildId}/channels`);
export const getGuildRoles = async (guildId) => rest.get(`/guilds/${guildId}/roles`);

export const createLog = async ({ prisma, guildDiscordId, userId, type, message, metadata }) => {
  const guild = guildDiscordId
    ? await prisma.guild.findUnique({ where: { discordId: guildDiscordId } })
    : null;
  await prisma.log.create({
    data: {
      guildId: guild?.id,
      userId,
      type,
      message,
      metadata
    }
  });
};
