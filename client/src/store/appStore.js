import { create } from "zustand";

export const useAppStore = create((set) => ({
  user: null,
  guilds: [],
  selectedGuildId: localStorage.getItem("selectedGuildId") || "",
  setUser: (user) => set({ user }),
  setGuilds: (guilds) => set((state) => ({
    guilds,
    selectedGuildId: guilds.some((guild) => guild.id === state.selectedGuildId)
      ? state.selectedGuildId
      : guilds[0]?.id || ""
  })),
  selectGuild: (guildId) => {
    localStorage.setItem("selectedGuildId", guildId);
    set({ selectedGuildId: guildId });
  }
}));
