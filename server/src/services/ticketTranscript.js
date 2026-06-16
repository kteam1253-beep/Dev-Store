import { AttachmentBuilder } from "discord.js";

const escapeHtml = (value) =>
  String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

const formatMessageContent = (message) => {
  const parts = [];
  if (message.content) parts.push(escapeHtml(message.content).replace(/\n/g, "<br>"));

  if (message.attachments.size) {
    const attachments = [...message.attachments.values()]
      .map((attachment) => `<a href="${escapeHtml(attachment.url)}" target="_blank" rel="noreferrer">${escapeHtml(attachment.name || attachment.url)}</a>`)
      .join("<br>");
    parts.push(`<div class="attachments">${attachments}</div>`);
  }

  if (message.embeds.length) {
    parts.push(`<div class="embed-note">${message.embeds.length} embed message(s)</div>`);
  }

  return parts.join("") || '<span class="muted">No text content</span>';
};

const fetchAllMessages = async (channel, limit = 1000) => {
  const messages = [];
  let before;

  while (messages.length < limit) {
    const batch = await channel.messages.fetch({ limit: Math.min(100, limit - messages.length), before });
    if (!batch.size) break;
    messages.push(...batch.values());
    before = batch.last().id;
  }

  return messages.sort((a, b) => a.createdTimestamp - b.createdTimestamp);
};

export const createTranscriptAttachment = async (channel) => {
  const messages = await fetchAllMessages(channel);
  const generatedAt = new Date();
  const rows = messages.map((message) => {
    const author = escapeHtml(message.author?.tag || message.author?.username || "Unknown user");
    const avatar = message.author?.displayAvatarURL?.({ extension: "png", size: 64 }) || "";
    const timestamp = new Date(message.createdTimestamp).toLocaleString("hr-HR", { dateStyle: "medium", timeStyle: "short" });

    return `
      <article class="message">
        <img class="avatar" src="${escapeHtml(avatar)}" alt="">
        <div class="body">
          <div class="meta"><strong>${author}</strong><span>${escapeHtml(timestamp)}</span></div>
          <div class="content">${formatMessageContent(message)}</div>
        </div>
      </article>`;
  }).join("\n");

  const html = `<!doctype html>
<html lang="hr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>DEVCORE STUDIO Transcript - #${escapeHtml(channel.name)}</title>
  <style>
    :root { color-scheme: dark; --brand: #5865F2; --bg: #10121A; --panel: #181B26; --text: #F4F5FB; --muted: #A7ABC0; --line: #2A2F42; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: Inter, Segoe UI, Arial, sans-serif; background: var(--bg); color: var(--text); }
    header { padding: 32px; background: linear-gradient(135deg, #5865F2, #7C3AED); border-bottom: 1px solid var(--line); }
    header h1 { margin: 0 0 8px; font-size: 28px; letter-spacing: 0; }
    header p { margin: 0; color: rgba(255,255,255,.82); }
    main { max-width: 980px; margin: 0 auto; padding: 24px; }
    .message { display: flex; gap: 14px; padding: 16px 0; border-bottom: 1px solid var(--line); }
    .avatar { width: 42px; height: 42px; border-radius: 50%; background: var(--panel); flex: 0 0 auto; }
    .body { min-width: 0; flex: 1; }
    .meta { display: flex; flex-wrap: wrap; gap: 8px 12px; align-items: baseline; margin-bottom: 6px; }
    .meta span, .muted { color: var(--muted); font-size: 13px; }
    .content { line-height: 1.55; overflow-wrap: anywhere; }
    .attachments, .embed-note { margin-top: 8px; padding: 10px 12px; border-left: 3px solid var(--brand); background: var(--panel); border-radius: 6px; }
    a { color: #A5B4FC; }
  </style>
</head>
<body>
  <header>
    <h1>DEVCORE STUDIO Transcript</h1>
    <p>#${escapeHtml(channel.name)} - ${messages.length} message(s) - Generated ${escapeHtml(generatedAt.toLocaleString("hr-HR", { dateStyle: "medium", timeStyle: "short" }))}</p>
  </header>
  <main>${rows || '<p class="muted">Ticket has no messages.</p>'}</main>
</body>
</html>`;

  const safeName = channel.name.replace(/[^a-z0-9-_]/gi, "-").toLowerCase();
  return new AttachmentBuilder(Buffer.from(html, "utf8"), { name: `${safeName}-transcript.html` });
};
