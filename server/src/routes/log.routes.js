import { Router } from "express";
import { prisma } from "../config/prisma.js";
import { requireAuth } from "../middleware/auth.js";
import { asyncHandler } from "../utils/http.js";
import { requireManageableGuild } from "../services/guildAccess.js";

export const logRouter = Router();
logRouter.use(requireAuth);

logRouter.get("/:guildId", asyncHandler(async (req, res) => {
  const guild = await requireManageableGuild(req.user, req.params.guildId);
  const logs = await prisma.log.findMany({
    where: { guildId: guild.id },
    orderBy: { createdAt: "desc" },
    take: 100
  });
  res.json(logs);
}));
