import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  Client,
  EmbedBuilder,
  GatewayIntentBits,
  ModalBuilder,
  Partials,
  PermissionFlagsBits,
  TextInputBuilder,
  TextInputStyle
} from "discord.js";
import { env } from "../config/env.js";
import { prisma } from "../config/prisma.js";
import { registerCommands } from "../config/discord.js";
import { commandData } from "./commands.js";
import { createTranscriptAttachment } from "../services/ticketTranscript.js";

let client;
const BRAND_COLOR = 0x5865f2;
const TICKET_IDS = {
  selectCategory: "ticket:category",
  close: "ticket:close",
  addMember: "ticket:add-member",
  transcript: "ticket:transcript",
  delete: "ticket:delete",
  addMemberModal: "ticket:add-member-modal",
  addMemberInput: "ticket:add-member-input"
};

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

const normalizeChannelName = (value) =>
  value.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 90);

const getTicketCategories = (setting) =>
  Array.isArray(setting?.ticketCategories) ? setting.ticketCategories : [];

const getTicketStaffRoleIds = (setting) =>
  [...new Set([
    ...(Array.isArray(setting?.ticketStaffRoleIds) ? setting.ticketStaffRoleIds.filter(Boolean) : []),
    "1510695446039887882",
    "1510700217920651445"
  ])];

const getTicketOwnerId = (channel) => channel?.topic?.match(/owner:(\d+)/)?.[1] || null;

const isTicketChannel = (channel) => channel?.topic?.includes("DEVCORE_TICKET");

const isTicketStaff = (interaction, setting) =>
  interaction.memberPermissions?.has(PermissionFlagsBits.ManageChannels) ||
  getTicketStaffRoleIds(setting).some((roleId) => interaction.member?.roles?.cache?.has(roleId));

export const buildTicketButtons = (isClosed = false) => [
  new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(TICKET_IDS.close)
      .setLabel(isClosed ? "Ticket Zatvoren" : "Zatvori Ticket")
      .setEmoji("🔒")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(isClosed),
    new ButtonBuilder()
      .setCustomId(TICKET_IDS.addMember)
      .setLabel("Dodaj Člana")
      .setEmoji("👥")
      .setStyle(ButtonStyle.Primary)
      .setDisabled(isClosed),
    new ButtonBuilder()
      .setCustomId(TICKET_IDS.transcript)
      .setLabel("Transkript")
      .setEmoji("📄")
      .setStyle(ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(TICKET_IDS.delete)
      .setLabel("Obriši Ticket")
      .setEmoji("🗑️")
      .setStyle(ButtonStyle.Danger)
  )
];

const getCategoryServices = (category) => {
  if (Array.isArray(category?.services) && category.services.length) return category.services;
  if (category?.description) return [category.description];
  return ["Opći zahtjev"];
};

export const sendLogTranscript = async (guild, channel, setting, action, actor) => {
  const logChannelId = setting?.ticketLogChannelId || setting?.logChannelId;
  if (!logChannelId) return null;

  const logChannel = await guild.channels.fetch(logChannelId).catch(() => null);
  if (!logChannel?.isTextBased()) return null;

  const ownerId = getTicketOwnerId(channel);
  const portalEmail = channel?.topic?.match(/portalemail:([^\s]+)/)?.[1];
  const attachment = await createTranscriptAttachment(channel);
  const embed = new EmbedBuilder()
    .setTitle(`📄 Ticket Transcript - ${action}`)
    .setColor(BRAND_COLOR)
    .addFields(
      { name: "Kanal", value: `${channel.name} (${channel.id})`, inline: false },
      { name: "Korisnik", value: ownerId ? `<@${ownerId}> (${ownerId})` : portalEmail || "Nepoznato", inline: true },
      { name: "Akcija", value: action, inline: true },
      { name: "Izvršio", value: `${actor?.username || actor?.tag || "Korisnik"} (${actor?.id || "Portal"})`, inline: true }
    )
    .setTimestamp();

  await logChannel.send({ embeds: [embed], files: [attachment] });
  return attachment;
};

