import { Router } from "express";
import { prisma } from "../config/prisma.js";
import { requireAuth } from "../middleware/auth.js";
import { asyncHandler } from "../utils/http.js";
import { requireManageableGuild } from "../services/guildAccess.js";

export const ticketRouter = Router();
ticketRouter.use(requireAuth);

ticketRouter.get("/:guildId", asyncHandler(async (req, res) => {
  const guild = await requireManageableGuild(req.user, req.params.guildId);
  const tickets = await prisma.ticket.findMany({ where: { guildId: guild.id }, orderBy: { updatedAt: "desc" } });
  res.json(tickets);
}));
