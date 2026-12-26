import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { ArrowLeft, ArrowUpRight, CalendarDays, ChevronRight, CircleHelp, Download, LifeBuoy, LoaderCircle, LockKeyhole, LogOut, Mail, Menu, MessageCircle, PackageOpen, Plus, Send, Shield, Sparkles, Ticket, UserRound, Users, X } from "lucide-react";
import { api } from "../lib/api.js";
import { Button, Empty } from "../components/ui.jsx";

const authText = {
  hr: {
    title: "DevCore portal", newPassword: "Nova lozinka", forgotTitle: "Reset lozinke",
    intro: "Prijavi se Discordom ili koristi email račun za usluge i podršku.",
    forgotIntro: "Upiši email i poslat ćemo ti link za postavljanje nove lozinke.",
    newPasswordIntro: "Postavi novu lozinku za svoj račun.", discord: "Nastavi s Discordom", orEmail: "ili emailom",
    login: "Prijava", register: "Registracija", email: "Email", password: "Lozinka",
    newPasswordLabel: "Nova lozinka", confirmPassword: "Ponovi novu lozinku", passwordHint: "Najmanje 10 znakova",
    remember: "Zapamti me na ovom uređaju", reset: "Pošalji reset link", savePassword: "Spremi novu lozinku",
    signIn: "Prijavi se emailom", createAccount: "Kreiraj račun", forgot: "Zaboravljena lozinka?", back: "Natrag na prijavu",
    recoveryUnavailable: "Reset lozinke emailom još nije konfiguriran.", recoveryFailed: "Email se nije mogao poslati. Pokušaj ponovo kasnije.",
    invalidReset: "Reset link nije valjan ili je istekao. Zatraži novi link.", passwordMismatch: "Lozinke se ne podudaraju.",
    changed: "Lozinka je promijenjena. Prijavljen si.", genericError: "Prijava nije uspjela. Pokušaj ponovo.",
    savedInfo: "Preglednik može ponuditi spremanje emaila i lozinke. Opcija „Zapamti me” čuva prijavu 30 dana.",
    support: "Podrška", serverHint: "Ako se radi o grešci servera, provjeri da je bot online i da ima Server Members Intent.",
    supportLogin: "Za pomoć otvori Kontaktiraj podršku ispod.",
    contactTitle: "Razgovor s administracijom", contactIntro: "Poruka će biti vidljiva tebi i administraciji u portalu.",
    contactMessage: "Poruka", contactPlaceholder: "Opiši kako ti možemo pomoći…",
    contactSend: "Otvori razgovor", contactCancel: "Odustani", contactNav: "Kontaktiraj administraciju",
    contactNotice: "Razgovor ostaje otvoren dok ga administracija ne zatvori.",
    contactAuthRequired: "Upiši email i opiši problem. Administracija će ti odgovoriti u ovom razgovoru.",
    contactEmail: "Email za odgovor",
    contactIssue: "Opiši problem",
    contactIssuePlaceholder: "Npr. zaboravio/la sam lozinku. Što trebam napraviti?",
    contactSuggestion: "Zaboravljena lozinka",
    contactStart: "Pošalji poruku",
    contactReply: "Napiši odgovor…",
    contactClosed: "Razgovor je zatvorila administracija.",
    usersNav: "Korisnici", usersTitle: "Email korisnici", usersSubtitle: "Računi registrirani email adresom.",
    userCreated: "Račun kreiran", userDetails: "Detalji korisnika", passwordNotVisible: "Zbog sigurnosti se lozinka ne prikazuje. Korisnik je treba spremiti u upravitelj lozinki ili na drugo sigurno mjesto.",
    usersLoadError: "Popis korisnika nije moguće učitati.", usersEmpty: "Još nema registriranih email računa.",
    supportButton: "Kontaktiraj podršku",
    supportOpened: "Razgovor je otvoren. Administracija će ti odgovoriti ovdje.", supportUnavailable: "Trenutno nije moguće otvoriti razgovor. Pokušaj kasnije."
  },
  en: {
    title: "DevCore portal", newPassword: "New password", forgotTitle: "Password recovery",
    intro: "Sign in with Discord or use an email account for services and support.",
    forgotIntro: "Enter your email and we’ll send a link to set a new password.",
    newPasswordIntro: "Choose a new password for your account.", discord: "Continue with Discord", orEmail: "or use email",
    login: "Sign in", register: "Create account", email: "Email", password: "Password",
    newPasswordLabel: "New password", confirmPassword: "Confirm new password", passwordHint: "At least 10 characters",
    remember: "Remember me on this device", reset: "Send reset link", savePassword: "Save new password",
    signIn: "Sign in with email", createAccount: "Create account", forgot: "Forgot password?", back: "Back to sign in",
    recoveryUnavailable: "Email password recovery is not configured yet.", recoveryFailed: "We couldn’t send the email. Please try again later.",
    invalidReset: "This reset link is invalid or has expired. Request a new one.", passwordMismatch: "The passwords do not match.",
    changed: "Password changed. You are signed in.", genericError: "Sign in failed. Please try again.",
    savedInfo: "Your browser may offer to save your email and password. Remember me keeps you signed in for 30 days.",
    support: "Support", serverHint: "If this is a server error, check that the bot is online and has the Server Members Intent.",
    supportLogin: "Open Contact support below to message the administration.",
    contactTitle: "Contact administration", contactIntro: "Your message will be visible to you and the administration in the portal.",
    contactMessage: "Message", contactPlaceholder: "Tell us how we can help…",
    contactSend: "Open conversation", contactCancel: "Cancel", contactNav: "Contact administration",
    contactNotice: "The conversation stays open until the administration closes it.",
    contactAuthRequired: "Enter your email and describe the issue. The administration will reply in this conversation.",
    contactEmail: "Email for the reply",
    contactIssue: "Describe the issue",
    contactIssuePlaceholder: "For example: I forgot my password. What should I do?",
    contactSuggestion: "Forgot password",
    contactStart: "Send message",
    contactReply: "Write a reply…",
    contactClosed: "The administration has closed this conversation.",
    usersNav: "Users", usersTitle: "Email users", usersSubtitle: "Accounts registered with an email address.",
    userCreated: "Account created", userDetails: "User details", passwordNotVisible: "For security, the password is not displayed. The user should save it in a password manager or another secure place.",
    usersLoadError: "Could not load the user list.", usersEmpty: "No email accounts have registered yet.",
    supportButton: "Contact support",
    supportOpened: "Conversation opened. The administration will reply here.", supportUnavailable: "Could not open a conversation right now. Please try again later."
  }
};

const roleLabels = { OWNER: "Vlasnik", ASSISTANT: "Pomoćnik", MEMBER: "Novi član" };
const dateLabel = (value) => new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(value));
const timeLabel = (value) => new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" }).format(new Date(value));