const createTicketChannel = async ({ interaction, setting, subject, details, category }) => {
  if (!setting?.ticketsEnabled) {
    await reply(interaction, "Tickets are disabled in this server.");
    return null;
  }

  const existing = interaction.guild.channels.cache.find((channel) =>
    channel.type === ChannelType.GuildText &&
    channel.topic?.includes(`DEVCORE_TICKET owner:${interaction.user.id}`) &&
    !channel.topic?.includes("status:closed")
  );
  if (existing) {
    if (interaction.deferred) await interaction.editReply({ content: `Već imate otvoren ticket: ${existing}` });
    else await interaction.reply({ content: `Već imate otvoren ticket: ${existing}`, ephemeral: true });
    return null;
  }

  const parent = category?.categoryId || setting.ticketCategoryId || undefined;
  const staffRoleIds = getTicketStaffRoleIds(setting);
  const channel = await interaction.guild.channels.create({
    name: normalizeChannelName(`ticket-${interaction.user.username}`),
    type: ChannelType.GuildText,
    parent,
    topic: `DEVCORE_TICKET owner:${interaction.user.id} category:${category?.id || "slash"} status:open`,
    permissionOverwrites: [
      { id: interaction.guild.id, deny: [PermissionFlagsBits.ViewChannel] },
      {
        id: interaction.user.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory,
          PermissionFlagsBits.AttachFiles,
          PermissionFlagsBits.EmbedLinks
        ]
      },
      ...staffRoleIds.map((roleId) => ({
        id: roleId,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory,
          PermissionFlagsBits.AttachFiles,
          PermissionFlagsBits.EmbedLinks,
          PermissionFlagsBits.ManageMessages
        ]
      })),
      {
        id: interaction.client.user.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory,
          PermissionFlagsBits.AttachFiles,
          PermissionFlagsBits.EmbedLinks,
          PermissionFlagsBits.ManageChannels,
          PermissionFlagsBits.ManageMessages
        ]
      }
    ]
  });

  const guild = await prisma.guild.findUnique({ where: { discordId: interaction.guild.id } });
  await prisma.ticket.create({
    data: {
      guildId: guild.id,
      openerDiscordId: interaction.user.id,
      channelId: channel.id,
      subject: subject || category?.label || "Support ticket"
    }
  });

  const createdAt = Math.floor(Date.now() / 1000);
  const selectedCategory = category || { emoji: "🎫", label: subject || "Support ticket", services: ["Opći zahtjev"] };
  const services = getCategoryServices(selectedCategory).map((item) => `• ${item}`).join("\n");
  const embed = new EmbedBuilder()
    .setTitle(`${selectedCategory.emoji || "🎫"} ${selectedCategory.label}`)
    .setDescription(details || "Hvala na otvaranju ticketa. Opišite zahtjev što detaljnije: cilj projekta, rok, budžet ako postoji i sve relevantne linkove ili privitke.")
    .setColor(BRAND_COLOR)
    .addFields(
      { name: "Korisnik", value: `${interaction.user} (${interaction.user.username})`, inline: true },
      { name: "ID korisnika", value: interaction.user.id, inline: true },
      { name: "Datum kreiranja", value: `<t:${createdAt}:F>`, inline: false },
      { name: "Odabrana kategorija", value: `${selectedCategory.emoji || "🎫"} ${selectedCategory.label}`, inline: false },
      { name: "Usluge", value: services, inline: false },
      { name: "Daljnja komunikacija", value: "DEVCORE STUDIO tim će vam se javiti u ovom kanalu. Molimo pošaljite sve važne informacije u jednoj ili više poruka.", inline: false }
    )
    .setFooter({ text: "DEVCORE STUDIO - Coding the Future." })
    .setTimestamp();

  const staffMentions = staffRoleIds.map((roleId) => `<@&${roleId}>`).join(" ");
  await channel.send({
    content: `${interaction.user} ${staffMentions}`.trim(),
    embeds: [embed],
    components: buildTicketButtons()
  });
  return channel;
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
    const channel = await createTicketChannel({ interaction, setting, subject });
    if (!channel) return;
    return reply(interaction, `Ticket created: ${channel}`);
  }

  if (commandName === "verify") {
    if (!setting?.verificationEnabled || !setting.verificationRoleId) return reply(interaction, "Verification is not configured.");
    const member = await interaction.guild.members.fetch(interaction.user.id);
    await member.roles.add(setting.verificationRoleId);
    return reply(interaction, "You have been verified.");
  }
};

