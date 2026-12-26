import { Router } from "express";
import {
  ActionRowBuilder,
  EmbedBuilder,
  StringSelectMenuBuilder
} from "discord.js";
import { prisma } from "../config/prisma.js";
import { requireAuth } from "../middleware/auth.js";
import { asyncHandler, HttpError } from "../utils/http.js";
import { requireManageableGuild } from "../services/guildAccess.js";
import { getBotClient } from "../bot/client.js";

export const ticketRouter = Router();
ticketRouter.use(requireAuth);

const defaultTicketMessage = "🚀 Dobrodošli u službeni sustav podrške.\n\nOdaberite kategoriju koja najbolje odgovara vašem zahtjevu.";

const buildTicketSelect = (categories = []) =>
  new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId("ticket:category")
      .setPlaceholder("Odaberite kategoriju ticketa")
      .addOptions(categories.slice(0, 25).map((category) => ({
        label: category.label,
        value: category.id,
        description: category.description || undefined,
        emoji: category.emoji || undefined
      })))
  );

const buildPanelPayload = (setting) => {
  const categories = Array.isArray(setting.ticketCategories) ? setting.ticketCategories : [];
  const categoryLines = categories.map((category) => `${category.emoji || "🎫"} **${category.label}**`).join("\n");
  const message = setting.ticketPanelMessage || defaultTicketMessage;
  const footer = setting.ticketPanelFooter || "DEVCORE STUDIO - Support System";

  const components = categories.length ? [buildTicketSelect(categories)] : [];
  if (setting.ticketPanelMessageType === "PLAIN") {
    return {
      content: `**${setting.ticketPanelTitle || "DEVCORE STUDIO SUPPORT"}**\n\n${message}${categoryLines ? `\n\n${categoryLines}` : ""}\n\n**${footer}**`,
      components
    };
  }

  const embed = new EmbedBuilder()
    .setTitle(setting.ticketPanelTitle || "DEVCORE STUDIO SUPPORT")
    .setColor(Number.parseInt((setting.ticketPanelColor || "#5865F2").replace("#", ""), 16))
    .setDescription(`${message}${categoryLines ? `\n\n${categoryLines}` : ""}`)
    .setFooter({ text: footer });

  return { embeds: [embed], components };
};

ticketRouter.get("/:guildId", asyncHandler(async (req, res) => {
  const guild = await requireManageableGuild(req.user, req.params.guildId);
  const tickets = await prisma.ticket.findMany({
    where: { guildId: guild.id },
    orderBy: { updatedAt: "desc" },
    include: { openerUser: { select: { email: true, username: true } } }
  });
  res.json(tickets);
}));

ticketRouter.post("/:guildId/panel", asyncHandler(async (req, res) => {
  const guild = await requireManageableGuild(req.user, req.params.guildId);
  const setting = await prisma.setting.findUnique({ where: { guildId: guild.id } });
  if (!setting?.ticketsEnabled) throw new HttpError(400, "Enable tickets before sending the ticket panel.");
  if (!setting.ticketPanelChannelId) throw new HttpError(400, "Select a ticket panel channel first.");

  const categories = Array.isArray(setting.ticketCategories) ? setting.ticketCategories : [];
  if (!categories.length) throw new HttpError(400, "Add at least one ticket category before sending the panel.");

  const client = getBotClient();
  const channel = await client.channels.fetch(setting.ticketPanelChannelId).catch(() => null);
  if (!channel?.isTextBased()) throw new HttpError(400, "Selected panel channel is not text-based.");

  const message = await channel.send(buildPanelPayload(setting));
  await prisma.log.create({
    data: {
      guildId: guild.id,
      userId: req.user.id,
      type: "ticket.panel.send",
      message: `Ticket panel sent to ${setting.ticketPanelChannelId}`,
      metadata: { messageId: message.id, channelId: setting.ticketPanelChannelId }
    }
  });

  res.status(201).json({ id: message.id, url: message.url });
}));
