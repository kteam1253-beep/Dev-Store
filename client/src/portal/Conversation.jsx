import { useEffect, useLayoutEffect, useRef, useState } from "react";
import clsx from "clsx";
import { ArrowDown, FileText, ImagePlus, RotateCw, SendHorizontal, X } from "lucide-react";
import { usePortal } from "./context.js";
import { formatDay, formatTime, isSameDay, prepareImage } from "./helpers.js";
import { errorText } from "./i18n.js";
import { localizeSystemText } from "./serviceTranslations.js";
import { Avatar, Button, EmptyState, IconButton, Notice, Sheet } from "./ui.jsx";
import { RichText } from "./RichText.jsx";

const MESSAGE_LIMIT = 1700;
const GROUP_WINDOW_MS = 5 * 60 * 1000;
const drafts = new Map();
const hasKeyboard = () => window.matchMedia("(hover: hover) and (pointer: fine)").matches;

const Attachment = ({ file, onOpen }) => {
  const { t } = usePortal();
  if (!file.isImage) {
    return (
      <a className="p-file" href={file.url} target="_blank" rel="noreferrer noopener">
        <FileText size={18} aria-hidden="true" /><span>{file.name}</span>
      </a>
    );
  }
  return (
    <button type="button" className="p-image" onClick={() => onOpen(file)} aria-label={`${t.chat.openImage}: ${file.name}`}>
      <img src={file.url} alt="" loading="lazy" style={file.width ? { aspectRatio: `${file.width} / ${file.height}` } : undefined} />
    </button>
  );
};

const Message = ({ message, first, last, onOpenImage, pending, onRetry, onDiscard }) => {
  const { t, language, data } = usePortal();
  if (message.kind === "system") {
    const localize = (value) => localizeSystemText(value, language, data?.services);
    return (
      <li className="p-system">
        {message.content && <RichText locale={t.locale}>{message.content}</RichText>}
        {message.embeds.map((embed, index) => (
          <div key={index}>
            {embed.title && <p className="p-system-title">{localize(embed.title)}</p>}
            {embed.description && <RichText locale={t.locale}>{localize(embed.description)}</RichText>}
          </div>
        ))}
        {message.attachments.map((file) => <Attachment key={file.id} file={file} onOpen={onOpenImage} />)}
      </li>
    );
  }
  return (
    <li className={clsx("p-message", message.mine && "p-message--mine", first && "is-first", last && "is-last", pending?.failed && "is-failed")}>
      {!message.mine && <span className="p-message-avatar">{last && <Avatar src={message.avatar} name={message.author} team={message.team} size={32} />}</span>}
      <div className="p-message-main">
        {first && !message.mine && (
          <p className="p-message-author">{message.author}{message.team && <span>{t.chat.team}</span>}</p>
        )}
        <div className={clsx("p-bubble", !message.content && !message.embeds.length && "p-bubble--media")}>
          {message.mine && <span className="p-sr">{t.chat.you}: </span>}
          {message.attachments.map((file) => <Attachment key={file.id} file={file} onOpen={onOpenImage} />)}
          {message.content && <RichText locale={t.locale}>{message.content}</RichText>}
          {message.embeds.map((embed, index) => (
            <div key={index} className="p-embed">
              {embed.title && <strong>{embed.title}</strong>}
              {embed.description && <RichText locale={t.locale}>{embed.description}</RichText>}
            </div>
          ))}
        </div>
        {pending?.failed ? (
          <div className="p-message-failed" role="alert">
            <span>{t.chat.failed}. {pending.reason}</span>
            <button type="button" onClick={onRetry}><RotateCw size={14} aria-hidden="true" /> {t.chat.resend}</button>
            <button type="button" onClick={onDiscard}>{t.chat.discard}</button>
          </div>
        ) : last && <p className="p-message-time">{pending ? t.chat.sending : formatTime(message.createdAt, t)}</p>}
      </div>
    </li>
  );
};

const Composer = ({ draftKey, canAttach, onSubmit }) => {
  const { t } = usePortal();
  const [value, setValue] = useState(() => drafts.get(draftKey) || "");
  const [image, setImage] = useState("");
  const [error, setError] = useState("");
  const inputRef = useRef(null);
  const fileRef = useRef(null);

  useLayoutEffect(() => {
    const input = inputRef.current;
    input.style.height = "auto";
    input.style.height = `${Math.min(input.scrollHeight + 2, 144)}px`;
    if (value) drafts.set(draftKey, value); else drafts.delete(draftKey);
  }, [value, draftKey]);

  const pickImage = async (file) => {
    if (!file) return;
    setError("");
    try { setImage(await prepareImage(file)); } catch { setError(t.chat.imageInvalid); }
  };

  const submit = (event) => {
    event?.preventDefault();
    const content = value.trim();
    if (!content && !image) return;
    onSubmit({ content, image: image || undefined });
    setValue("");
    setImage("");
    inputRef.current.focus();
  };

  return (
    <form className="p-composer" onSubmit={submit}>
      {error && <Notice tone="danger">{error}</Notice>}
      {image && (
        <div className="p-composer-image">
          <img src={image} alt="" />
          <IconButton icon={X} label={t.chat.removeImage} onClick={() => setImage("")} />
        </div>
      )}
      <div className="p-composer-row">
        {canAttach && <>
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(event) => { pickImage(event.target.files[0]); event.target.value = ""; }} />
          <IconButton icon={ImagePlus} label={t.chat.attach} onClick={() => fileRef.current.click()} />
        </>}
        <textarea
          ref={inputRef}
          rows={1}
          value={value}
          maxLength={MESSAGE_LIMIT}
          placeholder={t.chat.placeholder}
          aria-label={t.chat.placeholder}
          onChange={(event) => setValue(event.target.value)}
          onPaste={(event) => {
            const file = canAttach && [...event.clipboardData.files].find((item) => item.type.startsWith("image/"));
            if (file) { event.preventDefault(); pickImage(file); }
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing && hasKeyboard()) submit(event);
          }}
        />
        <button type="submit" className="p-send" disabled={!value.trim() && !image} aria-label={t.chat.send} title={t.chat.send}>
          <SendHorizontal size={20} aria-hidden="true" />
        </button>
      </div>
    </form>
  );
};