const handleTicketCategorySelect = async (interaction) => {
  if (!interaction.isStringSelectMenu() || interaction.customId !== TICKET_IDS.selectCategory || !interaction.guild) return false;

  const setting = await getGuildSetting(interaction.guild.id);
  const category = getTicketCategories(setting).find((item) => item.id === interaction.values[0]);
  if (!category) {
    await interaction.reply({ content: "This ticket category is no longer available.", ephemeral: true });
    return true;
  }

  await interaction.deferReply({ ephemeral: true });
  const channel = await createTicketChannel({ interaction, setting, category, subject: category.label });
  if (channel) await interaction.editReply({ content: `Ticket je kreiran: ${channel}` });
  return true;
};

const ensureTicketChannel = async (interaction) => {
  if (isTicketChannel(interaction.channel)) return true;
  await interaction.reply({ content: "Ova akcija se može koristiti samo u ticket kanalu.", ephemeral: true }).catch(() => undefined);
  return false;
};

const ensureTicketStaff = async (interaction, setting) => {
  if (isTicketStaff(interaction, setting)) return true;
  await interaction.reply({ content: "Samo DEVCORE STUDIO staff može koristiti ovu akciju.", ephemeral: true }).catch(() => undefined);
  return false;
};

const closeTicket = async (interaction, setting) => {
  const ownerId = getTicketOwnerId(interaction.channel);
  await interaction.deferReply({ ephemeral: true });

  await sendLogTranscript(interaction.guild, interaction.channel, setting, "Zatvoren", interaction.user).catch((error) => {
    console.error("Ticket transcript send failed:", error.message);
  });

  if (ownerId) {
    await interaction.channel.permissionOverwrites.edit(ownerId, {
      SendMessages: false,
      AttachFiles: false
    }).catch(() => undefined);

    const member = await interaction.guild.members.fetch(ownerId).catch(() => null);
    await member?.send({
      embeds: [
        new EmbedBuilder()
          .setTitle("🔒 Ticket zatvoren")
          .setDescription(`Vaš DEVCORE STUDIO ticket **#${interaction.channel.name}** je zatvoren. Transcript je spremljen u logove tima.`)
          .setColor(BRAND_COLOR)
          .setTimestamp()
      ]
    }).catch(() => undefined);
  }

  await prisma.ticket.updateMany({ where: { channelId: interaction.channel.id }, data: { status: "CLOSED" } });
  await interaction.channel.setTopic(`${interaction.channel.topic || ""} status:closed`.replace("status:open", "status:closed")).catch(() => undefined);
  await interaction.message.edit({ components: buildTicketButtons(true) }).catch(() => undefined);
  await interaction.editReply({ content: "Ticket je zatvoren, transcript je poslan u log kanal." });
};

const sendTranscript = async (interaction, setting) => {
  await interaction.deferReply({ ephemeral: true });
  await sendLogTranscript(interaction.guild, interaction.channel, setting, "Ručno generiran", interaction.user);
  await interaction.editReply({ content: "Transcript je poslan u log kanal." });
};

const deleteTicket = async (interaction, setting) => {
  await interaction.reply({ content: "Ticket se briše za 5 sekundi. Transcript se šalje u log kanal.", ephemeral: true });
  await sendLogTranscript(interaction.guild, interaction.channel, setting, "Obrisan", interaction.user).catch((error) => {
    console.error("Ticket transcript before delete failed:", error.message);
  });
  await prisma.ticket.updateMany({ where: { channelId: interaction.channel.id }, data: { status: "CLOSED" } });
  setTimeout(() => {
    interaction.channel.delete(`Ticket deleted by ${interaction.user.tag}`).catch((error) => {
      console.error("Ticket delete failed:", error.message);
    });
  }, 5000);
};

