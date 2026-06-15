import {
  ChannelType,
  Client,
  EmbedBuilder,
  GatewayIntentBits,
  Partials,
  PermissionFlagsBits
} from "discord.js";
import { env } from "../config/env.js";
import { prisma } from "../config/prisma.js";
import { registerCommands } from "../config/discord.js";
import { commandData } from "./commands.js";

let client;

const formatTemplate = (template, member) =>
  (template || "")
    .replaceAll("{user}", `${member.user}`)
    .replaceAll("{username}", member.user.username)
    .replaceAll("{server}", member.guild.name)
    .replaceAll("{memberCount}", String(member.guild.memberCount));

const getGuildSetting = async (guildDiscordId) => {
  const guild = await prisma.guild.findUnique({
    where: { discordId: guildDiscordId },
    include: { settings: true }
  });
  return guild?.settings;
};

const logAction = async (guildDiscordId, type, message, metadata = {}) => {
  const guild = await prisma.guild.findUnique({ where: { discordId: guildDiscordId } });
  await prisma.log.create({
    data: { guildId: guild?.id, type, message, metadata }
  });
};

const reply = (interaction, content, ephemeral = true) =>
  interaction.reply({ content, ephemeral }).catch(() => undefined);

const handleCommand = async (interaction) => {
  if (!interaction.isChatInputCommand() || !interaction.guild) return;
  const { commandName } = interaction;
  const setting = await getGuildSetting(interaction.guild.id);

  if (["ban", "kick", "timeout", "warn", "clear"].includes(commandName) && setting?.moderationEnabled === false) {
    return reply(interaction, "Moderation commands are disabled in this server.");
  }

  if (commandName === "ping") {
    return reply(interaction, `Pong. WebSocket latency is ${interaction.client.ws.ping}ms.`, false);
  }

  if (commandName === "userinfo") {
    const user = interaction.options.getUser("user") || interaction.user;
    const member = await interaction.guild.members.fetch(user.id).catch(() => null);
    const embed = new EmbedBuilder()
      .setColor(0x5865f2)
      .setTitle(`${user.username}`)
      .setThumbnail(user.displayAvatarURL())
      .addFields(
        { name: "User ID", value: user.id, inline: true },
        { name: "Created", value: `<t:${Math.floor(user.createdTimestamp / 1000)}:R>`, inline: true },
        { name: "Joined", value: member?.joinedTimestamp ? `<t:${Math.floor(member.joinedTimestamp / 1000)}:R>` : "Unknown", inline: true }
      );
    return interaction.reply({ embeds: [embed] });
  }

  if (commandName === "serverinfo") {
    const embed = new EmbedBuilder()
      .setColor(0x57f287)
      .setTitle(interaction.guild.name)
      .setThumbnail(interaction.guild.iconURL())
      .addFields(
        { name: "Server ID", value: interaction.guild.id, inline: true },
        { name: "Members", value: String(interaction.guild.memberCount), inline: true },
        { name: "Created", value: `<t:${Math.floor(interaction.guild.createdTimestamp / 1000)}:R>`, inline: true }
      );
    return interaction.reply({ embeds: [embed] });
  }

  if (commandName === "avatar") {
    const user = interaction.options.getUser("user") || interaction.user;
    return interaction.reply({ content: user.displayAvatarURL({ size: 1024 }), ephemeral: false });
  }

  if (commandName === "ban") {
    const user = interaction.options.getUser("user", true);
    const reason = interaction.options.getString("reason") || "No reason provided";
    await interaction.guild.members.ban(user.id, { reason });
    await logAction(interaction.guild.id, "moderation.ban", `${user.tag} was banned`, { moderatorId: interaction.user.id, reason });
    return reply(interaction, `Banned ${user.tag}.`);
  }

  if (commandName === "kick") {
    const user = interaction.options.getUser("user", true);
    const member = await interaction.guild.members.fetch(user.id);
    const reason = interaction.options.getString("reason") || "No reason provided";
    await member.kick(reason);
    await logAction(interaction.guild.id, "moderation.kick", `${user.tag} was kicked`, { moderatorId: interaction.user.id, reason });
    return reply(interaction, `Kicked ${user.tag}.`);
  }

  if (commandName === "timeout") {
    const user = interaction.options.getUser("user", true);
    const member = await interaction.guild.members.fetch(user.id);
    const minutes = interaction.options.getInteger("minutes", true);
    const reason = interaction.options.getString("reason") || "No reason provided";
    await member.timeout(minutes * 60 * 1000, reason);
    await logAction(interaction.guild.id, "moderation.timeout", `${user.tag} was timed out`, { moderatorId: interaction.user.id, minutes, reason });
    return reply(interaction, `Timed out ${user.tag} for ${minutes} minute(s).`);
  }

  if (commandName === "warn") {
    const user = interaction.options.getUser("user", true);
    const reason = interaction.options.getString("reason", true);
    await prisma.warning.create({
      data: { guildDiscordId: interaction.guild.id, userDiscordId: user.id, moderatorId: interaction.user.id, reason }
    });
    await logAction(interaction.guild.id, "moderation.warn", `${user.tag} was warned`, { moderatorId: interaction.user.id, reason });
    return reply(interaction, `Warned ${user.tag}.`);
  }

  if (commandName === "warnings") {
    const user = interaction.options.getUser("user", true);
    const warnings = await prisma.warning.findMany({
      where: { guildDiscordId: interaction.guild.id, userDiscordId: user.id },
      orderBy: { createdAt: "desc" },
      take: 10
    });
    if (!warnings.length) return reply(interaction, `${user.tag} has no warnings.`);
    return reply(interaction, warnings.map((warning, index) => `${index + 1}. ${warning.reason}`).join("\n"));
  }

  if (commandName === "clear") {
    const amount = interaction.options.getInteger("amount", true);
    const deleted = await interaction.channel.bulkDelete(amount, true);
    await logAction(interaction.guild.id, "moderation.clear", `${deleted.size} messages deleted`, { moderatorId: interaction.user.id });
    return reply(interaction, `Deleted ${deleted.size} message(s).`);
  }

  if (commandName === "ticket") {
    if (!setting?.ticketsEnabled) return reply(interaction, "Tickets are disabled in this server.");
    const subject = interaction.options.getString("subject") || "Support ticket";
    const channel = await interaction.guild.channels.create({
      name: `ticket-${interaction.user.username}`.toLowerCase().replace(/[^a-z0-9-]/g, ""),
      type: ChannelType.GuildText,
      parent: setting.ticketCategoryId || undefined,
      permissionOverwrites: [
        { id: interaction.guild.id, deny: [PermissionFlagsBits.ViewChannel] },
        { id: interaction.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] }
      ]
    });
    const guild = await prisma.guild.findUnique({ where: { discordId: interaction.guild.id } });
    await prisma.ticket.create({ data: { guildId: guild.id, openerDiscordId: interaction.user.id, channelId: channel.id, subject } });
    await channel.send(`${interaction.user}, your ticket has been opened: ${subject}`);
    return reply(interaction, `Ticket created: ${channel}`);
  }

  if (commandName === "verify") {
    if (!setting?.verificationEnabled || !setting.verificationRoleId) return reply(interaction, "Verification is not configured.");
    const member = await interaction.guild.members.fetch(interaction.user.id);
    await member.roles.add(setting.verificationRoleId);
    return reply(interaction, "You have been verified.");
  }
};

