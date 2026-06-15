import axios from "axios";

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "",
  withCredentials: true
});

export const loginUrl = `${import.meta.env.VITE_API_URL || ""}/api/auth/discord`;

export const assetUrl = {
  avatar: (id, hash) => hash ? `https://cdn.discordapp.com/avatars/${id}/${hash}.png?size=128` : "",
  guildIcon: (id, hash) => hash ? `https://cdn.discordapp.com/icons/${id}/${hash}.png?size=128` : ""
};
