import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import { MessagesSquare, PackageOpen, RotateCw, UserRound, Users, WifiOff } from "lucide-react";
import { api } from "../lib/api.js";
import { useAppStore } from "../store/appStore.js";
import { PortalContext } from "../portal/context.js";
import { errorCode, translations } from "../portal/i18n.js";
import { localizePortal } from "../portal/serviceTranslations.js";
import { isUnread, readLanguage, readSeen, storage, writeSeen } from "../portal/helpers.js";
import { Button } from "../portal/ui.jsx";
import { AuthScreen } from "../portal/AuthScreen.jsx";
import { ServiceSheet, ServicesView } from "../portal/ServicesView.jsx";
import { TicketsView } from "../portal/TicketsView.jsx";
import { InstallSheet, ProfileView, UsersView } from "../portal/ProfileView.jsx";
import { SupportSheet } from "../portal/SupportSheets.jsx";
import "../portal/portal.css";

const REFRESH_MS = 20_000;
const RETRY_MS = 8_000;
const themeColors = { dark: "#0d0916", light: "#f7f5fc" };
const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;

/** Tema, boja statusne trake i visina ekrana (iOS ne smanjuje stranicu kad se otvori tipkovnica). */
const usePortalChrome = (theme, language) => {
  useEffect(() => {
    const root = document.documentElement;
    const meta = document.querySelector('meta[name="theme-color"]');
    const media = window.matchMedia("(prefers-color-scheme: light)");
    const previousLang = root.lang;
    const apply = () => {
      const resolved = theme === "system" ? (media.matches ? "light" : "dark") : theme;
      root.dataset.portalTheme = resolved;
      meta?.setAttribute("content", themeColors[resolved]);
    };
    apply();
    root.lang = language;
    media.addEventListener("change", apply);
    return () => {
      media.removeEventListener("change", apply);
      delete root.dataset.portalTheme;
      root.lang = previousLang;
    };
  }, [theme, language]);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return undefined;
    const root = document.documentElement;
    const apply = () => {
      if (viewport.scale > 1.01) return; // korisnik je zumirao, ne diraj raspored
      root.style.setProperty("--p-height", `${Math.round(viewport.height)}px`);
      if (viewport.offsetTop > 0) window.scrollTo(0, 0);
    };
    apply();
    viewport.addEventListener("resize", apply);
    return () => { viewport.removeEventListener("resize", apply); root.style.removeProperty("--p-height"); };
  }, []);
};

const useOnline = () => {
  const [online, setOnline] = useState(() => window.navigator.onLine);
  useEffect(() => {
    const update = () => setOnline(window.navigator.onLine);
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => { window.removeEventListener("online", update); window.removeEventListener("offline", update); };
  }, []);
  return online;
};