export const createBotClient = () => {
  client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMembers,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.MessageContent
    ],
    partials: [Partials.Channel]
  });

  client.once("ready", async () => {
    await registerCommands(commandData);
    for (const guild of client.guilds.cache.values()) {
      await prisma.guild.upsert({
        where: { discordId: guild.id },
        update: { name: guild.name, icon: guild.icon, botJoined: true },
        create: { discordId: guild.id, name: guild.name, icon: guild.icon, botJoined: true, settings: { create: {} } }
      });
    }
    console.log(`Discord bot online as ${client.user.tag}`);
  });

  client.on("guildCreate", async (guild) => {
    await prisma.guild.upsert({
      where: { discordId: guild.id },
      update: { name: guild.name, icon: guild.icon, botJoined: true },
      create: { discordId: guild.id, name: guild.name, icon: guild.icon, botJoined: true, settings: { create: {} } }
    });
  });

  client.on("guildMemberAdd", async (member) => {
    const setting = await getGuildSetting(member.guild.id);
    if (setting?.autoRoleEnabled && Array.isArray(setting.autoRoleIds)) {
      await member.roles.add(setting.autoRoleIds).catch(() => undefined);
    }
    if (setting?.welcomeEnabled && setting.welcomeChannelId) {
      const channel = member.guild.channels.cache.get(setting.welcomeChannelId);
      await channel?.send(formatTemplate(setting.welcomeMessage || "Welcome {user} to {server}!", member));
    }
  });

  client.on("guildMemberRemove", async (member) => {
    const setting = await getGuildSetting(member.guild.id);
    if (setting?.leaveEnabled && setting.leaveChannelId) {
      const channel = member.guild.channels.cache.get(setting.leaveChannelId);
      await channel?.send(formatTemplate(setting.leaveMessage || "{username} left {server}.", member));
    }
  });

  client.on("interactionCreate", handleCommand);
  return client;
};

export const startBot = async () => {
  const bot = createBotClient();
  await bot.login(env.DISCORD_BOT_TOKEN);
  return bot;
};

export const getBotClient = () => {
  if (!client) throw new Error("Discord client has not been initialized");
  return client;
};