const showAddMemberModal = async (interaction) => {
  const modal = new ModalBuilder()
    .setCustomId(TICKET_IDS.addMemberModal)
    .setTitle("Dodaj člana u ticket");

  const input = new TextInputBuilder()
    .setCustomId(TICKET_IDS.addMemberInput)
    .setLabel("Discord ID korisnika")
    .setPlaceholder("Primjer: 123456789012345678")
    .setRequired(true)
    .setStyle(TextInputStyle.Short);

  modal.addComponents(new ActionRowBuilder().addComponents(input));
  await interaction.showModal(modal);
};

const addMemberFromModal = async (interaction) => {
  const userId = interaction.fields.getTextInputValue(TICKET_IDS.addMemberInput).trim();
  if (!/^\d{17,20}$/.test(userId)) {
    await interaction.reply({ content: "Unesi ispravan Discord korisnički ID.", ephemeral: true });
    return;
  }

  const member = await interaction.guild.members.fetch(userId).catch(() => null);
  if (!member) {
    await interaction.reply({ content: "Korisnik nije pronađen na serveru.", ephemeral: true });
    return;
  }

  await interaction.channel.permissionOverwrites.edit(userId, {
    ViewChannel: true,
    SendMessages: true,
    ReadMessageHistory: true,
    AttachFiles: true,
    EmbedLinks: true
  });

  await interaction.reply({ content: `${member} je dodan u ticket.`, ephemeral: true });
  await interaction.channel.send({
    embeds: [
      new EmbedBuilder()
        .setDescription(`👥 ${member} je dodan u ticket.`)
        .setColor(BRAND_COLOR)
        .setTimestamp()
    ]
  });
};

const handleTicketButton = async (interaction) => {
  if (!interaction.isButton() || !Object.values(TICKET_IDS).includes(interaction.customId)) return false;
  if (![TICKET_IDS.close, TICKET_IDS.addMember, TICKET_IDS.transcript, TICKET_IDS.delete].includes(interaction.customId)) return false;
  if (!interaction.guild) return false;

  const setting = await getGuildSetting(interaction.guild.id);
  if (!await ensureTicketChannel(interaction)) return true;

  if (interaction.customId === TICKET_IDS.close) await closeTicket(interaction, setting);
  if (interaction.customId === TICKET_IDS.addMember && await ensureTicketStaff(interaction, setting)) await showAddMemberModal(interaction);
  if (interaction.customId === TICKET_IDS.transcript && await ensureTicketStaff(interaction, setting)) await sendTranscript(interaction, setting);
  if (interaction.customId === TICKET_IDS.delete && await ensureTicketStaff(interaction, setting)) await deleteTicket(interaction, setting);
  return true;
};

const handleAddMemberModal = async (interaction) => {
  if (!interaction.isModalSubmit() || interaction.customId !== TICKET_IDS.addMemberModal || !interaction.guild) return false;

  const setting = await getGuildSetting(interaction.guild.id);
  if (!await ensureTicketChannel(interaction)) return true;
  if (!await ensureTicketStaff(interaction, setting)) return true;
  await addMemberFromModal(interaction);
  return true;
};

const handleInteraction = async (interaction) => {
  if (await handleTicketCategorySelect(interaction)) return;
  if (await handleTicketButton(interaction)) return;
  if (await handleAddMemberModal(interaction)) return;
  await handleCommand(interaction);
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

  client.on("interactionCreate", handleInteraction);

  // Svaka poruka u ticketu osvježava "zadnju aktivnost" po kojoj portal sortira razgovore i označava nepročitane.
  client.on("messageCreate", async (message) => {
    if (!isTicketChannel(message.channel)) return;
    await prisma.ticket.updateMany({
      where: { channelId: message.channel.id, status: "OPEN" },
      data: { updatedAt: new Date() }
    });
  });

  // Obrisan kanal znači zatvoren ticket, inače korisnik ne bi mogao otvoriti novi.
  client.on("channelDelete", async (channel) => {
    await prisma.ticket.updateMany({ where: { channelId: channel.id, status: "OPEN" }, data: { status: "CLOSED" } });
  });

  // Bez ovoga jedna neuspjela naredba (npr. /ban bez dozvole) ruši cijeli proces, uključujući portal.
  client.on("error", (error) => console.error("Discord bot error:", error));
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
