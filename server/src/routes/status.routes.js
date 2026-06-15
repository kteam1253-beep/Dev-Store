import { Router } from "express";
import { prisma } from "../config/prisma.js";
import { requireAuth } from "../middleware/auth.js";
import { asyncHandler } from "../utils/http.js";
import { getBotClient } from "../bot/client.js";

export const statusRouter = Router();

statusRouter.get("/health", (_req, res) => res.json({ ok: true }));

statusRouter.get("/bot", requireAuth, asyncHandler(async (_req, res) => {
  const client = getBotClient();
  const [guilds, tickets, logs] = await Promise.all([
    prisma.guild.count({ where: { botJoined: true } }),
    prisma.ticket.count({ where: { status: "OPEN" } }),
    prisma.log.count()
  ]);
  res.json({
    online: client.isReady(),
    tag: client.user?.tag,
    ping: client.ws.ping,
    guilds,
    users: client.guilds.cache.reduce((sum, guild) => sum + guild.memberCount, 0),
    openTickets: tickets,
    logs
  });
}));
