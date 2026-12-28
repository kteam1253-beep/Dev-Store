import { Router } from "express";
import { z } from "zod";
import { prisma } from "../config/prisma.js";
import { requireAuth } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { asyncHandler } from "../utils/http.js";
import { syncUserGuilds, requireBotGuild, requireManageableGuild } from "../services/guildAccess.js";
import { getBotClient } from "../bot/client.js";
import { getGuildChannels, getGuildRoles } from "../services/discordApi.js";

export const guildRouter = Router();
guildRouter.use(requireAuth);

const settingsSchema = z.object({
  prefix: z.string().min(1).max(5).optional(),
  welcomeEnabled: z.boolean().optional(),
  welcomeChannelId: z.string().nullable().optional(),
  welcomeMessage: z.string().max(2000).nullable().optional(),
  leaveEnabled: z.boolean().optional(),
  leaveChannelId: z.string().nullable().optional(),
  leaveMessage: z.string().max(2000).nullable().optional(),
  autoRoleEnabled: z.boolean().optional(),
  autoRoleIds: z.array(z.string()).optional(),
  loggingEnabled: z.boolean().optional(),
  logChannelId: z.string().nullable().optional(),
  ticketsEnabled: z.boolean().optional(),
  ticketCategoryId: z.string().nullable().optional(),
  ticketPanelChannelId: z.string().nullable().optional(),
  ticketPanelMessageType: z.enum(["EMBED", "PLAIN"]).optional(),
  ticketPanelTitle: z.string().max(120).optional(),
  ticketPanelMessage: z.string().max(2000).nullable().optional(),
  ticketPanelColor: z.string().max(20).optional(),
  ticketPanelFooter: z.string().max(120).nullable().optional(),
  ticketStaffRoleIds: z.array(z.string()).optional(),
  ticketLogChannelId: z.string().nullable().optional(),
  ticketCategories: z.array(z.object({
    id: z.string().max(80),
    label: z.string().min(1).max(100),
    emoji: z.string().max(32).optional().or(z.literal("")),
    description: z.string().max(100).optional().or(z.literal("")),
    services: z.array(z.string().max(120)).max(12).optional(),
    labelEn: z.string().max(100).optional(),
    descriptionEn: z.string().max(100).optional(),
    servicesEn: z.array(z.string().max(120)).max(12).optional(),
    categoryId: z.string().nullable().optional()
  })).max(25).optional(),
  verificationEnabled: z.boolean().optional(),
  verificationRoleId: z.string().nullable().optional(),
  moderationEnabled: z.boolean().optional(),
  muteRoleId: z.string().nullable().optional()
});

guildRouter.get("/", asyncHandler(async (req, res) => {
  const guilds = await syncUserGuilds(req.user);
  res.json(guilds);
}));

guildRouter.get("/:guildId", asyncHandler(async (req, res) => {
  const guild = await requireManageableGuild(req.user, req.params.guildId);
  const client = getBotClient();
  const discordGuild = client.guilds.cache.get(req.params.guildId);
  res.json({ ...guild, live: discordGuild ? { memberCount: discordGuild.memberCount, online: true } : { online: false } });
}));

guildRouter.get("/:guildId/channels", asyncHandler(async (req, res) => {
  await requireBotGuild(req.user, req.params.guildId);
  const channels = await getGuildChannels(req.params.guildId);
  res.json(channels);
}));

guildRouter.get("/:guildId/roles", asyncHandler(async (req, res) => {
  await requireBotGuild(req.user, req.params.guildId);
  const roles = await getGuildRoles(req.params.guildId);
  res.json(roles);
}));

guildRouter.patch("/:guildId/settings", validateBody(settingsSchema), asyncHandler(async (req, res) => {
  const guild = await requireManageableGuild(req.user, req.params.guildId);
  const settings = await prisma.setting.upsert({
    where: { guildId: guild.id },
    update: req.body,
    create: { guildId: guild.id, ...req.body }
  });
  await prisma.log.create({
    data: { guildId: guild.id, userId: req.user.id, type: "settings.update", message: "Server settings updated", metadata: req.body }
  });
  res.json(settings);
}));
