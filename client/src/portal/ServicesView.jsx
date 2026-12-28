import { useState } from "react";
import { Check, ChevronRight, Lock } from "lucide-react";
import { api } from "../lib/api.js";
import { usePortal } from "./context.js";
import { formatShort, isUnread, ticketTitle } from "./helpers.js";
import { errorText } from "./i18n.js";
import { Button, EmptyState, Field, Notice, Sheet } from "./ui.jsx";

export const ServiceSheet = ({ service, ownOpen, onClose, onOpened, onOpenTicket }) => {
  const { t, data } = usePortal();
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const included = service.services?.filter(Boolean) || [];

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await api.post("/api/mobile/tickets", { categoryId: service.id, details: details.trim() }, { silent: true });
      await onOpened(response.data.id);
    } catch (failure) {
      const existing = failure.response?.data?.details?.ticketId;
      if (existing) await onOpened(existing, errorText(failure, t));
      else { setError(errorText(failure, t)); setBusy(false); }
    }
  };

  const footer = ownOpen
    ? <Button block onClick={() => onOpenTicket(ownOpen.id)}>{t.services.openExisting}</Button>
    : <Button type="submit" form="service-form" block busy={busy} disabled={!data.ticketsEnabled}>{t.services.send}</Button>;

  return (
    <Sheet title={service.label} icon={<span className="p-emoji" aria-hidden="true">{service.emoji || "✨"}</span>} onClose={onClose} footer={footer}>
      <form id="service-form" className="p-stack" onSubmit={submit}>
        <p className="p-muted">{service.description || t.services.noDescription}</p>
        {included.length > 0 && <section>
          <h3>{t.services.included}</h3>
          <ul className="p-included">{included.map((item) => <li key={item}><Check size={16} aria-hidden="true" />{item}</li>)}</ul>
        </section>}
        {ownOpen ? <Notice>{t.services.hasOpen}</Notice>
          : !data.ticketsEnabled ? <Notice tone="warning">{t.services.disabled}</Notice>
            : <>
              <Field as="textarea" label={t.services.question} hint={t.services.optional} rows={4} maxLength={2000} value={details} onChange={(event) => setDetails(event.target.value)} placeholder={t.services.questionPlaceholder} />
              <p className="p-private"><Lock size={14} aria-hidden="true" /> {t.services.private}</p>
            </>}
        {error && <Notice tone="danger">{error}</Notice>}
      </form>
    </Sheet>
  );
};

export const ServicesView = ({ ownOpen, onSelect, onOpenTicket, onContact }) => {
  const { t, data, seen } = usePortal();
  return (
    <div className="p-view">
      <header className="p-view-head"><h1>{t.services.title}</h1><p>{t.services.intro}</p></header>
      {!data.ticketsEnabled && <Notice tone="warning">{t.services.disabled}</Notice>}
      {ownOpen && (
        <button type="button" className="p-resume" onClick={() => onOpenTicket(ownOpen.id)}>
          <span><strong>{t.services.resume}</strong><span>{ticketTitle(ownOpen, t)}</span></span>
          {isUnread(ownOpen, seen) ? <span className="p-dot"><span className="p-sr">{t.tickets.unread}</span></span> : <time>{formatShort(ownOpen.updatedAt, t)}</time>}
          <ChevronRight size={20} aria-hidden="true" />
        </button>
      )}
      {data.services.length ? (
        <ul className="p-list p-list--services">
          {data.services.map((service) => (
            <li key={service.id}>
              <button type="button" onClick={() => onSelect(service.id)}>
                <span className="p-emoji" aria-hidden="true">{service.emoji || "✨"}</span>
                <span className="p-list-text">
                  <strong>{service.label}</strong>
                  <span>{service.description || t.services.noDescription}</span>
                </span>
                <ChevronRight size={20} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : <EmptyState title={t.services.empty} action={!ownOpen && <Button onClick={onContact}>{t.support.title}</Button>}>{t.services.emptyHint}</EmptyState>}
    </div>
  );
};