export const Conversation = ({ id, messages, status, missing, failed, onRetryLoad, onSend, canAttach, closedAction }) => {
  const { t } = usePortal();
  const [pending, setPending] = useState([]);
  const [viewer, setViewer] = useState(null);
  const [atBottom, setAtBottom] = useState(true);
  const listRef = useRef(null);
  const stick = useRef(true);
  const nextId = useRef(0);

  const scrollToEnd = () => { const list = listRef.current; if (list) list.scrollTop = list.scrollHeight; };
  const count = (messages?.length || 0) + pending.length;
  const lastId = messages?.at(-1)?.id;

  useLayoutEffect(() => { if (stick.current) scrollToEnd(); }, [count, lastId]);

  // Tipkovnica na mobitelu i učitane slike mijenjaju visinu; kraj razgovora ostaje vidljiv.
  useEffect(() => {
    const list = listRef.current;
    if (!list) return undefined;
    const observer = new ResizeObserver(() => { if (stick.current) scrollToEnd(); });
    observer.observe(list);
    observer.observe(list.firstElementChild);
    return () => observer.disconnect();
  }, []);

  const deliver = async (item) => {
    try {
      await onSend({ content: item.content, image: item.image });
      setPending((current) => current.filter((entry) => entry.id !== item.id));
    } catch (error) {
      setPending((current) => current.map((entry) => entry.id === item.id ? { ...entry, failed: true, reason: errorText(error, t) } : entry));
    }
  };

  const submit = ({ content, image }) => {
    const item = { id: `pending-${++nextId.current}`, content, image, createdAt: new Date().toISOString() };
    stick.current = true;
    setPending((current) => [...current, item]);
    deliver(item);
  };

  const retry = (item) => {
    setPending((current) => current.map((entry) => entry.id === item.id ? { ...entry, failed: false } : entry));
    deliver(item);
  };

  const all = [
    ...(messages || []),
    ...pending.map((item) => ({
      id: item.id, content: item.content, mine: true, kind: "user", author: "", createdAt: item.createdAt, embeds: [], pending: item,
      attachments: item.image ? [{ id: item.id, name: "", url: item.image, isImage: true }] : []
    }))
  ];
  const joins = (a, b) => a && b && a.kind === "user" && b.kind === "user" && a.mine === b.mine && a.author === b.author && a.team === b.team
    && isSameDay(a.createdAt, b.createdAt) && new Date(b.createdAt) - new Date(a.createdAt) < GROUP_WINDOW_MS;

  return (
    <div className="p-conversation">
      <div
        className="p-messages"
        ref={listRef}
        role="log"
        aria-label={t.chat.messages}
        tabIndex={0}
        onScroll={(event) => {
          const { scrollHeight, scrollTop, clientHeight } = event.currentTarget;
          stick.current = scrollHeight - scrollTop - clientHeight < 80;
          setAtBottom(stick.current);
        }}
      >
        <div className="p-messages-inner">
          {messages === null && !failed && (
            <div className="p-chat-skeleton" aria-busy="true"><span /><span /><span /></div>
          )}
          {messages === null && failed && (
            <EmptyState title={t.chat.loadFailed} action={<Button variant="secondary" icon={RotateCw} onClick={onRetryLoad}>{t.retry}</Button>} />
          )}
          {messages && !all.length && <EmptyState title={missing ? t.chat.missing : t.chat.empty} />}
          <ol>
            {all.map((message, index) => {
              const previous = all[index - 1];
              const next = all[index + 1];
              return [
                (!previous || !isSameDay(previous.createdAt, message.createdAt)) && (
                  <li key={`${message.id}-day`} className="p-day">{formatDay(message.createdAt, t)}</li>
                ),
                <Message
                  key={message.id}
                  message={message}
                  first={!joins(previous, message)}
                  last={!joins(message, next)}
                  onOpenImage={setViewer}
                  pending={message.pending}
                  onRetry={() => retry(message.pending)}
                  onDiscard={() => setPending((current) => current.filter((entry) => entry.id !== message.id))}
                />
              ];
            })}
          </ol>
        </div>
      </div>
      {!atBottom && <button type="button" className="p-jump" onClick={() => { stick.current = true; scrollToEnd(); }}><ArrowDown size={16} aria-hidden="true" /> {t.chat.jump}</button>}
      {status === "CLOSED"
        ? <div className="p-closed"><p>{t.chat.closedNote}</p>{closedAction}</div>
        : <Composer key={id} draftKey={id} canAttach={canAttach} onSubmit={submit} />}
      {viewer && <Sheet title={viewer.name || t.chat.openImage} size="image" onClose={() => setViewer(null)}><img src={viewer.url} alt={viewer.name} /></Sheet>}
    </div>
  );
};
