import { Router } from "express";
import { z } from "zod";
import { prisma } from "../config/prisma.js";
import { requireAuth } from "../middleware/auth.js";
import { validateBody, validateQuery } from "../middleware/validate.js";
import { asyncHandler, HttpError } from "../utils/http.js";
import { requireManageableGuild } from "../services/guildAccess.js";

export const templateRouter = Router();
templateRouter.use(requireAuth);

const fieldSchema = z.object({
  id: z.string().optional(),
  name: z.string().max(256),
  value: z.string().max(1024),
  inline: z.boolean().default(false)
});

const embedPayloadSchema = z.array(z.object({
  title: z.string().max(256).optional().or(z.literal("")),
  description: z.string().max(4096).optional().or(z.literal("")),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#5865F2"),
  author: z.object({ name: z.string().max(256).optional().or(z.literal("")), iconUrl: z.string().url().optional().or(z.literal("")) }).optional(),
  thumbnail: z.string().url().optional().or(z.literal("")),
  image: z.string().url().optional().or(z.literal("")),
  footer: z.object({ text: z.string().max(2048).optional().or(z.literal("")), iconUrl: z.string().url().optional().or(z.literal("")) }).optional(),
  timestamp: z.boolean().default(false),
  fields: z.array(fieldSchema).max(25).default([])
})).min(1).max(10);

const embedSchema = z.object({
  guildId: z.string(),
  name: z.string().min(1).max(80),
  description: z.string().max(200).optional().or(z.literal("")),
  payload: embedPayloadSchema
});

const buttonSchema = z.object({
  guildId: z.string(),
  name: z.string().min(1).max(80),
  payload: z.array(z.object({
    label: z.string().min(1).max(80),
    style: z.enum(["LINK", "PRIMARY", "SECONDARY", "SUCCESS", "DANGER"]),
    emoji: z.string().max(64).optional().or(z.literal("")),
    url: z.string().url().optional().or(z.literal("")),
    customId: z.string().max(100).optional().or(z.literal(""))
  })).max(25)
});

const listQuery = z.object({ guildId: z.string(), search: z.string().optional() });

const assertOwner = async (model, id, userId) => {
  const item = await model.findUnique({ where: { id } });
  if (!item || item.userId !== userId) throw new HttpError(404, "Template not found");
  return item;
};

templateRouter.get("/embeds", validateQuery(listQuery), asyncHandler(async (req, res) => {
  const guild = await requireManageableGuild(req.user, req.query.guildId);
  const embeds = await prisma.embed.findMany({
    where: {
      guildId: guild.id,
      name: req.query.search ? { contains: req.query.search } : undefined
    },
    orderBy: { updatedAt: "desc" }
  });
  res.json(embeds);
}));

templateRouter.post("/embeds", validateBody(embedSchema), asyncHandler(async (req, res) => {
  const guild = await requireManageableGuild(req.user, req.body.guildId);
  const embed = await prisma.embed.create({
    data: { guildId: guild.id, userId: req.user.id, name: req.body.name, description: req.body.description, payload: req.body.payload }
  });
  res.status(201).json(embed);
}));

templateRouter.put("/embeds/:id", validateBody(embedSchema.omit({ guildId: true })), asyncHandler(async (req, res) => {
  await assertOwner(prisma.embed, req.params.id, req.user.id);
  const embed = await prisma.embed.update({
    where: { id: req.params.id },
    data: { name: req.body.name, description: req.body.description, payload: req.body.payload }
  });
  res.json(embed);
}));

templateRouter.post("/embeds/:id/duplicate", asyncHandler(async (req, res) => {
  const original = await assertOwner(prisma.embed, req.params.id, req.user.id);
  const copy = await prisma.embed.create({
    data: { guildId: original.guildId, userId: req.user.id, name: `${original.name} Copy`, description: original.description, payload: original.payload }
  });
  res.status(201).json(copy);
}));

templateRouter.delete("/embeds/:id", asyncHandler(async (req, res) => {
  await assertOwner(prisma.embed, req.params.id, req.user.id);
  await prisma.embed.delete({ where: { id: req.params.id } });
  res.json({ ok: true });
}));

templateRouter.get("/buttons", validateQuery(listQuery), asyncHandler(async (req, res) => {
  const guild = await requireManageableGuild(req.user, req.query.guildId);
  const buttons = await prisma.buttonTemplate.findMany({
    where: { guildId: guild.id, name: req.query.search ? { contains: req.query.search } : undefined },
    orderBy: { updatedAt: "desc" }
  });
  res.json(buttons);
}));

templateRouter.post("/buttons", validateBody(buttonSchema), asyncHandler(async (req, res) => {
  const guild = await requireManageableGuild(req.user, req.body.guildId);
  const button = await prisma.buttonTemplate.create({
    data: { guildId: guild.id, userId: req.user.id, name: req.body.name, payload: req.body.payload }
  });
  res.status(201).json(button);
}));

templateRouter.put("/buttons/:id", validateBody(buttonSchema.omit({ guildId: true })), asyncHandler(async (req, res) => {
  await assertOwner(prisma.buttonTemplate, req.params.id, req.user.id);
  const button = await prisma.buttonTemplate.update({
    where: { id: req.params.id },
    data: { name: req.body.name, payload: req.body.payload }
  });
  res.json(button);
}));

templateRouter.post("/buttons/:id/duplicate", asyncHandler(async (req, res) => {
  const original = await assertOwner(prisma.buttonTemplate, req.params.id, req.user.id);
  const copy = await prisma.buttonTemplate.create({
    data: { guildId: original.guildId, userId: req.user.id, name: `${original.name} Copy`, payload: original.payload }
  });
  res.status(201).json(copy);
}));

templateRouter.delete("/buttons/:id", asyncHandler(async (req, res) => {
  await assertOwner(prisma.buttonTemplate, req.params.id, req.user.id);
  await prisma.buttonTemplate.delete({ where: { id: req.params.id } });
  res.json({ ok: true });
}));
