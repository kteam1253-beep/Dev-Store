import { useCallback, useEffect, useRef, useState } from "react";

const KEEP_SENT_MS = 20_000;

/**
 * Učitava razgovor i osvježava ga dok je ekran vidljiv.
 * Tek poslane poruke zadržava dok ih server ne vrati, da ne trepnu između dva osvježavanja.
 */
export const useConversation = ({ load, onLoaded, onError, interval = 4000 }) => {
  const [state, setState] = useState({ messages: null, status: null, missing: false, failed: false });
  const callbacks = useRef({});
  callbacks.current = { onLoaded, onError };
  const sent = useRef(new Map());
  const alive = useRef(true);
  const requests = useRef(0);

  const refresh = useCallback(async () => {
    const request = ++requests.current;
    try {
      const data = await load();
      if (!alive.current || request !== requests.current) return;
      const known = new Set(data.messages.map((message) => message.id));
      for (const [id, entry] of sent.current) {
        if (known.has(id) || Date.now() - entry.at > KEEP_SENT_MS) sent.current.delete(id);
      }
      setState({
        messages: [...data.messages, ...[...sent.current.values()].map((entry) => entry.message)],
        status: data.status,
        missing: Boolean(data.channelMissing),
        failed: false
      });
      callbacks.current.onLoaded?.(data);
    } catch (error) {
      if (!alive.current || request !== requests.current) return;
      setState((current) => ({ ...current, failed: true }));
      callbacks.current.onError?.(error);
    }
  }, [load]);

  useEffect(() => {
    alive.current = true;
    refresh();
    const tick = () => { if (document.visibilityState === "visible") refresh(); };
    const timer = window.setInterval(tick, interval);
    document.addEventListener("visibilitychange", tick);
    return () => {
      alive.current = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [refresh, interval]);

  const append = useCallback((message) => {
    sent.current.set(message.id, { message, at: Date.now() });
    setState((current) => (current.messages?.some((item) => item.id === message.id)
      ? current
      : { ...current, messages: [...(current.messages || []), message] }));
  }, []);

  const setStatus = useCallback((status) => setState((current) => ({ ...current, status })), []);

  return { ...state, refresh, append, setStatus };
};
