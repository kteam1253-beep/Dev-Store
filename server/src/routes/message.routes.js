import { Router } from "express";
import { z } from "zod";
import { prisma } from "../config/prisma.js";
import { requireAuth } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { asyncHandler, HttpError } from "../utils/http.js";
import { requireBotGuild } from "../services/guildAccess.js";
import { getBotClient } from "../bot/client.js";
import { toDiscordComponents, toDiscordEmbeds } from "../services/embedBuilder.js";

export const messageRouter = Router();
messageRouter.use(requireAuth);

const sendSchema = z.object({
  guildId: z.string(),
  channelId: z.string(),
  embedId: z.string().optional(),
  buttonTemplateId: z.string().optional(),
  content: z.string().max(2000).optional().or(z.literal(""))
});

messageRouter.post("/send", validateBody(sendSchema), asyncHandler(async (req, res) => {
  const guild = await requireBotGuild(req.user, req.body.guildId);
  const client = getBotClient();
  const channel = await client.channels.fetch(req.body.channelId).catch(() => null);
  if (!channel?.isTextBased()) throw new HttpError(400, "Selected channel is not text-based");

  const embed = req.body.embedId
    ? await prisma.embed.findFirst({ where: { id: req.body.embedId, guildId: guild.id } })
    : null;
  const buttons = req.body.buttonTemplateId
    ? await prisma.buttonTemplate.findFirst({ where: { id: req.body.buttonTemplateId, guildId: guild.id } })
    : null;

  const message = await channel.send({
    content: req.body.content || undefined,
    embeds: embed ? toDiscordEmbeds(embed.payload) : [],
    components: buttons ? toDiscordComponents(buttons.payload) : []
  });

  await prisma.log.create({
    data: {
      guildId: guild.id,
      userId: req.user.id,
      type: "message.send",
      message: `Message sent to ${req.body.channelId}`,
      metadata: { messageId: message.id, embedId: req.body.embedId, buttonTemplateId: req.body.buttonTemplateId }
    }
  });

  res.status(201).json({ id: message.id, url: message.url });
}));
