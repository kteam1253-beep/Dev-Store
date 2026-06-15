import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder
} from "discord.js";

const buttonStyles = {
  LINK: ButtonStyle.Link,
  PRIMARY: ButtonStyle.Primary,
  SECONDARY: ButtonStyle.Secondary,
  SUCCESS: ButtonStyle.Success,
  DANGER: ButtonStyle.Danger
};

export const toDiscordEmbeds = (payload = []) =>
  payload.map((embed) => {
    const builder = new EmbedBuilder();
    if (embed.title) builder.setTitle(embed.title);
    if (embed.description) builder.setDescription(embed.description);
    if (embed.color) builder.setColor(Number.parseInt(embed.color.replace("#", ""), 16));
    if (embed.author?.name) builder.setAuthor({ name: embed.author.name, iconURL: embed.author.iconUrl || undefined });
    if (embed.thumbnail) builder.setThumbnail(embed.thumbnail);
    if (embed.image) builder.setImage(embed.image);
    if (embed.footer?.text) builder.setFooter({ text: embed.footer.text, iconURL: embed.footer.iconUrl || undefined });
    if (embed.timestamp) builder.setTimestamp(new Date());
    if (Array.isArray(embed.fields)) {
      builder.addFields(embed.fields.filter((field) => field.name && field.value).map((field) => ({
        name: field.name,
        value: field.value,
        inline: Boolean(field.inline)
      })));
    }
    return builder;
  });

export const toDiscordComponents = (buttons = []) => {
  const rows = [];
  for (let index = 0; index < buttons.length; index += 5) {
    const rowButtons = buttons.slice(index, index + 5).map((button) => {
      const builder = new ButtonBuilder()
        .setLabel(button.label || "Button")
        .setStyle(buttonStyles[button.style] || ButtonStyle.Secondary);
      if (button.emoji) builder.setEmoji(button.emoji);
      if (button.style === "LINK") builder.setURL(button.url);
      else builder.setCustomId(button.customId || `button:${button.label || "custom"}`.slice(0, 100));
      return builder;
    });
    rows.push(new ActionRowBuilder().addComponents(rowButtons));
  }
  return rows;
};
