import { REST } from "@discordjs/rest";
import { Routes } from "discord-api-types/v10";
import { env } from "./env.js";

export const DISCORD_API = "https://discord.com/api/v10";

export const rest = new REST({ version: "10" }).setToken(env.DISCORD_BOT_TOKEN);

export const registerCommands = async (commands) => {
  await rest.put(Routes.applicationCommands(env.DISCORD_CLIENT_ID), { body: commands });
};

export const avatarUrl = (id, hash, size = 128) =>
  hash ? `https://cdn.discordapp.com/avatars/${id}/${hash}.png?size=${size}` : null;

export const guildIconUrl = (id, hash, size = 128) =>
  hash ? `https://cdn.discordapp.com/icons/${id}/${hash}.png?size=${size}` : null;
