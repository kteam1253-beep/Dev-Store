import { useCallback, useState } from "react";
import { api } from "../lib/api.js";
import { usePortal } from "./context.js";
import { storage } from "./helpers.js";
import { errorCode, errorText } from "./i18n.js";
import { useConversation } from "./useConversation.js";
import { Conversation } from "./Conversation.jsx";
import { Button, Field, Notice, Sheet } from "./ui.jsx";

/** Prijavljeni korisnik otvara opći razgovor s timom. */
export const SupportSheet = ({ onClose, onOpened }) => {
  const { t } = usePortal();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await api.post("/api/mobile/support", { message: message.trim() }, { silent: true });
      await onOpened(response.data.id);
    } catch (failure) {
      const existing = failure.response?.data?.details?.ticketId;
      if (existing) await onOpened(existing, errorText(failure, t));
      else { setError(errorText(failure, t)); setBusy(false); }
    }
  };

  return (
    <Sheet title={t.support.title} onClose={onClose} footer={<Button type="submit" form="support-form" block busy={busy} disabled={!message.trim()}>{t.support.send}</Button>}>
      <form id="support-form" className="p-stack" onSubmit={submit}>
        <p className="p-muted">{t.support.intro}</p>
        <Field as="textarea" label={t.support.message} rows={5} required maxLength={4000} value={message} onChange={(event) => setMessage(event.target.value)} placeholder={t.support.placeholder} />
        {error && <Notice tone="danger">{error}</Notice>}
      </form>
    </Sheet>
  );
};

const GUEST_KEY = "devcore-guest-support";
export const readGuestTicket = () => {
  const saved = storage.get(GUEST_KEY);
  return saved?.ticketId && saved?.token ? saved : null;
};

const GuestConversation = ({ ticket, onExpired, onRestart }) => {
  const { t } = usePortal();
  const load = useCallback(async () => (await api.get(`/api/mobile/support-public/${ticket.ticketId}`, {
    headers: { Authorization: `Bearer ${ticket.token}` }, silent: true
  })).data, [ticket]);
  const chat = useConversation({ load, interval: 5000, onError: (error) => { if (errorCode(error) === "GUEST_EXPIRED") onExpired(); } });

  const send = async ({ content }) => {
    const response = await api.post(`/api/mobile/support-public/${ticket.ticketId}/messages`, { content }, {
      headers: { Authorization: `Bearer ${ticket.token}` }, silent: true
    });
    chat.append(response.data);
  };

  return (
    <Conversation
      id={`guest-${ticket.ticketId}`}
      {...chat}
      onRetryLoad={chat.refresh}
      onSend={send}
      closedAction={<Button variant="secondary" onClick={onRestart}>{t.support.startNew}</Button>}
    />
  );
};

/** Podrška bez računa, dostupna s ekrana za prijavu. */
export const GuestSupportSheet = ({ initialEmail, onClose }) => {
  const { t } = usePortal();
  const [ticket, setTicket] = useState(readGuestTicket);
  const [email, setEmail] = useState(initialEmail);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const reset = (notice = "") => {
    storage.remove(GUEST_KEY);
    setTicket(null);
    setError(notice);
  };

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { data } = await api.post("/api/mobile/support-public", { email: email.trim(), message: message.trim() }, { silent: true });
      const next = { ticketId: data.ticketId, token: data.token, email: email.trim().toLowerCase() };
      storage.set(GUEST_KEY, next);
      setTicket(next);
      setMessage("");
    } catch (failure) {
      setError(errorText(failure, t));
    } finally {
      setBusy(false);
    }
  };

  if (ticket) {
    return (
      <Sheet title={t.tickets.support} size="chat" onClose={onClose}>
        <GuestConversation ticket={ticket} onExpired={() => reset(t.support.expired)} onRestart={() => reset()} />
      </Sheet>
    );
  }

  return (
    <Sheet title={t.support.title} onClose={onClose} footer={<Button type="submit" form="guest-form" block busy={busy} disabled={!email.trim() || !message.trim()}>{t.support.send}</Button>}>
      <form id="guest-form" className="p-stack" onSubmit={submit}>
        <p className="p-muted">{t.support.guestIntro}</p>
        <Field label={t.support.email} type="email" autoComplete="email" inputMode="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} placeholder={t.auth.emailPlaceholder} />
        <Field as="textarea" label={t.support.message} rows={5} required maxLength={4000} value={message} onChange={(event) => setMessage(event.target.value)} placeholder={t.support.placeholder} />
        {!message && <button type="button" className="p-chip" onClick={() => setMessage(t.support.forgotMessage)}>{t.support.forgotQuick}</button>}
        {error && <Notice tone="danger">{error}</Notice>}
      </form>
    </Sheet>
  );
};