export default function MobilePortalPage() {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(true);
  const [failed, setFailed] = useState(false);
  const [failureMessage, setFailureMessage] = useState("");
  const [installPrompt, setInstallPrompt] = useState(null);
  const [showInstallHelp, setShowInstallHelp] = useState(false);
  const [installed, setInstalled] = useState(() => window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true);
  const [tab, setTab] = useState("services");
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeTicket, setActiveTicket] = useState(null);
  const [messages, setMessages] = useState([]);
  const [messageText, setMessageText] = useState("");
  const [service, setService] = useState(null);
  const [details, setDetails] = useState("");
  const [sending, setSending] = useState(false);
  const [closing, setClosing] = useState(false);
  const [filter, setFilter] = useState("");
  const [emailMode, setEmailMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [authErrorCode, setAuthErrorCode] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [authNotice, setAuthNotice] = useState("");
  const [forgotMode, setForgotMode] = useState(false);
  const [resetToken, setResetToken] = useState(() => new URLSearchParams(window.location.search).get("reset") || "");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [supportOpen, setSupportOpen] = useState(false);
  const [supportMessage, setSupportMessage] = useState("");
  const [guestSupportTicket, setGuestSupportTicket] = useState(() => {
    try { return JSON.parse(window.localStorage.getItem("devcore-guest-support") || "null"); } catch { return null; }
  });
  const [guestSupportEmail, setGuestSupportEmail] = useState("");
  const [guestSupportMessage, setGuestSupportMessage] = useState("");
  const [guestSupportMessages, setGuestSupportMessages] = useState([]);
  const [guestSupportBusy, setGuestSupportBusy] = useState(false);
  const [guestSupportError, setGuestSupportError] = useState("");
  const [portalUsers, setPortalUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [selectedPortalUser, setSelectedPortalUser] = useState(null);
  const [language, setLanguage] = useState(() => {
    const saved = window.localStorage.getItem("devcore-language");
    return saved === "en" || saved === "hr" ? saved : "hr";
  });
  const text = authText[language];
  const displayedAuthError = authErrorCode === "EMAIL_NOT_CONFIGURED" ? text.recoveryUnavailable
    : authErrorCode === "EMAIL_SEND_FAILED" ? text.recoveryFailed
      : authErrorCode === "RESET_LINK_INVALID" ? text.invalidReset
        : authError;

  useEffect(() => {
    if (!supportOpen || !guestSupportTicket?.ticketId || !guestSupportTicket?.token) return undefined;
    let active = true;
    const refresh = async () => {
      try {
        const response = await api.get(`/api/mobile/support-public/${guestSupportTicket.ticketId}`, {
          headers: { Authorization: `Bearer ${guestSupportTicket.token}` }
        });
        if (active) {
          setGuestSupportMessages(response.data.messages || []);
          setGuestSupportTicket((current) => current && current.status !== response.data.status ? { ...current, status: response.data.status } : current);
        }
      } catch (error) {
        if (active && error.response?.status === 401) {
          window.localStorage.removeItem("devcore-guest-support");
          setGuestSupportTicket(null);
          setGuestSupportError(text.supportUnavailable);
        }
      }
    };
    refresh();
    const timer = window.setInterval(refresh, 5000);
    return () => { active = false; window.clearInterval(timer); };
  }, [supportOpen, guestSupportTicket, text.supportUnavailable]);

  const startGuestSupportConversation = async (event) => {
    event.preventDefault();
    setGuestSupportBusy(true);
    setGuestSupportError("");
    try {
      const response = await api.post("/api/mobile/support-public", {
        email: guestSupportEmail,
        message: guestSupportMessage
      });
      const ticket = { ticketId: response.data.ticketId, token: response.data.token, email: guestSupportEmail.trim().toLowerCase(), status: response.data.status };
      setGuestSupportEmail(ticket.email);
      window.localStorage.setItem("devcore-guest-support", JSON.stringify(ticket));
      setGuestSupportTicket(ticket);
      setGuestSupportMessages(response.data.messages || []);
      setGuestSupportMessage("");
    } catch (error) {
      setGuestSupportError(error.response?.data?.message || text.supportUnavailable);
    } finally {
      setGuestSupportBusy(false);
    }
  };

  const sendGuestSupportMessage = async (event) => {
    event.preventDefault();
    if (!guestSupportTicket || !guestSupportMessage.trim()) return;
    setGuestSupportBusy(true);
    setGuestSupportError("");
    try {
      await api.post(`/api/mobile/support-public/${guestSupportTicket.ticketId}/messages`, {
        content: guestSupportMessage.trim()
      }, { headers: { Authorization: `Bearer ${guestSupportTicket.token}` } });
      setGuestSupportMessage("");
      const response = await api.get(`/api/mobile/support-public/${guestSupportTicket.ticketId}`, {
        headers: { Authorization: `Bearer ${guestSupportTicket.token}` }
      });
      setGuestSupportMessages(response.data.messages || []);
      setGuestSupportTicket((current) => current && current.status !== response.data.status ? { ...current, status: response.data.status } : current);
    } catch (error) {
      setGuestSupportError(error.response?.data?.message || text.supportUnavailable);
    } finally {
      setGuestSupportBusy(false);
    }
  };

  const loadPortal = useCallback(async (silent = false) => {
    if (!silent) setBusy(true);
    try {
      const response = await api.get("/api/mobile/bootstrap");
      setData(response.data);
      setFailed(false);
      return response.data;
    } catch (error) {
      setFailed(error.response?.status !== 401);
      setFailureMessage(error.response?.data?.message || "Portal se ne može učitati.");
      if (error.response?.status !== 401) toast.error(error.response?.data?.message || "Portal se ne može učitati.");
      return null;
    } finally {
      setBusy(false);
    }
  }, []);

  const openPortalUsers = async () => {
    setTab("users");
    setActiveTicket(null);
    setMenuOpen(false);
    setUsersLoading(true);
    try {
      const response = await api.get("/api/mobile/users");
      setPortalUsers(response.data);
    } catch (error) {
      toast.error(error.response?.data?.message || text.usersLoadError);
    } finally {
      setUsersLoading(false);
    }
  };

  useEffect(() => { loadPortal(); }, [loadPortal]);

  useEffect(() => {
    const onInstallPrompt = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    const onInstalled = () => {
      setInstalled(true);
      setInstallPrompt(null);
      setShowInstallHelp(false);
      toast.success("DevCore aplikacija je instalirana.");
    };
    window.addEventListener("beforeinstallprompt", onInstallPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onInstallPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const loadMessages = useCallback(async (ticketId, silent = false) => {
    try {
      const response = await api.get(`/api/mobile/tickets/${ticketId}/messages`);
      setMessages(response.data);
    } catch (error) {
      if (!silent) toast.error(error.response?.data?.message || "Poruke ticketa se ne mogu učitati.");
    }
  }, []);

  useEffect(() => {
    if (!activeTicket) return undefined;
    loadMessages(activeTicket.id);
    const timer = window.setInterval(async () => {
      loadMessages(activeTicket.id, true);
      const fresh = await loadPortal(true);
      const latest = fresh?.tickets.find((ticket) => ticket.id === activeTicket.id);
      if (latest && latest.status !== activeTicket.status) setActiveTicket(latest);
    }, 7000);
    return () => window.clearInterval(timer);
  }, [activeTicket, loadMessages, loadPortal]);

  const role = data?.role;
  const staff = role === "OWNER" || role === "ASSISTANT";
  const visibleTickets = useMemo(() => (data?.tickets || []).filter((item) => {
    const query = filter.toLowerCase().trim();
    return !query || `${item.subject || ""} ${item.openerDiscordId || item.openerUser?.email || ""}`.toLowerCase().includes(query);
  }), [data?.tickets, filter]);

  const startTicket = async () => {
    if (!service) return;
    setSending(true);
    try {
      const response = await api.post("/api/mobile/tickets", { categoryId: service.id, details });
      const fresh = await loadPortal(true);
      const created = fresh?.tickets.find((item) => item.id === response.data.id) || response.data;
      setService(null);
      setDetails("");
      setTab("tickets");
      setActiveTicket(created);
      toast.success("Ticket je otvoren. Tim će ti odgovoriti ovdje i na Discordu.");
    } catch (error) {
      toast.error(error.response?.data?.message || "Ticket se ne može otvoriti.");
      if (error.response?.data?.details?.ticketId) {
        const fresh = await loadPortal(true);
        const existing = fresh?.tickets.find((item) => item.id === error.response.data.details.ticketId);
        if (existing) { setTab("tickets"); setActiveTicket(existing); }
      }
    } finally {
      setSending(false);
    }
  };

  const sendMessage = async (event) => {
    event.preventDefault();
    const content = messageText.trim();
    if (!content || !activeTicket) return;
    setSending(true);
    try {
      await api.post(`/api/mobile/tickets/${activeTicket.id}/messages`, { content });
      setMessageText("");
      await loadMessages(activeTicket.id, true);
    } catch (error) {
      toast.error(error.response?.data?.message || "Poruka nije poslana.");
    } finally {
      setSending(false);
    }
  };

  const closeTicket = async () => {
    if (!activeTicket || !window.confirm("Zatvoriti ovaj ticket? Transcript će biti poslan u Discord log kanal.")) return;
    setClosing(true);
    try {
      await api.post(`/api/mobile/tickets/${activeTicket.id}/close`);
      const closed = { ...activeTicket, status: "CLOSED" };
      setActiveTicket(closed);
      await loadPortal(true);
      toast.success("Ticket je zatvoren i sinhroniziran s Discordom.");
    } catch (error) {
      toast.error(error.response?.data?.message || "Ticket se ne može zatvoriti.");
    } finally {
      setClosing(false);
    }
  };

  const logout = async () => {
    await api.post("/api/auth/logout").catch(() => undefined);
    setData(null);
    setFailed(false);
  };

  const submitEmailAuth = async (event) => {
    event.preventDefault();
    setAuthLoading(true);
    setAuthError("");
    setAuthErrorCode("");
    setAuthNotice("");
    try {
      if (forgotMode) {
        const response = await api.post("/api/auth/forgot-password", { email, locale: language });
        setAuthNotice(response.data.message);
        return;
      }
      if (resetToken) {
        if (password !== confirmPassword) throw new Error(text.passwordMismatch);
        await api.post("/api/auth/reset-password", { token: resetToken, password, rememberMe });
        setResetToken("");
        window.history.replaceState(null, "", window.location.pathname);
        setPassword("");
        setConfirmPassword("");
        setAuthNotice(text.changed);
        await loadPortal();
        return;
      }
      await api.post(`/api/auth/${emailMode === "register" ? "register" : "login"}`, { email, password, rememberMe });
      await loadPortal();
    } catch (error) {
      const message = error.response?.data?.message || "";
      const lowerMessage = message.toLocaleLowerCase();
      const code = error.response?.data?.details?.code
        || (lowerMessage.includes("password recovery is not configured") || lowerMessage.includes("reset lozinke emailom") ? "EMAIL_NOT_CONFIGURED" : "");
      const translations = {
        "Password recovery is not configured yet. Contact support or configure the email service.": text.recoveryUnavailable,
        "Reset lozinke emailom još nije konfiguriran.": text.recoveryUnavailable,
        "Email se nije mogao poslati. PokuÅ¡aj ponovo kasnije.": text.recoveryFailed,
        "Reset link is invalid or has expired. Request a new one.": text.invalidReset,
        "Email or password is incorrect.": language === "hr" ? "Email ili lozinka nisu točni." : "Email or password is incorrect.",
        "An account with this email already exists. Sign in instead.": language === "hr" ? "Račun s ovim emailom već postoji. Prijavi se." : "An account with this email already exists. Sign in instead."
      };
      setAuthErrorCode(code);
      setAuthError(code === "EMAIL_NOT_CONFIGURED" ? text.recoveryUnavailable
        : code === "EMAIL_SEND_FAILED" ? text.recoveryFailed
          : code === "RESET_LINK_INVALID" ? text.invalidReset
            : error.message === text.passwordMismatch ? text.passwordMismatch
              : translations[message] || message || text.genericError);
    } finally {
      setAuthLoading(false);
    }
  };

  const startSupportConversation = async (event) => {
    event.preventDefault();
    setSending(true);
    try {
      const response = await api.post("/api/mobile/support", { message: supportMessage.trim() });
      const fresh = await loadPortal(true);
      const created = fresh?.tickets.find((ticket) => ticket.id === response.data.id) || response.data;
      setSupportMessage("");
      setSupportOpen(false);
      setTab("tickets");
      setActiveTicket(created);
      toast.success(text.supportOpened);
    } catch (error) {
      const existingId = error.response?.data?.details?.ticketId;
      if (existingId) {
        const fresh = await loadPortal(true);
        const existing = fresh?.tickets.find((ticket) => ticket.id === existingId);
        if (existing) {
          setSupportOpen(false);
          setTab("tickets");
          setActiveTicket(existing);
        }
      } else {
        toast.error(error.response?.data?.message || text.supportUnavailable);
      }
    } finally {
      setSending(false);
    }
  };

  const installApp = async () => {
    if (installed) {
      toast("Aplikacija je već instalirana.");
      return;
    }
    if (!installPrompt) {
      setShowInstallHelp(true);
      return;
    }
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    setInstallPrompt(null);
    if (choice?.outcome === "accepted") setInstalled(true);
    else setShowInstallHelp(true);
  };

  if (busy) return <div className="min-h-screen bg-[#0b0d13] px-5 py-20 text-slate-400"><div className="mx-auto grid max-w-sm justify-items-center gap-3"><LoaderCircle className="animate-spin text-indigo-300" /><p>Učitavam Discord portal…</p></div></div>;
  if (!data) return (
    <div className="relative grid min-h-screen place-items-center overflow-hidden bg-[#0b0d13] px-5 py-10 text-white">
      <div className="absolute -top-32 h-96 w-96 rounded-full bg-indigo-600/20 blur-3xl" />
      <div className="relative w-full max-w-md rounded-3xl border border-white/[0.08] bg-[#151824] p-6 shadow-2xl sm:p-8">
        <div className="mb-5 flex justify-end">
          <div className="grid grid-cols-2 rounded-lg bg-[#0d0f17] p-1" aria-label="Language">
            <button type="button" onClick={() => { setLanguage("hr"); window.localStorage.setItem("devcore-language", "hr"); }} className={language === "hr" ? "rounded-md bg-white/[0.09] px-3 py-1.5 text-[11px] font-semibold text-white" : "rounded-md px-3 py-1.5 text-[11px] text-slate-500"}>HR</button>
            <button type="button" onClick={() => { setLanguage("en"); window.localStorage.setItem("devcore-language", "en"); }} className={language === "en" ? "rounded-md bg-white/[0.09] px-3 py-1.5 text-[11px] font-semibold text-white" : "rounded-md px-3 py-1.5 text-[11px] text-slate-500"}>EN</button>
          </div>
        </div>
        <div className="text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-indigo-500/15 text-indigo-300"><LifeBuoy size={26} /></span>
          <h1 className="mt-4 text-2xl font-semibold">{resetToken ? text.newPassword : forgotMode ? text.forgotTitle : text.title}</h1>
          <p className="mt-2 text-sm leading-6 text-slate-400">{resetToken ? text.newPasswordIntro : forgotMode ? text.forgotIntro : text.intro}</p>
        </div>
        {!resetToken && !forgotMode && <>
          {failed && <p className="mt-4 rounded-xl border border-rose-400/15 bg-rose-400/[0.06] p-3 text-xs leading-5 text-rose-200">{failureMessage} {text.serverHint}</p>}
          <a href={api.defaults.baseURL + "/api/auth/discord/mobile"} className="mt-5 flex h-12 items-center justify-center gap-2 rounded-xl bg-[#5865f2] px-4 text-sm font-semibold transition hover:bg-[#4752c4]"><Shield size={17} /> {text.discord}</a>
          <div className="my-5 flex items-center gap-3 text-[10px] uppercase tracking-widest text-slate-600"><span className="h-px flex-1 bg-white/[0.07]" />{text.orEmail}<span className="h-px flex-1 bg-white/[0.07]" /></div>
          <div className="grid grid-cols-2 rounded-xl bg-[#0d0f17] p-1">
            <button type="button" onClick={() => { setEmailMode("login"); setForgotMode(false); setAuthError(""); setAuthErrorCode(""); setAuthNotice(""); }} className={emailMode === "login" ? "rounded-lg py-2.5 text-xs font-semibold text-white bg-white/[0.08]" : "rounded-lg py-2.5 text-xs font-semibold text-slate-500"}>{text.login}</button>
            <button type="button" onClick={() => { setEmailMode("register"); setForgotMode(false); setAuthError(""); setAuthErrorCode(""); setAuthNotice(""); }} className={emailMode === "register" ? "rounded-lg py-2.5 text-xs font-semibold text-white bg-white/[0.08]" : "rounded-lg py-2.5 text-xs font-semibold text-slate-500"}>{text.register}</button>
          </div>
        </>}
        {failed && (resetToken || forgotMode) && <p className="mt-4 rounded-xl border border-rose-400/15 bg-rose-400/[0.06] p-3 text-xs leading-5 text-rose-200">{failureMessage}</p>}
        <form onSubmit={submitEmailAuth} className="mt-4 grid gap-3">
          {!resetToken && <label className="grid gap-1.5 text-xs font-medium text-slate-400">{text.email}
            <div className="flex h-11 items-center gap-2 rounded-xl border border-white/[0.08] bg-[#0d0f17] px-3 focus-within:border-indigo-400/40">
              <Mail size={15} className="text-slate-600" />
              <input name="username" type="email" autoComplete="username" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="ime@primjer.com" className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-slate-600" />
            </div>
          </label>}
          {!forgotMode && <label className="grid gap-1.5 text-xs font-medium text-slate-400">{resetToken ? text.newPasswordLabel : text.password}
            <div className="flex h-11 items-center gap-2 rounded-xl border border-white/[0.08] bg-[#0d0f17] px-3 focus-within:border-indigo-400/40">
              <LockKeyhole size={15} className="text-slate-600" />
              <input name="password" type="password" autoComplete={resetToken || emailMode === "register" ? "new-password" : "current-password"} required minLength={10} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={text.passwordHint} className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-slate-600" />
            </div>
          </label>}
          {resetToken && <label className="grid gap-1.5 text-xs font-medium text-slate-400">{text.confirmPassword}
            <div className="flex h-11 items-center gap-2 rounded-xl border border-white/[0.08] bg-[#0d0f17] px-3 focus-within:border-indigo-400/40">
              <LockKeyhole size={15} className="text-slate-600" />
              <input name="confirm-password" type="password" autoComplete="new-password" required minLength={10} maxLength={128} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder={text.confirmPassword} className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-slate-600" />
            </div>
          </label>}
          {!forgotMode && !resetToken && <label className="flex items-center gap-2 py-1 text-xs text-slate-400"><input type="checkbox" checked={rememberMe} onChange={(event) => setRememberMe(event.target.checked)} className="h-4 w-4 accent-indigo-500" />{text.remember}</label>}
          {displayedAuthError && <p className="rounded-xl border border-rose-400/15 bg-rose-400/[0.06] p-3 text-xs leading-5 text-rose-200">{displayedAuthError}{authErrorCode === "EMAIL_NOT_CONFIGURED" && <span className="mt-1 block">{text.supportLogin}</span>}</p>}
          {authNotice && <p className="rounded-xl border border-emerald-400/15 bg-emerald-400/[0.06] p-3 text-xs leading-5 text-emerald-200">{authNotice}</p>}
          <button disabled={authLoading} className="mt-1 flex h-11 items-center justify-center gap-2 rounded-xl bg-indigo-500 text-sm font-semibold text-white transition hover:bg-indigo-400 disabled:opacity-50">{authLoading && <LoaderCircle size={16} className="animate-spin" />}{resetToken ? text.savePassword : forgotMode ? text.reset : emailMode === "register" ? text.createAccount : text.signIn}</button>
          {!forgotMode && !resetToken && emailMode === "login" && <button type="button" onClick={() => { setForgotMode(true); setAuthError(""); setAuthErrorCode(""); setAuthNotice(""); }} className="py-2 text-xs font-medium text-indigo-300 hover:text-indigo-200">{text.forgot}</button>}
          {(forgotMode || resetToken) && <button type="button" onClick={() => { setForgotMode(false); setResetToken(""); setAuthError(""); setAuthErrorCode(""); setAuthNotice(""); window.history.replaceState(null, "", window.location.pathname); }} className="py-2 text-xs font-medium text-slate-400 hover:text-white">{text.back}</button>}
        </form>
        {!forgotMode && !resetToken && <p className="mt-4 text-center text-[10px] leading-5 text-slate-600">{text.savedInfo}</p>}
        <div className="mt-5 border-t border-white/[0.06] pt-4 text-center">
          <button type="button" onClick={() => { setGuestSupportEmail((current) => current || email); setGuestSupportError(""); setSupportOpen(true); }} className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-indigo-300 transition hover:bg-indigo-400/[0.08] hover:text-indigo-200"><MessageCircle size={15} />{guestSupportTicket ? text.contactNav : text.supportButton}</button>
        </div>
        {supportOpen && <div className="fixed inset-0 z-[70] grid place-items-center bg-black/70 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) setSupportOpen(false); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="guest-support-title" className="w-full max-w-md rounded-2xl border border-white/[0.09] bg-[#171a26] p-5 shadow-2xl">
            <div className="mb-4 flex items-start gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-indigo-400/10 text-indigo-300"><MessageCircle size={18} /></span><div className="min-w-0 flex-1"><h2 id="guest-support-title" className="font-semibold text-white">{text.contactTitle}</h2><p className="mt-1 text-xs leading-5 text-slate-400">{text.contactAuthRequired}</p><p className="mt-2 text-[11px] text-indigo-300/80">{text.contactNotice}</p></div><button type="button" onClick={() => setSupportOpen(false)} aria-label={text.contactCancel} className="rounded-lg px-2 py-1 text-slate-400 hover:bg-white/[0.05]">×</button></div>
            {guestSupportTicket ? <>
              <div className="mb-3 max-h-[50dvh] min-h-28 space-y-3 overflow-y-auto rounded-xl border border-white/[0.06] bg-[#0d0f17] p-3">
                {guestSupportMessages.map((message) => <div key={message.id} className={`max-w-[90%] rounded-xl px-3 py-2 text-xs leading-5 ${message.content?.startsWith(`**${guestSupportTicket.email} · Portal:**`) ? "ml-auto bg-indigo-500/20 text-indigo-50" : "bg-white/[0.05] text-slate-200"}`}><p className="mb-1 text-[10px] text-slate-500">{message.content?.startsWith(`**${guestSupportTicket.email} · Portal:**`) ? guestSupportTicket.email : message.author}</p>{message.content?.replace(`**${guestSupportTicket.email} · Portal:**\n`, "") || message.embeds?.map((embed) => embed.description).filter(Boolean).join("\n")}</div>)}
                {guestSupportTicket.status === "CLOSED" && <p className="rounded-lg bg-rose-400/[0.08] p-2 text-center text-xs text-rose-200">{text.contactClosed}</p>}
              </div>
              {guestSupportTicket.status !== "CLOSED" && <form onSubmit={sendGuestSupportMessage} className="flex items-end gap-2"><textarea required value={guestSupportMessage} onChange={(event) => setGuestSupportMessage(event.target.value)} maxLength={2000} rows={2} placeholder={text.contactReply} className="min-h-11 flex-1 resize-y rounded-xl border border-white/[0.07] bg-[#0d0f17] p-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-indigo-400/40" /><button type="submit" disabled={guestSupportBusy || !guestSupportMessage.trim()} aria-label={text.contactStart} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-indigo-500 text-white disabled:opacity-50">{guestSupportBusy ? <LoaderCircle size={16} className="animate-spin" /> : <Send size={16} />}</button></form>}
            </> : <form onSubmit={startGuestSupportConversation} className="grid gap-3">
              <label className="grid gap-1.5 text-xs font-medium text-slate-400">{text.contactEmail}<input required type="email" autoComplete="email" maxLength={254} value={guestSupportEmail} onChange={(event) => setGuestSupportEmail(event.target.value)} placeholder="ime@primjer.com" className="h-11 rounded-xl border border-white/[0.08] bg-[#0d0f17] px-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-indigo-400/40" /></label>
              <label className="grid gap-1.5 text-xs font-medium text-slate-400">{text.contactIssue}<textarea required value={guestSupportMessage} onChange={(event) => setGuestSupportMessage(event.target.value)} maxLength={4000} rows={5} placeholder={text.contactIssuePlaceholder} className="resize-y rounded-xl border border-white/[0.07] bg-[#0d0f17] p-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-indigo-400/40" /></label>
              <button type="button" onClick={() => setGuestSupportMessage(language === "hr" ? "Zaboravio/la sam lozinku. Što trebam napraviti?" : "I forgot my password. What should I do?")} className="justify-self-start rounded-lg bg-white/[0.04] px-3 py-2 text-[11px] font-medium text-indigo-200 hover:bg-white/[0.07]">{text.contactSuggestion}</button>
              <button type="submit" disabled={guestSupportBusy || !guestSupportEmail.trim() || !guestSupportMessage.trim()} className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-indigo-500 px-4 text-sm font-semibold text-white transition hover:bg-indigo-400 disabled:opacity-50">{guestSupportBusy && <LoaderCircle size={16} className="animate-spin" />}{text.contactStart}</button>
            </form>}
            {guestSupportError && <p className="mt-3 rounded-lg border border-rose-400/15 bg-rose-400/[0.06] p-2.5 text-xs leading-5 text-rose-200">{guestSupportError}</p>}
          </section>
        </div>}
      </div>
    </div>
  );

  const openCount = data.tickets.filter((ticket) => ticket.status === "OPEN").length;
  const appHeader = <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-[#0b0d13]/90 px-4 pb-3 pt-[max(12px,env(safe-area-inset-top))] backdrop-blur-xl"><div className="mx-auto flex max-w-6xl items-center gap-2 sm:gap-3"><button type="button" onClick={() => setMenuOpen(true)} aria-label="Otvori navigaciju" aria-expanded={menuOpen} className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/[0.07] bg-white/[0.025] text-slate-300 transition hover:border-indigo-300/20 hover:bg-indigo-400/10 hover:text-white"><Menu size={20} /></button><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-indigo-500/15 text-indigo-300"><LifeBuoy size={20} /></span><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-white">{data.guild.name}</p><p className="text-[11px] text-slate-500">Customer portal</p></div><span className={`hidden rounded-full px-2.5 py-1 text-[10px] font-semibold sm:inline-flex ${role === "OWNER" ? "bg-amber-400/10 text-amber-300" : role === "ASSISTANT" ? "bg-violet-400/10 text-violet-300" : "bg-indigo-400/10 text-indigo-300"}`}>{roleLabels[role]}</span>{!installed && <button type="button" onClick={installApp} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-indigo-300/15 bg-indigo-400/[0.07] px-2.5 text-[11px] font-semibold text-indigo-200 transition hover:bg-indigo-400/[0.13] sm:px-3 sm:text-xs"><Download size={15} /><span>Preuzmi aplikaciju</span></button>}<button type="button" onClick={logout} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-white/5 hover:text-white" aria-label="Odjava"><LogOut size={17} /></button></div></header>;

  return <div className="min-h-screen bg-[#0b0d13] pb-[max(24px,env(safe-area-inset-bottom))] text-slate-100">
    {appHeader}
    <main className="mx-auto max-w-6xl px-4 pb-6 pt-5">
      {activeTicket ? <div className="flex min-h-[calc(100dvh-170px)] flex-col overflow-hidden rounded-3xl border border-white/[0.07] bg-[#141722]">
        <div className="flex items-center gap-3 border-b border-white/[0.06] p-4"><button type="button" onClick={() => setActiveTicket(null)} className="grid h-9 w-9 place-items-center rounded-xl bg-white/[0.04] text-slate-300"><ArrowLeft size={17} /></button><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-white">{activeTicket.subject || "Support ticket"}</p><p className="mt-0.5 text-xs text-slate-500">{activeTicket.status === "OPEN" ? "Otvoren" : "Zatvoren"} · #{activeTicket.channelId?.slice(-6)}</p></div>{staff && activeTicket.status === "OPEN" && <button type="button" onClick={closeTicket} disabled={closing} className="rounded-lg border border-rose-400/15 bg-rose-400/[0.06] px-3 py-2 text-xs font-medium text-rose-300 disabled:opacity-50">{closing ? "Zatvaram…" : "Zatvori"}</button>}</div>
        <div className="flex-1 space-y-4 overflow-y-auto p-4">{messages.length ? messages.map((message) => <article key={message.id} className={`flex gap-2.5 ${message.authorId === data.user.id ? "flex-row-reverse" : ""}`}><div className="grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-full bg-indigo-500/15 text-xs font-bold text-indigo-200">{message.avatar ? <img src={message.avatar} alt="" className="h-full w-full object-cover" /> : message.author?.slice(0, 1).toUpperCase()}</div><div className={`max-w-[82%] rounded-2xl px-3 py-2.5 ${message.authorId === data.user.id ? "rounded-tr-md bg-indigo-600/30" : "rounded-tl-md bg-white/[0.045]"}`}><div className="mb-1 flex items-center gap-2"><span className="text-[11px] font-semibold text-slate-300">{message.author}{message.isBot ? " · bot" : ""}</span><span className="text-[10px] text-slate-600">{timeLabel(message.createdAt)}</span></div>{message.content && <p className="whitespace-pre-wrap break-words text-sm leading-5 text-slate-200">{message.content}</p>}{message.embeds?.map((embed, index) => <div key={index} className="mt-2 rounded-lg border-l-2 border-indigo-400 bg-black/10 p-2 text-xs"><strong>{embed.title}</strong><p>{embed.description}</p></div>)}{message.attachments?.map((file) => <a key={file.url} href={file.url} target="_blank" rel="noreferrer" className="mt-2 block text-xs text-indigo-300 underline">📎 {file.name || "Attachment"}</a>)}</div></article>) : <div className="grid h-48 place-items-center text-sm text-slate-500"><span><MessageCircle size={20} className="mx-auto mb-2" />Učitavam poruke…</span></div>}</div>
        {activeTicket.status === "OPEN" ? <form onSubmit={sendMessage} className="flex items-end gap-2 border-t border-white/[0.06] p-3"><textarea value={messageText} onChange={(event) => setMessageText(event.target.value)} maxLength={2000} rows={1} placeholder="Napiši poruku timu…" className="max-h-32 min-h-11 flex-1 resize-y rounded-xl border border-white/[0.07] bg-[#0d0f17] px-3 py-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-indigo-400/40" /><button disabled={sending || !messageText.trim()} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-indigo-500 text-white disabled:opacity-40" aria-label="Pošalji"><Send size={17} /></button></form> : <div className="border-t border-white/[0.06] p-4 text-center text-xs text-slate-500">Ticket je zatvoren. Otvori novi zahtjev ako trebaš dodatnu pomoć.</div>}
      </div> : <>
        <section className="relative overflow-hidden rounded-3xl border border-indigo-300/[0.08] bg-gradient-to-br from-[#1c2140] via-[#15192b] to-[#13151f] p-5"><div className="absolute -right-10 -top-16 h-48 w-48 rounded-full bg-indigo-500/15 blur-3xl" /><div className="relative"><div className="flex items-center gap-2 text-xs font-medium text-indigo-200"><Sparkles size={14} /> PERSONAL SUPPORT</div><h1 className="mt-3 text-2xl font-semibold tracking-tight text-white">Dobro došao, {data.user.username}.</h1><p className="mt-1 text-sm leading-5 text-slate-400">Pregledaj naše usluge ili nastavi razgovor s timom.</p><div className="mt-5 flex gap-2"><div className="rounded-xl bg-white/[0.045] px-3 py-2"><p className="text-lg font-semibold text-white">{data.services.length}</p><p className="text-[10px] text-slate-500">dostupnih usluga</p></div><div className="rounded-xl bg-white/[0.045] px-3 py-2"><p className="text-lg font-semibold text-white">{openCount}</p><p className="text-[10px] text-slate-500">otvorenih ticketa</p></div></div></div></section>
        {tab === "users" && role === "OWNER" ? <section className="mt-6"><div className="mb-3 flex items-end justify-between"><div><p className="text-xs font-medium uppercase tracking-widest text-slate-500">{text.usersNav}</p><h2 className="mt-1 text-lg font-semibold text-white">{text.usersTitle}</h2><p className="mt-1 text-xs text-slate-500">{text.usersSubtitle}</p></div><span className="text-xs text-slate-500">{portalUsers.length}</span></div>{usersLoading ? <div className="grid min-h-40 place-items-center text-slate-400"><LoaderCircle className="animate-spin text-indigo-300" /></div> : portalUsers.length ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">{portalUsers.map((user) => <button key={user.id} type="button" onClick={() => setSelectedPortalUser(user)} className="flex min-h-32 min-w-0 flex-col items-start rounded-2xl border border-white/[0.07] bg-gradient-to-br from-[#171b29] to-[#12141d] p-3.5 text-left transition hover:border-indigo-300/30 hover:bg-indigo-500/[0.05]"><span className="grid h-10 w-10 place-items-center rounded-xl bg-indigo-500/10 text-indigo-300"><Mail size={18} /></span><span className="mt-3 w-full truncate text-xs font-semibold text-slate-100">{user.email}</span><span className="mt-1 text-[10px] text-slate-500">{user.username}</span></button>)}</div> : <Empty>{text.usersEmpty}</Empty>}</section> : tab === "services" ? <section className="mt-6"><div className="mb-3 flex items-end justify-between"><div><p className="text-xs font-medium uppercase tracking-widest text-slate-500">Katalog</p><h2 className="mt-1 text-lg font-semibold text-white">Dostupne usluge</h2></div><span className="text-xs text-slate-500">{data.services.length} ponuda</span></div>{!data.ticketsEnabled && <p className="mb-3 rounded-xl border border-amber-300/10 bg-amber-300/[0.05] p-3 text-xs text-amber-100/70">Ticket sistem je trenutno isključen. Usluge su vidljive, ali novi razgovori se ne mogu otvoriti.</p>}{data.services.length ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">{data.services.map((item) => <button key={item.id} type="button" onClick={() => setService(item)} className="group flex min-h-48 flex-col rounded-2xl border border-white/[0.07] bg-gradient-to-br from-[#171b29] to-[#12141d] p-3.5 text-left transition duration-200 hover:-translate-y-1 hover:border-indigo-300/30 hover:shadow-xl hover:shadow-indigo-950/20 sm:p-4"><div className="flex items-start justify-between"><span className="grid h-11 w-11 place-items-center rounded-xl bg-indigo-500/10 text-xl ring-1 ring-indigo-300/10">{item.emoji || "✨"}</span><ArrowUpRight size={17} className="text-slate-600 transition group-hover:text-indigo-300" /></div><h3 className="mt-4 line-clamp-2 text-sm font-semibold text-white sm:text-base">{item.label}</h3><p className="mt-1 line-clamp-3 flex-1 text-[11px] leading-5 text-slate-400 sm:text-xs">{item.description || "Razgovaraj s našim timom o ovoj usluzi."}</p><div className="mt-3 flex items-center gap-1.5 border-t border-white/[0.06] pt-3 text-[11px] font-semibold text-indigo-300">Pogledaj detalje <ChevronRight size={14} /></div></button>)}</div> : <Empty>Trenutno nema objavljenih usluga. Javi se timu za pomoć.</Empty>}</section> : <section className="mt-6"><div className="mb-3 flex items-end justify-between"><div><p className="text-xs font-medium uppercase tracking-widest text-slate-500">Podrška</p><h2 className="mt-1 text-lg font-semibold text-white">{staff ? "Ticket inbox" : "Moji ticketi"}</h2></div><span className="text-xs text-slate-500">{visibleTickets.length} ukupno</span></div>{staff && <input value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Pretraži po usluzi ili Discord ID-u" className="mb-3 h-11 w-full rounded-xl border border-white/[0.07] bg-[#141722] px-3 text-sm outline-none placeholder:text-slate-600 focus:border-indigo-400/40" />}{visibleTickets.length ? <div className="grid gap-2">{visibleTickets.map((ticket) => <button key={ticket.id} type="button" onClick={() => setActiveTicket(ticket)} className="flex items-center gap-3 rounded-2xl border border-white/[0.07] bg-[#141722] p-3.5 text-left transition hover:border-indigo-300/20"><span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${ticket.status === "OPEN" ? "bg-emerald-400/10 text-emerald-300" : "bg-white/[0.04] text-slate-500"}`}><Ticket size={17} /></span><span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-slate-100">{ticket.subject || "Support ticket"}</span><span className="mt-1 block truncate text-[11px] text-slate-500">{staff ? `Discord user ${ticket.openerDiscordId}` : `Otvoren ${dateLabel(ticket.createdAt)}`}</span></span><span className={`rounded-full px-2 py-1 text-[9px] font-semibold ${ticket.status === "OPEN" ? "bg-emerald-400/10 text-emerald-300" : "bg-white/[0.05] text-slate-500"}`}>{ticket.status === "OPEN" ? "OTVOREN" : "ZATVOREN"}</span><ChevronRight size={16} className="text-slate-600" /></button>)}</div> : <Empty>Nema ticket razgovora za prikaz.</Empty>}</section>}
      </>}
    </main>
    {menuOpen && <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) setMenuOpen(false); }}><aside role="dialog" aria-modal="true" aria-label="Navigacija aplikacije" className="flex h-full w-[min(84vw,340px)] flex-col border-r border-white/[0.08] bg-[#11141e] p-4 pb-[max(16px,env(safe-area-inset-bottom))] shadow-2xl shadow-black/50"><div className="flex items-center gap-3 border-b border-white/[0.07] pb-5"><span className="grid h-11 w-11 place-items-center rounded-xl bg-indigo-500/15 text-indigo-300"><LifeBuoy size={21} /></span><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-white">DevCore Studio</p><p className="mt-0.5 truncate text-xs text-slate-500">{data.guild.name}</p></div><button type="button" onClick={() => setMenuOpen(false)} className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 hover:bg-white/[0.05] hover:text-white" aria-label="Zatvori navigaciju"><X size={18} /></button></div><div className="mt-5 rounded-xl border border-white/[0.06] bg-white/[0.025] p-3"><p className="text-[10px] font-medium uppercase tracking-widest text-slate-500">Prijavljen kao</p><p className="mt-1 truncate text-sm font-semibold text-white">{data.user.username}</p><span className={`mt-2 inline-flex rounded-full px-2 py-1 text-[10px] font-semibold ${role === "OWNER" ? "bg-amber-400/10 text-amber-300" : role === "ASSISTANT" ? "bg-violet-400/10 text-violet-300" : "bg-indigo-400/10 text-indigo-300"}`}>{roleLabels[role]}</span></div><nav className="mt-5 grid gap-2"><button type="button" onClick={() => { setTab("services"); setActiveTicket(null); setMenuOpen(false); }} className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition ${tab === "services" && !activeTicket ? "bg-indigo-500/15 text-indigo-200 ring-1 ring-indigo-300/10" : "text-slate-300 hover:bg-white/[0.04]"}`}><PackageOpen size={18} />Usluge<span className="ml-auto text-xs text-slate-500">{data.services.length}</span></button><button type="button" onClick={() => { setTab("tickets"); setActiveTicket(null); setMenuOpen(false); }} className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition ${tab === "tickets" || activeTicket ? "bg-indigo-500/15 text-indigo-200 ring-1 ring-indigo-300/10" : "text-slate-300 hover:bg-white/[0.04]"}`}><Ticket size={18} />{staff ? "Ticket inbox" : "Moji ticketi"}{openCount > 0 && <span className="ml-auto rounded-full bg-emerald-400/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">{openCount} otvorenih</span>}</button><button type="button" onClick={() => { setSupportOpen(true); setSupportMessage(""); setMenuOpen(false); }} className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-slate-300 transition hover:bg-white/[0.04]"><MessageCircle size={18} />{text.contactNav}</button>{role === "OWNER" && <button type="button" onClick={openPortalUsers} className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-slate-300 transition hover:bg-white/[0.04]"><Users size={18} />{text.usersNav}</button>}{role === "OWNER" && <a href="/dashboard" className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-slate-300 transition hover:bg-white/[0.04]"><Shield size={18} />Administracija<ArrowUpRight size={15} className="ml-auto text-slate-600" /></a>}</nav><div className="mt-auto border-t border-white/[0.07] pt-4"><button type="button" onClick={logout} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-slate-400 transition hover:bg-rose-400/[0.06] hover:text-rose-300"><LogOut size={17} />Odjavi se</button></div></aside></div>}
      {selectedPortalUser && role === "OWNER" && <div className="fixed inset-0 z-[65] grid place-items-center bg-black/70 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedPortalUser(null); }}><section role="dialog" aria-modal="true" aria-labelledby="user-detail-title" className="w-full max-w-md rounded-2xl border border-white/[0.09] bg-[#171a26] p-5 shadow-2xl"><div className="mb-5 flex items-start gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl bg-indigo-400/10 text-indigo-300"><UserRound size={20} /></span><div className="min-w-0 flex-1"><h2 id="user-detail-title" className="font-semibold text-white">{text.userDetails}</h2><p className="mt-1 truncate text-xs text-slate-500">{selectedPortalUser.username}</p></div><button type="button" onClick={() => setSelectedPortalUser(null)} className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-white/[0.05]" aria-label="Close"><X size={16} /></button></div><div className="grid gap-3"><div className="rounded-xl border border-white/[0.06] bg-[#0d0f17] p-3"><p className="text-[10px] uppercase tracking-wider text-slate-500">Email</p><p className="mt-1 break-all text-sm font-medium text-white">{selectedPortalUser.email}</p></div><div className="rounded-xl border border-white/[0.06] bg-[#0d0f17] p-3"><p className="flex items-center gap-2 text-[10px] uppercase tracking-wider text-slate-500"><CalendarDays size={13} />{text.userCreated}</p><p className="mt-1 text-sm text-slate-200">{dateLabel(selectedPortalUser.createdAt)}</p></div><p className="rounded-xl border border-amber-300/10 bg-amber-300/[0.04] p-3 text-xs leading-5 text-amber-100/70">{text.passwordNotVisible}</p></div></section></div>}{service && <div className="fixed inset-0 z-50 grid place-items-end bg-black/70 p-0 backdrop-blur-sm sm:place-items-center sm:p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setService(null); }}><div className="max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-t-3xl border border-white/10 bg-[#171a26] p-5 pb-[max(20px,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl"><div className="mb-5 flex items-start gap-3"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-indigo-400/10 text-2xl">{service.emoji || "✨"}</span><div className="min-w-0 flex-1"><p className="text-xs font-medium uppercase tracking-widest text-indigo-300">Detalji usluge</p><h2 className="mt-1 text-lg font-semibold text-white">{service.label}</h2></div><button type="button" onClick={() => setService(null)} className="grid h-9 w-9 place-items-center rounded-xl bg-white/[0.04] text-slate-400"><X size={16} /></button></div><p className="mb-4 text-sm leading-6 text-slate-400">{service.description}</p>{service.services?.length > 0 && <div className="mb-4 flex flex-wrap gap-1.5">{service.services.map((line) => <span key={line} className="rounded-full bg-white/[0.045] px-2.5 py-1 text-[10px] text-slate-400">{line}</span>)}</div>}<label className="grid gap-2 text-xs text-slate-400"><span>Šta želiš pitati tim? <span className="text-slate-600">(opcionalno)</span></span><textarea value={details} onChange={(event) => setDetails(event.target.value)} maxLength={2000} rows={4} placeholder="Napiši par detalja o svom pitanju ili projektu…" className="resize-none rounded-xl border border-white/[0.08] bg-[#0d0f17] p-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-indigo-400/40" /></label>{!data.ticketsEnabled && <div className="mt-3 rounded-xl bg-amber-300/[0.06] p-3 text-xs text-amber-100/70">Ticket sistem je trenutno isključen.</div>}{data.tickets.some((ticket) => ticket.status === "OPEN" && ticket.openerDiscordId === data.user.id) && <div className="mt-3 flex gap-2 rounded-xl bg-amber-300/[0.06] p-3 text-xs leading-5 text-amber-100/70"><CircleHelp size={15} className="mt-0.5 shrink-0" /><span>Već imaš otvoren ticket. Otvori ga iz taba Ticketi da nastaviš razgovor.</span></div>}<Button onClick={startTicket} disabled={sending || !data.ticketsEnabled || data.tickets.some((ticket) => ticket.status === "OPEN" && ticket.openerDiscordId === data.user.id)} className="mt-4 w-full">{sending ? <LoaderCircle size={16} className="animate-spin" /> : <Plus size={16} />} Otvori ticket</Button><p className="mt-3 flex items-center justify-center gap-1.5 text-[10px] text-slate-600"><LockKeyhole size={11} /> Razgovor je privatan i sinhroniziran s Discordom.</p></div></div>}
    {supportOpen && <div className="fixed inset-0 z-[70] grid place-items-center bg-black/70 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) setSupportOpen(false); }}>
      <form onSubmit={startSupportConversation} role="dialog" aria-modal="true" aria-labelledby="support-title" className="w-full max-w-md rounded-2xl border border-white/[0.09] bg-[#171a26] p-5 shadow-2xl">
        <div className="mb-4 flex items-start gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-indigo-400/10 text-indigo-300"><MessageCircle size={18} /></span><div className="min-w-0 flex-1"><h2 id="support-title" className="font-semibold text-white">{text.contactTitle}</h2><p className="mt-1 text-xs leading-5 text-slate-400">{text.contactIntro}</p><p className="mt-1 text-[11px] text-indigo-300/80">{text.contactNotice}</p></div><button type="button" onClick={() => setSupportOpen(false)} aria-label={text.contactCancel} className="rounded-lg px-2 py-1 text-slate-400 hover:bg-white/[0.05]">×</button></div>
        <label className="grid gap-1.5 text-xs text-slate-400">{text.contactMessage}<textarea required value={supportMessage} onChange={(event) => setSupportMessage(event.target.value)} maxLength={4000} rows={5} placeholder={text.contactPlaceholder} className="resize-y rounded-lg border border-white/[0.07] bg-[#0d0f17] p-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-indigo-400/40" /></label>
        <div className="mt-4 flex justify-end gap-2"><button type="button" onClick={() => setSupportOpen(false)} className="rounded-lg px-3 py-2 text-xs font-medium text-slate-400 hover:bg-white/[0.05]">{text.contactCancel}</button><button type="submit" disabled={sending || !supportMessage.trim()} className="rounded-lg bg-indigo-500 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-400 disabled:opacity-50">{sending ? <LoaderCircle size={14} className="inline animate-spin" /> : text.contactSend}</button></div>
      </form>
    </div>}    {showInstallHelp && <div className="fixed inset-0 z-[60] grid place-items-end bg-black/70 p-0 backdrop-blur-sm sm:place-items-center sm:p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowInstallHelp(false); }}><section role="dialog" aria-modal="true" aria-labelledby="install-title" className="w-full max-w-md rounded-t-3xl border border-white/10 bg-[#171a26] p-5 pb-[max(20px,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl"><div className="flex items-start gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl bg-indigo-400/10 text-indigo-300"><Download size={20} /></span><div className="flex-1"><h2 id="install-title" className="font-semibold text-white">Instaliraj DevCore</h2><p className="mt-1 text-xs leading-5 text-slate-400">Aplikacija se dodaje na početni ekran i otvara se bez adresne trake.</p></div><button type="button" onClick={() => setShowInstallHelp(false)} className="grid h-9 w-9 place-items-center rounded-xl bg-white/[0.04] text-slate-400" aria-label="Zatvori"><X size={16} /></button></div><div className="mt-5 grid gap-3"><div className="rounded-xl border border-white/[0.06] bg-white/[0.025] p-3"><p className="text-xs font-semibold text-slate-200">iPhone / iPad</p><p className="mt-1 text-xs leading-5 text-slate-400">Otvori ovu stranicu u Safariju, dodirni <strong className="text-slate-200">Dijeli</strong>, zatim <strong className="text-slate-200">Add to Home Screen / Dodaj na početni ekran</strong>.</p></div><div className="rounded-xl border border-white/[0.06] bg-white/[0.025] p-3"><p className="text-xs font-semibold text-slate-200">Android</p><p className="mt-1 text-xs leading-5 text-slate-400">U Chromeu dodirni meni <strong className="text-slate-200">⋮</strong>, zatim <strong className="text-slate-200">Install app / Instaliraj aplikaciju</strong> ili <strong className="text-slate-200">Add to Home screen</strong>.</p></div></div><Button onClick={() => setShowInstallHelp(false)} className="mt-4 w-full">U redu</Button></section></div>}
  </div>;
}
