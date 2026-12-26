import { Router } from "express";
import { z } from "zod";
import { AttachmentBuilder } from "discord.js";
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
  content: z.string().max(2000).optional().or(z.literal("")),
  imageData: z.string().max(12_000_000).optional(),
  imageName: z.string().max(160).optional()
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

  let files = [];
  if (req.body.imageData) {
    const imageMatch = req.body.imageData.match(/^data:(image\/(?:png|jpeg|gif|webp));base64,([A-Za-z0-9+/]+={0,2})$/);
    if (!imageMatch) throw new HttpError(400, "Upload a PNG, JPG, GIF, or WebP image.");
    const imageBuffer = Buffer.from(imageMatch[2], "base64");
    if (!imageBuffer.length || imageBuffer.length > 8 * 1024 * 1024) {
      throw new HttpError(400, "Image must be smaller than 8 MB.");
    }
    const imageName = (req.body.imageName || "upload").replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120) || "upload";
    files = [new AttachmentBuilder(imageBuffer, { name: imageName })];
  }

  const message = await channel.send({
    content: req.body.content || undefined,
    embeds: embed ? toDiscordEmbeds(embed.payload) : [],
    components: buttons ? toDiscordComponents(buttons.payload) : [],
    files
  });

  await prisma.log.create({
    data: {
      guildId: guild.id,
      userId: req.user.id,
      type: "message.send",
      message: `Message sent to ${req.body.channelId}`,
      metadata: { messageId: message.id, embedId: req.body.embedId, buttonTemplateId: req.body.buttonTemplateId, imageAttached: files.length > 0 }
    }
  });

  res.status(201).json({ id: message.id, url: message.url });
}));
