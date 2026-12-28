import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import clsx from "clsx";
import { ArrowLeft, CircleCheckBig, LifeBuoy, Search, X } from "lucide-react";
import { api } from "../lib/api.js";
import { usePortal } from "./context.js";
import { formatShort, isUnread, openerName, ticketTitle } from "./helpers.js";
import { errorText } from "./i18n.js";
import { useConversation } from "./useConversation.js";
import { Conversation } from "./Conversation.jsx";
import { Avatar, Button, EmptyState, IconButton, Notice, Segmented, Sheet } from "./ui.jsx";

const TicketRow = ({ ticket, active, onOpen }) => {
  const { t, data, seen, staff } = usePortal();
  const unread = !active && isUnread(ticket, seen);
  const service = data.services.find((item) => item.sourceLabel === ticket.subject);
  const title = staff ? openerName(ticket, t) : ticketTitle(ticket, t);
  return (
    <li>
      <button type="button" className={clsx(unread && "is-unread")} aria-current={active || undefined} onClick={() => onOpen(ticket.id)}>
        {staff
          ? <Avatar src={ticket.opener?.avatar} name={title} size={42} />
          : <span className="p-emoji" aria-hidden="true">{service?.emoji || <LifeBuoy size={20} />}</span>}
        <span className="p-list-text">
          <strong>{title}</strong>
          <span>{staff ? ticketTitle(ticket, t) : ticket.status === "OPEN" ? t.tickets.statusOpen : t.tickets.statusClosed}</span>
        </span>
        <span className="p-list-meta">
          <time dateTime={ticket.updatedAt}>{formatShort(ticket.updatedAt, t)}</time>
          {unread && <span className="p-dot"><span className="p-sr">{t.tickets.unread}</span></span>}
        </span>
      </button>
    </li>
  );
};

const TicketChat = ({ ticket, onBack }) => {
  const { t, staff, markSeen, updateTicket, refresh } = usePortal();
  const [confirming, setConfirming] = useState(false);
  const [closing, setClosing] = useState(false);
  const [closeError, setCloseError] = useState("");
  const { id } = ticket;

  const load = useCallback(async () => (await api.get(`/api/mobile/tickets/${id}/messages`, { silent: true })).data, [id]);
  const chat = useConversation({
    load,
    onLoaded: ({ now, status }) => {
      markSeen(id, now);
      if (status !== ticket.status) updateTicket(id, { status });
    }
  });

  // Povratak na popis: osvježi redoslijed i oznake.
  useEffect(() => () => { refresh(); }, [refresh]);

  const send = async (message) => {
    const response = await api.post(`/api/mobile/tickets/${id}/messages`, message, { silent: true });
    chat.append(response.data);
    // Discord vlastitu poruku javi serveru s malim zakašnjenjem; ne smije se vratiti kao nepročitana.
    markSeen(id, new Date(new Date(response.data.createdAt).getTime() + 5000).toISOString());
  };

  const close = async () => {
    setClosing(true);
    setCloseError("");
    try {
      await api.post(`/api/mobile/tickets/${id}/close`, null, { silent: true });
      chat.setStatus("CLOSED");
      updateTicket(id, { status: "CLOSED" });
      setConfirming(false);
      toast.success(t.chat.closed);
      chat.refresh();
    } catch (error) {
      setCloseError(errorText(error, t));
    } finally {
      setClosing(false);
    }
  };

  const status = chat.status || ticket.status;
  return (
    <section className="p-chat" aria-label={ticketTitle(ticket, t)}>
      <header className="p-chat-head">
        <IconButton icon={ArrowLeft} label={t.back} className="p-chat-back" onClick={onBack} />
        <Avatar src={ticket.opener?.avatar} name={staff ? openerName(ticket, t) : ""} team={!staff} size={38} />
        <div>
          <h1>{staff ? openerName(ticket, t) : ticketTitle(ticket, t)}</h1>
          <p>{staff ? ticketTitle(ticket, t) : t.chat.team}</p>
        </div>
        <span className={clsx("p-status", status === "OPEN" && "is-open")}>{status === "OPEN" ? t.tickets.statusOpen : t.tickets.statusClosed}</span>
        {staff && status === "OPEN" && <IconButton icon={CircleCheckBig} label={t.chat.closeTicket} onClick={() => setConfirming(true)} />}
      </header>
      <Conversation id={id} {...chat} status={status} onRetryLoad={chat.refresh} onSend={send} canAttach />
      {confirming && (
        <Sheet title={t.chat.closeTitle} size="small" onClose={() => setConfirming(false)} footer={<>
          <Button variant="secondary" onClick={() => setConfirming(false)}>{t.cancel}</Button>
          <Button variant="danger" busy={closing} onClick={close}>{t.chat.closeTicket}</Button>
        </>}>
          <p className="p-muted">{t.chat.closeText}</p>
          {closeError && <Notice tone="danger">{closeError}</Notice>}
        </Sheet>
      )}
    </section>
  );
};

