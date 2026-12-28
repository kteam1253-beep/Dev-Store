/* localStorage zna baciti grešku (privatni način, blokirani kolačići), pa ga nikad ne diramo izravno. */
export const storage = {
  get(key, fallback = null) {
    try {
      const value = window.localStorage.getItem(key);
      return value === null ? fallback : JSON.parse(value);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try { window.localStorage.setItem(key, JSON.stringify(value)); } catch { /* bez spremanja */ }
  },
  remove(key) {
    try { window.localStorage.removeItem(key); } catch { /* bez spremanja */ }
  }
};

/** Jezik je u starijoj verziji spremljen kao običan tekst, a ne JSON. */
export const readLanguage = () => {
  try {
    const saved = window.localStorage.getItem("devcore-language")?.replaceAll('"', "");
    if (saved === "hr" || saved === "en") return saved;
  } catch { /* zadani jezik */ }
  return "hr";
};

const dayKey = (value) => new Date(value).toDateString();
export const isSameDay = (a, b) => dayKey(a) === dayKey(b);

export const formatTime = (value, t) =>
  new Intl.DateTimeFormat(t.locale, { hour: "2-digit", minute: "2-digit" }).format(new Date(value));

export const formatDate = (value, t) =>
  new Intl.DateTimeFormat(t.locale, { day: "numeric", month: "long", year: "numeric" }).format(new Date(value));

export const formatDay = (value, t) => {
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (isSameDay(value, now)) return t.chat.today;
  if (isSameDay(value, yesterday)) return t.chat.yesterday;
  return formatDate(value, t);
};

/** Kratka oznaka u popisu: danas samo sat, ranije datum. */
export const formatShort = (value, t) => {
  const now = new Date();
  if (isSameDay(value, now)) return formatTime(value, t);
  const sameYear = new Date(value).getFullYear() === now.getFullYear();
  return new Intl.DateTimeFormat(t.locale, { day: "numeric", month: "short", ...(sameYear ? {} : { year: "numeric" }) }).format(new Date(value));
};

export const ticketTitle = (ticket, t) =>
  !ticket.subject || ticket.subject === "Kontakt administracije" ? t.tickets.support : ticket.title || ticket.subject;

export const openerName = (ticket, t) =>
  ticket.opener?.email || ticket.opener?.name || ticket.opener?.discordId || t.tickets.unknownUser;

/* ---------- Nepročitano ---------- */

const seenKey = (userId) => `devcore-seen-${userId}`;

/** Pri prvom otvaranju sve postojeće smatramo pročitanim; od tada pratimo svaki razgovor zasebno. */
export const readSeen = (userId, now) => {
  const saved = storage.get(seenKey(userId));
  if (saved?.baseline) return saved;
  const initial = { baseline: now, tickets: {} };
  storage.set(seenKey(userId), initial);
  return initial;
};

export const writeSeen = (userId, seen, ticketId, at) => {
  if (seen.tickets[ticketId] && new Date(seen.tickets[ticketId]) >= new Date(at)) return seen;
  const next = { ...seen, tickets: { ...seen.tickets, [ticketId]: at } };
  storage.set(seenKey(userId), next);
  return next;
};

export const isUnread = (ticket, seen) =>
  Boolean(seen) && new Date(ticket.updatedAt) > new Date(seen.tickets[ticket.id] || seen.baseline);

/* ---------- Slike ---------- */

const MAX_SIDE = 1920;

/** Smanjuje sliku prije slanja: brže na mobilnoj mreži, a uklanja i podatke o lokaciji. */
export const prepareImage = async (file) => {
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) throw new Error("unsupported");
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  return canvas.toDataURL("image/jpeg", 0.86);
};