const useInstall = (t) => {
  const [prompt, setPrompt] = useState(null);
  const [installed, setInstalled] = useState(isStandalone);
  const doneText = useRef("");
  doneText.current = t.install.done;
  useEffect(() => {
    const onPrompt = (event) => { event.preventDefault(); setPrompt(event); };
    const onInstalled = () => { setInstalled(true); setPrompt(null); toast.success(doneText.current); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => { window.removeEventListener("beforeinstallprompt", onPrompt); window.removeEventListener("appinstalled", onInstalled); };
  }, []);
  return { installed, prompt, clear: () => setPrompt(null) };
};

export default function MobilePortalPage() {
  const [language, setLanguageState] = useState(readLanguage);
  const [theme, setThemeState] = useState(() => storage.get("devcore-theme", "system"));
  const [rawData, setData] = useState(null);
  const [phase, setPhase] = useState("loading"); // loading | auth | blocked | ready
  const [blockedCode, setBlockedCode] = useState("");
  const [checking, setChecking] = useState(false);
  const [seen, setSeen] = useState(null);
  const [supportOpen, setSupportOpen] = useState(false);
  const [installHelp, setInstallHelp] = useState(false);
  const [params, setParams] = useSearchParams();
  const setUser = useAppStore((state) => state.setUser);
  const t = translations[language];
  const data = useMemo(() => localizePortal(rawData, language), [rawData, language]);
  const online = useOnline();
  const install = useInstall(t);
  usePortalChrome(theme, language);

  const setLanguage = (next) => { setLanguageState(next); storage.set("devcore-language", next); };
  const setTheme = (next) => { setThemeState(next); storage.set("devcore-theme", next); };

  const hasData = useRef(false);
  const refresh = useCallback(async () => {
    try {
      const { data: next } = await api.get("/api/mobile/bootstrap", { silent: true });
      hasData.current = true;
      setData(next);
      setSeen((current) => current || readSeen(next.user.id, next.now));
      setPhase("ready");
      return next;
    } catch (error) {
      const code = errorCode(error);
      if (error.response?.status === 401) {
        hasData.current = false;
        setData(null);
        setSeen(null);
        setPhase("auth");
      } else if (!hasData.current || code === "NOT_IN_SERVER" || code === "NO_ROLE") {
        hasData.current = false;
        setBlockedCode(code);
        setPhase("blocked");
      }
      return null; // kratki prekid veze: zadrži ono što je već na ekranu
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const accessDenied = blockedCode === "NOT_IN_SERVER" || blockedCode === "NO_ROLE";
  useEffect(() => {
    if (phase !== "ready" && !(phase === "blocked" && !accessDenied)) return undefined;
    const tick = () => { if (document.visibilityState === "visible") refresh(); };
    const timer = window.setInterval(tick, phase === "ready" ? REFRESH_MS : RETRY_MS);
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("online", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
      window.removeEventListener("online", tick);
    };
  }, [phase, accessDenied, refresh]);

  const userId = data?.user.id;
  const markSeen = useCallback((ticketId, at) => {
    setSeen((current) => (current ? writeSeen(userId, current, ticketId, at) : current));
  }, [userId]);
  const updateTicket = useCallback((ticketId, changes) => {
    setData((current) => current && {
      ...current,
      tickets: current.tickets.map((ticket) => (ticket.id === ticketId ? { ...ticket, ...changes } : ticket))
    });
  }, []);

  const staff = data?.role === "OWNER" || data?.role === "ASSISTANT";
  const context = useMemo(
    () => ({ t, language, setLanguage, theme, setTheme, data, seen, staff, refresh, markSeen, updateTicket }),
    [t, language, theme, data, seen, staff, refresh, markSeen, updateTicket]
  );

  // Ekran je u adresi, pa tipka Natrag na mobitelu radi kao u svakoj aplikaciji.
  const activeTicketId = params.get("t");
  const serviceId = params.get("service");
  const requestedTab = params.get("tab");
  const tabs = [
    { id: "services", icon: PackageOpen },
    { id: "tickets", icon: MessagesSquare },
    ...(data?.role === "OWNER" ? [{ id: "users", icon: Users }] : []),
    { id: "profile", icon: UserRound }
  ];
  if (staff) tabs.unshift(...tabs.splice(1, 1));
  const tab = tabs.some((item) => item.id === requestedTab) ? requestedTab : tabs[0].id;

  const goTab = (next) => setParams({ tab: next });
  const openTicket = (ticketId, options) => setParams({ tab: "tickets", t: ticketId }, options);
  const ticketOpened = async (ticketId, message) => {
    await refresh();
    setSupportOpen(false);
    openTicket(ticketId, { replace: Boolean(serviceId) });
    if (message) toast(message);
  };

  const logout = async () => {
    await api.post("/api/auth/logout", null, { silent: true }).catch(() => undefined);
    hasData.current = false;
    setUser(null);
    setData(null);
    setSeen(null);
    setParams({}, { replace: true });
    setPhase("auth");
  };

  const startInstall = async () => {
    if (!install.prompt) { setInstallHelp(true); return; }
    await install.prompt.prompt();
    install.clear();
  };

  const resetToken = params.get("reset");
  const offlineBar = !online && <p className="p-offline" role="status"><WifiOff size={16} aria-hidden="true" /> {t.offline}</p>;

  const renderScreen = () => {
    if (phase === "loading" && !resetToken) {
      return <div className="p-splash" role="status"><span className="p-splash-mark"><img src="/logo-mark.webp" alt="" /></span><span className="p-sr">{t.loading}</span></div>;
    }
    if (resetToken || phase === "auth") {
      return <AuthScreen
        key={resetToken ? "reset" : "auth"}
        resetToken={resetToken}
        onResetDone={() => setParams({}, { replace: true })}
        onSignedIn={async (message) => { await refresh(); if (message) toast.success(message); }}
      />;
    }
    if (phase === "blocked") {
      const [title, body] = accessDenied ? t.access[blockedCode] : t.access.unavailable;
      const check = async () => { setChecking(true); await refresh(); setChecking(false); };
      return (
        <main className="p-blocked">
          <img src="/logo-mark.webp" alt="" />
          <h1>{title}</h1>
          <p>{body}</p>
          <Button icon={RotateCw} busy={checking} onClick={check}>{accessDenied ? t.access.check : t.retry}</Button>
          {accessDenied && <Button variant="ghost" onClick={logout}>{t.access.otherAccount}</Button>}
        </main>
      );
    }

    const ownOpen = data.tickets.find((ticket) => ticket.mine && ticket.status === "OPEN");
    const unread = data.tickets.filter((ticket) => ticket.id !== activeTicketId && isUnread(ticket, seen)).length;
    const service = tab === "services" && data.services.find((item) => item.id === serviceId);
    const chatOpen = tab === "tickets" && data.tickets.some((ticket) => ticket.id === activeTicketId);

    return (
      <div className={`p-app${chatOpen ? " has-chat" : ""}`}>
        <nav className="p-nav" aria-label={t.nav.label}>
          <div className="p-nav-brand"><img src="/logo-mark.webp" alt="" /><div><strong>DevCore Studio</strong><span>{t.portal}</span></div></div>
          {tabs.map(({ id, icon: Icon }) => (
            <button key={id} type="button" aria-current={tab === id ? "page" : undefined} onClick={() => goTab(id)}>
              <span className="p-nav-icon">
                <Icon size={22} aria-hidden="true" />
                {id === "tickets" && unread > 0 && <span className="p-badge">{unread > 9 ? "9+" : unread}<span className="p-sr"> {t.tickets.unread}</span></span>}
              </span>
              <span>{t.nav[id]}</span>
            </button>
          ))}
        </nav>
        <main className="p-main" key={tab}>
          {tab === "services" && <ServicesView ownOpen={ownOpen} onSelect={(id) => setParams({ tab: "services", service: id })} onOpenTicket={openTicket} onContact={() => setSupportOpen(true)} />}
          {tab === "tickets" && <TicketsView activeId={activeTicketId} onOpen={openTicket} onBack={() => goTab("tickets")} onBrowse={() => goTab("services")} onContact={() => setSupportOpen(true)} />}
          {tab === "users" && <UsersView />}
          {tab === "profile" && <ProfileView canInstall={!install.installed} onInstall={startInstall} onContact={() => (ownOpen ? openTicket(ownOpen.id) : setSupportOpen(true))} onLogout={logout} />}
        </main>
        {service && <ServiceSheet key={service.id} service={service} ownOpen={ownOpen} onClose={() => setParams({ tab: "services" }, { replace: true })} onOpened={ticketOpened} onOpenTicket={(id) => openTicket(id, { replace: true })} />}
        {supportOpen && <SupportSheet onClose={() => setSupportOpen(false)} onOpened={ticketOpened} />}
        {installHelp && <InstallSheet onClose={() => setInstallHelp(false)} />}
      </div>
    );
  };

  return (
    <PortalContext.Provider value={context}>
      <div className="portal">{offlineBar}{renderScreen()}</div>
    </PortalContext.Provider>
  );
}