export const TicketsView = ({ activeId, onOpen, onBack, onBrowse, onContact }) => {
  const { t, data, staff } = usePortal();
  const [filter, setFilter] = useState("OPEN");
  const [query, setQuery] = useState("");
  const active = data.tickets.find((ticket) => ticket.id === activeId);
  const open = data.tickets.filter((ticket) => ticket.status === "OPEN");
  const closed = data.tickets.filter((ticket) => ticket.status !== "OPEN");

  const matches = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return (ticket) => !needle || [ticketTitle(ticket, t), ticket.subject, ticket.opener?.name, ticket.opener?.email, ticket.opener?.discordId]
      .some((value) => value?.toLocaleLowerCase().includes(needle));
  }, [query, t]);

  const renderList = (tickets) => (
    <ul className="p-list">{tickets.map((ticket) => <TicketRow key={ticket.id} ticket={ticket} active={ticket.id === activeId} onOpen={onOpen} />)}</ul>
  );

  const staffList = () => {
    const visible = (filter === "OPEN" ? open : closed).filter(matches);
    if (visible.length) return renderList(visible);
    if (query.trim()) return <EmptyState title={t.tickets.noMatch} action={<Button variant="secondary" onClick={() => setQuery("")}>{t.tickets.clearSearch}</Button>} />;
    return filter === "OPEN" ? <EmptyState title={t.tickets.emptyOpen}>{t.tickets.emptyOpenHint}</EmptyState> : <EmptyState title={t.tickets.emptyClosed} />;
  };

  return (
    <div className={clsx("p-inbox", active && "has-active")}>
      <div className="p-inbox-list">
        <div className="p-view">
          <header className="p-view-head">
            <h1>{t.tickets.title}</h1>
          </header>
          {staff ? <>
            <div className="p-search">
              <Search size={18} aria-hidden="true" />
              <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t.tickets.search} aria-label={t.tickets.search} />
              {query && <IconButton icon={X} label={t.tickets.clearSearch} onClick={() => setQuery("")} />}
            </div>
            <Segmented label={t.tickets.title} value={filter} onChange={setFilter} options={[{ value: "OPEN", label: t.tickets.open, count: open.length }, { value: "CLOSED", label: t.tickets.closed, count: closed.length }]} />
            {staffList()}
          </> : data.tickets.length ? <>
            {open.length > 0 && renderList(open)}
            {!open.length && data.ticketsEnabled && <Button variant="secondary" onClick={onContact}>{t.tickets.write}</Button>}
            {closed.length > 0 && <section className="p-section"><h2>{t.tickets.closed}</h2>{renderList(closed)}</section>}
          </> : (
            <EmptyState title={t.tickets.emptyMember} action={<div className="p-empty-actions"><Button onClick={onBrowse}>{t.tickets.browse}</Button><Button variant="secondary" onClick={onContact}>{t.tickets.write}</Button></div>}>{t.tickets.emptyMemberHint}</EmptyState>
          )}
        </div>
      </div>
      <div className="p-inbox-chat">
        {active ? <TicketChat key={active.id} ticket={active} onBack={onBack} /> : <EmptyState title={t.tickets.pick} />}
      </div>
    </div>
  );
};
