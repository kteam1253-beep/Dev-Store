import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import {
  Check, ChevronDown, CircleHelp, Clock3, ExternalLink, FileText, Hash,
  LifeBuoy, LoaderCircle, MessageSquare, Plus, RefreshCw, Save, Search,
  Send, Settings2, ShieldCheck, Ticket, Trash2, Users, X
} from "lucide-react";
import { api } from "../lib/api.js";
import { useAppStore } from "../store/appStore.js";
import { translateToEnglish } from "../portal/serviceTranslations.js";
import { Button, Card, Empty, Input, Select, Textarea, Toggle } from "../components/ui.jsx";

const defaultPanelMessage = "Dobrodošli u službeni sustav podrške.\n\nOdaberite kategoriju koja najbolje odgovara vašem zahtjevu.";
const defaultServices = {
  "discord-bot-development": ["Custom Discord botovi", "Moderacijski sustavi", "Ticket sustavi", "Economy i Level sustavi", "Verification sustavi", "AI botovi", "API integracije"],
  "web-stranica": ["Poslovne web stranice", "Landing stranice", "Portfolio stranice", "E-commerce trgovine", "Web aplikacije", "SEO optimizacija"],
  "mobilna-aplikacija": ["Android aplikacije", "iOS aplikacije", "Flutter razvoj", "UI/UX dizajn", "API integracije"],
  "ai-automatizacija": ["AI Chatbotovi", "OpenAI integracije", "Automatizacija poslovanja", "AI asistenti", "Customer Support AI"],
  "custom-software": ["Desktop aplikacije", "CRM sustavi", "ERP sustavi", "Poslovni alati", "Automatizacije", "Baze podataka"],
  "zatrazi-ponudu": ["Procjena projekta", "Informacije o cijenama", "Dogovor suradnje", "Konzultacije"],
  podrska: ["Tehnička podrška", "Prijava bugova", "Opća pitanja", "Pomoć korisnicima"]
};
const makeCategory = (id, emoji, label, description, services) => ({ id, emoji, label, description, services, categoryId: "" });
const defaultSettings = {
  ticketsEnabled: false,
  ticketCategoryId: "",
  ticketPanelChannelId: "",
  ticketPanelMessageType: "EMBED",
  ticketPanelTitle: "DEVCORE STUDIO SUPPORT",
  ticketPanelMessage: defaultPanelMessage,
  ticketPanelColor: "#5865F2",
  ticketPanelFooter: "DEVCORE STUDIO - Support System",
  ticketStaffRoleIds: [],
  ticketLogChannelId: "",
  ticketCategories: [
    makeCategory("discord-bot-development", "🤖", "Discord Bot Development", "Custom botovi, moderacija, ticketi, AI i API integracije.", defaultServices["discord-bot-development"]),
    makeCategory("web-stranica", "🌐", "Web Stranica", "Web stranice, landing stranice, e-commerce i SEO.", defaultServices["web-stranica"]),
    makeCategory("mobilna-aplikacija", "📱", "Mobilna Aplikacija", "Android, iOS, Flutter, UI/UX i API integracije.", defaultServices["mobilna-aplikacija"]),
    makeCategory("ai-automatizacija", "✨", "AI Automatizacija", "AI chatbotovi, OpenAI integracije i automatizacija.", defaultServices["ai-automatizacija"]),
    makeCategory("custom-software", "💻", "Custom Software", "Desktop aplikacije, CRM, ERP, alati i baze podataka.", defaultServices["custom-software"]),
    makeCategory("zatrazi-ponudu", "💰", "Zatraži Ponudu", "Procjena projekta, cijene, suradnja i konzultacije.", defaultServices["zatrazi-ponudu"]),
    makeCategory("podrska", "🛠️", "Podrška", "Tehnička podrška, bugovi, pitanja i pomoć.", defaultServices.podrska)
  ]
};
const emptyCategory = { id: "", emoji: "🎫", label: "", description: "", services: [], categoryId: "" };
const makeId = (label) => label.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || `ticket-${Date.now()}`;
const textFromServices = (services = []) => services.join("\n");
const servicesFromText = (value) => value.split("\n").map((item) => item.trim()).filter(Boolean);
const prettyDate = (value) => value ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value)) : "—";

function Metric({ icon: Icon, label, value, detail, tone = "blue" }) {
  const tones = { blue: "bg-blue-500/10 text-blue-300 ring-blue-400/15", green: "bg-emerald-500/10 text-emerald-300 ring-emerald-400/15", violet: "bg-violet-500/10 text-violet-300 ring-violet-400/15" };
  return <div className="rounded-2xl border border-white/[0.07] bg-white/[0.025] p-4">
    <div className="flex items-center justify-between gap-3"><span className="text-sm text-slate-400">{label}</span><span className={`grid h-9 w-9 place-items-center rounded-xl ring-1 ${tones[tone]}`}><Icon size={17} /></span></div>
    <p className="mt-3 text-2xl font-semibold tracking-tight text-white">{value}</p>
    {detail && <p className="mt-1 text-xs text-slate-500">{detail}</p>}
  </div>;
}

function SectionHeading({ icon: Icon, title, description, action }) {
  return <div className="flex flex-wrap items-start justify-between gap-3">
    <div className="flex gap-3"><span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-discord-blurple/10 text-indigo-300"><Icon size={17} /></span><div><h3 className="font-semibold text-white">{title}</h3>{description && <p className="mt-1 text-sm text-slate-400">{description}</p>}</div></div>
    {action}
  </div>;
}

export default function TicketsPage() {
  const selectedGuildId = useAppStore((state) => state.selectedGuildId);
  const [tickets, setTickets] = useState([]);
  const [channels, setChannels] = useState([]);
  const [roles, setRoles] = useState([]);
  const [guildName, setGuildName] = useState("");
  const [settings, setSettings] = useState(defaultSettings);
  const [savedSignature, setSavedSignature] = useState(JSON.stringify(defaultSettings));
  const [categoryDraft, setCategoryDraft] = useState(null);
  const [editingIndex, setEditingIndex] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [ticketStatus, setTicketStatus] = useState("ALL");

  const textChannels = useMemo(() => channels.filter((channel) => channel.type === 0), [channels]);
  const discordCategories = useMemo(() => channels.filter((channel) => channel.type === 4), [channels]);
  const ticketCategories = Array.isArray(settings.ticketCategories) ? settings.ticketCategories : [];
  const staffRoleIds = Array.isArray(settings.ticketStaffRoleIds) ? settings.ticketStaffRoleIds : [];
  const isDirty = JSON.stringify(settings) !== savedSignature;
  const openCount = tickets.filter((ticket) => ticket.status === "OPEN").length;
  const filteredTickets = useMemo(() => tickets.filter((ticket) => {
    const matchesStatus = ticketStatus === "ALL" || ticket.status === ticketStatus;
    const query = search.trim().toLowerCase();
    const matchesSearch = !query || [ticket.subject, ticket.openerDiscordId, ticket.openerUser?.email, ticket.channelId].some((value) => String(value || "").toLowerCase().includes(query));
    return matchesStatus && matchesSearch;
  }), [tickets, ticketStatus, search]);

  const loadData = async (quiet = false) => {
    if (!selectedGuildId) { setLoading(false); return; }
    if (quiet) setRefreshing(true); else setLoading(true);
    try {
      const [ticketRes, guildRes, channelRes, roleRes] = await Promise.all([
        api.get(`/api/tickets/${selectedGuildId}`),
        api.get(`/api/guilds/${selectedGuildId}`),
        api.get(`/api/guilds/${selectedGuildId}/channels`),
        api.get(`/api/guilds/${selectedGuildId}/roles`)
      ]);
      setTickets(ticketRes.data);
      setChannels(channelRes.data);
      setRoles(roleRes.data.filter((role) => role.name !== "@everyone"));
      setGuildName(guildRes.data.name || "Discord server");
      const nextSettings = { ...defaultSettings, ...(guildRes.data.settings || {}) };
      setSettings(nextSettings);
      setSavedSignature(JSON.stringify(nextSettings));
    } catch (error) {
      toast.error(error.response?.data?.message || "Ticket postavke se ne mogu učitati.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    let active = true;
    const fetchData = async () => {
      if (!selectedGuildId) { setLoading(false); return; }
      setLoading(true);
      try {
        const [ticketRes, guildRes, channelRes, roleRes] = await Promise.all([
          api.get(`/api/tickets/${selectedGuildId}`),
          api.get(`/api/guilds/${selectedGuildId}`),
          api.get(`/api/guilds/${selectedGuildId}/channels`),
          api.get(`/api/guilds/${selectedGuildId}/roles`)
        ]);
        if (!active) return;
        setTickets(ticketRes.data);
        setChannels(channelRes.data);
        setRoles(roleRes.data.filter((role) => role.name !== "@everyone"));
        setGuildName(guildRes.data.name || "Discord server");
        const nextSettings = { ...defaultSettings, ...(guildRes.data.settings || {}) };
        setSettings(nextSettings);
        setSavedSignature(JSON.stringify(nextSettings));
      } catch (error) {
        if (active) toast.error(error.response?.data?.message || "Ticket postavke se ne mogu učitati.");
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchData();
    return () => { active = false; };
  }, [selectedGuildId]);

  const update = (key, value) => setSettings((current) => ({ ...current, [key]: value }));
  const saveSettings = async () => {
    if (!selectedGuildId) return false;
    setSaving(true);
    try {
      const response = await api.patch(`/api/guilds/${selectedGuildId}/settings`, settings);
      const next = { ...settings, ...response.data };
      setSettings(next);
      setSavedSignature(JSON.stringify(next));
      toast.success("Ticket postavke su spremljene.");
      return true;
    } catch (error) {
      toast.error(error.response?.data?.message || "Spremanje postavki nije uspjelo.");
      return false;
    } finally {
      setSaving(false);
    }
  };
  const sendPanel = async () => {
    if (!settings.ticketsEnabled) return toast.error("Prvo uključi ticket sistem.");
    if (!settings.ticketPanelChannelId) return toast.error("Odaberi kanal za ticket panel.");
    if (!ticketCategories.length) return toast.error("Dodaj barem jednu kategoriju ticketa.");
    setSending(true);
    try {
      if (isDirty && !(await saveSettings())) return;
      const response = await api.post(`/api/tickets/${selectedGuildId}/panel`);
      toast.success("Panel je poslan u Discord kanal.");
      if (response.data.url) window.open(response.data.url, "_blank", "noopener,noreferrer");
    } catch (error) {
      toast.error(error.response?.data?.message || "Slanje ticketa panela nije uspjelo.");
    } finally {
      setSending(false);
    }
  };

  const openCategoryModal = (category = emptyCategory, index = null) => {
    setEditingIndex(index);
    setCategoryDraft({ ...emptyCategory, ...category, servicesText: textFromServices(category.services || []), servicesEnText: textFromServices(category.servicesEn || []) });
  };
  const saveCategory = () => {
    const label = categoryDraft.label.trim();
    if (!label) return toast.error("Unesi naziv kategorije.");
    const services = servicesFromText(categoryDraft.servicesText || "");
    if (services.length > 12) return toast.error("Možeš dodati najviše 12 usluga po kategoriji.");
    const servicesEn = servicesFromText(categoryDraft.servicesEnText || "");
    if (servicesEn.length > 12) return toast.error("Možeš dodati najviše 12 engleskih usluga po kategoriji.");
    const nextCategory = { id: categoryDraft.id || makeId(label), emoji: categoryDraft.emoji.trim(), label, description: categoryDraft.description.trim(), services, labelEn: (categoryDraft.labelEn || "").trim(), descriptionEn: (categoryDraft.descriptionEn || "").trim(), servicesEn, categoryId: categoryDraft.categoryId || "" };
    update("ticketCategories", editingIndex === null ? [...ticketCategories, nextCategory] : ticketCategories.map((category, index) => index === editingIndex ? nextCategory : category));
    setCategoryDraft(null);
    setEditingIndex(null);
  };
  const removeCategory = (index) => update("ticketCategories", ticketCategories.filter((_, itemIndex) => itemIndex !== index));
  const toggleStaffRole = (roleId, checked) => update("ticketStaffRoleIds", checked ? [...staffRoleIds, roleId] : staffRoleIds.filter((id) => id !== roleId));

  if (!selectedGuildId) return <Empty>Odaberi Discord server da podesiš tickete.</Empty>;
  if (loading) return <div className="grid gap-5 animate-pulse"><div className="h-36 rounded-3xl bg-white/[0.04]" /><div className="grid gap-4 lg:grid-cols-3"><div className="h-56 rounded-2xl bg-white/[0.04]" /><div className="h-56 rounded-2xl bg-white/[0.04]" /><div className="h-56 rounded-2xl bg-white/[0.04]" /></div></div>;

  return <div className="mx-auto grid max-w-[1500px] gap-6 pb-10">
    <section className="relative overflow-hidden rounded-3xl border border-white/[0.08] bg-gradient-to-br from-[#20233a] via-[#171a29] to-[#11131c] p-5 sm:p-7">
      <div className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full bg-indigo-500/15 blur-3xl" />
      <div className="relative flex flex-wrap items-start justify-between gap-5">
        <div className="max-w-2xl">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-indigo-300/15 bg-indigo-400/10 px-3 py-1 text-xs font-medium text-indigo-200"><LifeBuoy size={14} /> TICKET CENTER <span className="text-indigo-300/60">/</span> {guildName}</div>
          <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">Support, organized.</h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-slate-400">Podesi ticket panel, usmjeri zahtjeve timu i prati razgovore na jednom mjestu.</p>
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium ${settings.ticketsEnabled ? "bg-emerald-400/10 text-emerald-300" : "bg-slate-400/10 text-slate-400"}`}><span className={`h-1.5 w-1.5 rounded-full ${settings.ticketsEnabled ? "bg-emerald-300" : "bg-slate-500"}`} />{settings.ticketsEnabled ? "Sistem uključen" : "Sistem isključen"}</span>
            {isDirty && <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/10 px-3 py-1.5 text-xs font-medium text-amber-200"><Clock3 size={13} /> Nespremljene promjene</span>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => loadData(true)} disabled={refreshing} className="border border-white/10 bg-white/[0.04] hover:bg-white/[0.08]">{refreshing ? <LoaderCircle size={16} className="animate-spin" /> : <RefreshCw size={16} />} Osvježi</Button>
          <Button variant="secondary" onClick={saveSettings} disabled={saving || !isDirty} className="border border-white/10 bg-white/[0.04] hover:bg-white/[0.08]">{saving ? <LoaderCircle size={16} className="animate-spin" /> : <Save size={16} />} Spremi</Button>
          <Button onClick={sendPanel} disabled={sending || !settings.ticketsEnabled || !settings.ticketPanelChannelId || !ticketCategories.length} className="shadow-lg shadow-indigo-950/40">{sending ? <LoaderCircle size={16} className="animate-spin" /> : <Send size={16} />} Pošalji panel</Button>
        </div>
      </div>
      <div className="relative mt-6 grid gap-3 sm:grid-cols-3">
        <Metric icon={Ticket} label="Otvoreni ticketi" value={openCount} detail="Čekaju odgovor ili rješenje" tone="green" />
        <Metric icon={MessageSquare} label="Ukupno zahtjeva" value={tickets.length} detail="Evidentirani u ovom serveru" tone="blue" />
        <Metric icon={Users} label="Staff role" value={staffRoleIds.length} detail="Role s pristupom ticketima" tone="violet" />
      </div>
    </section>

    <div className="grid items-start gap-5 2xl:grid-cols-[minmax(0,1.35fr)_minmax(360px,.75fr)]">
      <div className="grid gap-5">
        <Card className="grid gap-5 rounded-2xl border-white/[0.07] bg-[#171924]/90 p-5 sm:p-6">
          <SectionHeading icon={Settings2} title="Postavke panela" description="Odredi gdje se panel prikazuje i kako će izgledati." />
          <Toggle label="Uključi ticket sistem" checked={settings.ticketsEnabled} onChange={(value) => update("ticketsEnabled", value)} />
          {!settings.ticketsEnabled && <div className="rounded-xl border border-amber-300/10 bg-amber-300/[0.05] px-4 py-3 text-sm text-amber-100/80">Uključi sistem prije slanja panela ili otvaranja ticketa.</div>}
          <div className="grid gap-4 md:grid-cols-2">
            <Select label="Kanal panela" value={settings.ticketPanelChannelId || ""} onChange={(event) => update("ticketPanelChannelId", event.target.value)}><option value="">Odaberi tekstualni kanal</option>{textChannels.map((channel) => <option key={channel.id} value={channel.id}># {channel.name}</option>)}</Select>
            <Select label="Zadana kategorija kanala" value={settings.ticketCategoryId || ""} onChange={(event) => update("ticketCategoryId", event.target.value)}><option value="">Bez zadane kategorije</option>{discordCategories.map((channel) => <option key={channel.id} value={channel.id}>{channel.name}</option>)}</Select>
            <Select label="Kanal za transkripte" value={settings.ticketLogChannelId || ""} onChange={(event) => update("ticketLogChannelId", event.target.value)}><option value="">Koristi glavni log / bez loga</option>{textChannels.map((channel) => <option key={channel.id} value={channel.id}># {channel.name}</option>)}</Select>
            <Select label="Stil poruke" value={settings.ticketPanelMessageType || "EMBED"} onChange={(event) => update("ticketPanelMessageType", event.target.value)}><option value="EMBED">Embed poruka</option><option value="PLAIN">Obična poruka</option></Select>
          </div>
          <Input label="Naslov panela" maxLength={120} value={settings.ticketPanelTitle || ""} onChange={(event) => update("ticketPanelTitle", event.target.value)} />
          <Textarea label="Poruka korisnicima" maxLength={2000} value={settings.ticketPanelMessage || ""} onChange={(event) => update("ticketPanelMessage", event.target.value)} />
          <div className="grid gap-4 sm:grid-cols-[160px_minmax(0,1fr)]">
            {settings.ticketPanelMessageType === "EMBED" && <Input label="Boja embeda" type="color" className="h-11 cursor-pointer p-1" value={settings.ticketPanelColor || "#5865F2"} onChange={(event) => update("ticketPanelColor", event.target.value)} />}
            <Input label="Tekst u podnožju" maxLength={120} value={settings.ticketPanelFooter || ""} onChange={(event) => update("ticketPanelFooter", event.target.value)} />
          </div>
        </Card>

        <Card className="grid gap-5 rounded-2xl border-white/[0.07] bg-[#171924]/90 p-5 sm:p-6">
          <SectionHeading icon={Ticket} title="Kategorije zahtjeva" description="Do 25 opcija u Discord izborniku. Svaka može slati tickete u drugu Discord kategoriju." action={<Button variant="secondary" onClick={() => openCategoryModal()} disabled={ticketCategories.length >= 25} className="border border-white/10 bg-white/[0.04]"><Plus size={16} /> Dodaj</Button>} />
          <div className="grid gap-2.5">
            {ticketCategories.map((category, index) => <div key={`${category.id}-${index}`} className="group flex flex-wrap items-center gap-3 rounded-xl border border-white/[0.06] bg-[#11131c]/80 p-3 transition hover:border-white/[0.12]">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/[0.04] text-xl">{category.emoji || "🎫"}</span>
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-slate-100">{category.label}</p><p className="mt-0.5 truncate text-xs text-slate-500">{category.description || "Bez opisa"}</p></div>
              <span className="max-w-40 truncate rounded-lg bg-white/[0.04] px-2.5 py-1.5 text-xs text-slate-400">{discordCategories.find((channel) => channel.id === category.categoryId)?.name || "Zadana kategorija"}</span>
              <div className="flex gap-1"><Button variant="ghost" className="h-9 w-9 px-0" onClick={() => openCategoryModal(category, index)} aria-label={`Uredi ${category.label}`}><Settings2 size={16} /></Button><Button variant="ghost" className="h-9 w-9 px-0 text-rose-300 hover:bg-rose-400/10" onClick={() => removeCategory(index)} aria-label={`Ukloni ${category.label}`}><Trash2 size={16} /></Button></div>
            </div>)}
            {!ticketCategories.length && <Empty>Nema kategorija. Dodaj barem jednu da bi panel mogao biti poslan.</Empty>}
          </div>
          <p className="text-xs text-slate-500">{ticketCategories.length}/25 kategorija <span className="px-1 text-slate-700">·</span> Discord ograničava opis opcije na 100 znakova.</p>
        </Card>

        <Card className="grid gap-5 rounded-2xl border-white/[0.07] bg-[#171924]/90 p-5 sm:p-6">
          <SectionHeading icon={ShieldCheck} title="Pristup osoblja" description="Odabrane role dobivaju pristup svakom novom ticket kanalu." />
          {roles.length ? <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{roles.map((role) => <label key={role.id} className={`flex min-w-0 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-sm transition ${staffRoleIds.includes(role.id) ? "border-indigo-400/30 bg-indigo-400/[0.07] text-white" : "border-white/[0.06] bg-[#11131c]/80 text-slate-300 hover:border-white/[0.12]"}`}><input type="checkbox" className="h-4 w-4 accent-indigo-400" checked={staffRoleIds.includes(role.id)} onChange={(event) => toggleStaffRole(role.id, event.target.checked)} /><span className="truncate">{role.name}</span>{staffRoleIds.includes(role.id) && <Check size={15} className="ml-auto shrink-0 text-indigo-300" />}</label>)}</div> : <Empty>Nema dostupnih rola za ovaj server.</Empty>}
          <div className="flex gap-2 rounded-xl border border-sky-300/10 bg-sky-300/[0.04] p-3 text-xs leading-5 text-sky-100/70"><CircleHelp size={15} className="mt-0.5 shrink-0 text-sky-300" /><span>Članovi s dozvolom <strong className="font-medium text-sky-100">Manage Channels</strong> također imaju pristup. Provjeri da botova rola ima dozvole za kreiranje i upravljanje kanalima.</span></div>
        </Card>
      </div>

      <div className="grid gap-5 2xl:sticky 2xl:top-5">
        <Card className="overflow-hidden rounded-2xl border-white/[0.07] bg-[#171924]/90 p-0">
          <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-4"><div><p className="text-sm font-semibold text-white">Pregled panela</p><p className="mt-0.5 text-xs text-slate-500">Približan prikaz Discord poruke</p></div><span className="rounded-full bg-emerald-400/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-emerald-300">Live preview</span></div>
          <div className="p-4 sm:p-5"><div className="flex gap-3"><div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-indigo-400 to-violet-600 text-white"><LifeBuoy size={18} /></div><div className="min-w-0 flex-1"><div className="mb-2 flex flex-wrap items-center gap-2"><span className="text-sm font-semibold text-white">DevCore Studio</span><span className="rounded bg-indigo-500 px-1.5 py-0.5 text-[9px] font-bold text-white">BOT</span><span className="text-[11px] text-slate-500">upravo</span></div><article className={`max-w-xl rounded-r-xl bg-[#10121a] p-4 ${settings.ticketPanelMessageType === "EMBED" ? "border-l-[3px]" : ""}`} style={{ borderColor: settings.ticketPanelColor || "#5865F2" }}><h3 className="font-semibold text-white">{settings.ticketPanelTitle || "Naslov panela"}</h3><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-300">{settings.ticketPanelMessage || "Poruka korisnicima će se prikazati ovdje."}</p>{ticketCategories.length > 0 && <div className="mt-4 grid gap-2">{ticketCategories.map((category) => <div key={category.id} className="flex items-start gap-2 rounded-lg bg-white/[0.035] px-2.5 py-2 text-xs"><span>{category.emoji || "🎫"}</span><div className="min-w-0"><p className="font-semibold text-slate-200">{category.label}</p>{category.description && <p className="mt-0.5 text-slate-500">{category.description}</p>}</div></div>)}</div>}{settings.ticketPanelFooter && <p className="mt-4 border-t border-white/[0.06] pt-3 text-[10px] text-slate-500">{settings.ticketPanelFooter}</p>}</article><button type="button" className="mt-2 flex h-10 w-full max-w-xl items-center justify-between rounded-lg border border-white/[0.08] bg-[#10121a] px-3 text-xs text-slate-400"><span>Odaberite kategoriju ticketa</span><ChevronDown size={15} /></button></div></div></div>
          <div className="border-t border-white/[0.06] bg-white/[0.015] px-5 py-3 text-xs text-slate-500"><span className="inline-flex items-center gap-1.5"><Hash size={13} /> {textChannels.find((channel) => channel.id === settings.ticketPanelChannelId)?.name || "Nije odabran kanal"}</span></div>
        </Card>
        <Card className="grid gap-4 rounded-2xl border-white/[0.07] bg-[#171924]/90 p-5">
          <SectionHeading icon={FileText} title="Prije slanja" description="Brza provjera konfiguracije." />
          <div className="grid gap-2">{[
            [settings.ticketsEnabled, "Ticket sistem je uključen"],
            [Boolean(settings.ticketPanelChannelId), "Kanal panela je odabran"],
            [ticketCategories.length > 0, "Postoji barem jedna kategorija"],
            [Boolean(settings.ticketCategoryId) || ticketCategories.some((category) => category.categoryId), "Odredište ticket kanala je postavljeno"]
          ].map(([done, label]) => <div key={label} className="flex items-center gap-2.5 text-xs"><span className={`grid h-5 w-5 place-items-center rounded-full ${done ? "bg-emerald-400/10 text-emerald-300" : "bg-white/[0.05] text-slate-600"}`}>{done ? <Check size={12} /> : <span className="h-1.5 w-1.5 rounded-full bg-current" />}</span><span className={done ? "text-slate-300" : "text-slate-500"}>{label}</span></div>)}</div>
          <p className="rounded-xl bg-white/[0.025] p-3 text-xs leading-5 text-slate-500">Panel se šalje kao nova Discord poruka svaki put kad klikneš „Pošalji panel“.</p>
        </Card>
      </div>
    </div>

    <Card className="grid gap-4 rounded-2xl border-white/[0.07] bg-[#171924]/90 p-5 sm:p-6">
      <SectionHeading icon={MessageSquare} title="Evidencija ticketa" description="Pregled otvorenih i zatvorenih razgovora." action={<span className="rounded-full bg-white/[0.04] px-2.5 py-1 text-xs text-slate-400">{filteredTickets.length} prikazano</span>} />
      <div className="flex flex-col gap-3 sm:flex-row"><label className="relative min-w-0 flex-1"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Traži po temi ili ID-u korisnika..." className="h-10 w-full rounded-xl border border-white/[0.07] bg-[#11131c] pl-9 pr-3 text-sm text-slate-200 outline-none transition placeholder:text-slate-600 focus:border-indigo-400/50" /></label><Select value={ticketStatus} onChange={(event) => setTicketStatus(event.target.value)} className="sm:w-44"><option value="ALL">Svi statusi</option><option value="OPEN">Otvoreni</option><option value="CLOSED">Zatvoreni</option></Select></div>
      {filteredTickets.length ? <div className="overflow-x-auto rounded-xl border border-white/[0.06]"><table className="w-full min-w-[650px] text-left text-sm"><thead className="bg-white/[0.025] text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-4 py-3 font-medium">Zahtjev</th><th className="px-4 py-3 font-medium">Korisnik</th><th className="px-4 py-3 font-medium">Status</th><th className="px-4 py-3 font-medium">Ažurirano</th><th className="px-4 py-3 text-right font-medium">Kanal</th></tr></thead><tbody className="divide-y divide-white/[0.05]">{filteredTickets.map((ticket) => <tr key={ticket.id} className="transition hover:bg-white/[0.02]"><td className="px-4 py-3.5"><p className="font-medium text-slate-200">{ticket.subject || "Support ticket"}</p><p className="mt-0.5 text-xs text-slate-600">ID {ticket.id}</p></td><td className="px-4 py-3.5 font-mono text-xs text-slate-400">{ticket.openerUser?.email || ticket.openerDiscordId || "—"}</td><td className="px-4 py-3.5"><span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs ${ticket.status === "OPEN" ? "bg-emerald-400/10 text-emerald-300" : "bg-slate-400/10 text-slate-400"}`}><span className={`h-1.5 w-1.5 rounded-full ${ticket.status === "OPEN" ? "bg-emerald-300" : "bg-slate-500"}`} />{ticket.status === "OPEN" ? "Otvoren" : "Zatvoren"}</span></td><td className="px-4 py-3.5 text-xs text-slate-500">{prettyDate(ticket.updatedAt || ticket.createdAt)}</td><td className="px-4 py-3.5 text-right">{ticket.channelId ? <a href={`https://discord.com/channels/${selectedGuildId}/${ticket.channelId}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.07] px-2.5 py-1.5 text-xs text-slate-300 transition hover:border-indigo-400/30 hover:text-white"><ExternalLink size={13} /> Otvori</a> : <span className="text-xs text-slate-600">Nema kanala</span>}</td></tr>)}</tbody></table></div> : <Empty>{tickets.length ? "Nema ticketa za ovaj filter." : "Još nema evidentiranih ticketa."}</Empty>}
    </Card>

    {categoryDraft && <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/75 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget) setCategoryDraft(null); }}><div role="dialog" aria-modal="true" aria-labelledby="ticket-category-title" className="my-auto w-full max-w-xl overflow-hidden rounded-2xl border border-white/10 bg-[#181a26] shadow-2xl shadow-black/50"><div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4"><div><p className="text-xs font-medium uppercase tracking-widest text-indigo-300">Ticket konfiguracija</p><h3 id="ticket-category-title" className="mt-1 font-semibold text-white">{editingIndex === null ? "Nova kategorija" : "Uredi kategoriju"}</h3></div><Button variant="ghost" className="h-9 w-9 px-0" onClick={() => setCategoryDraft(null)} aria-label="Zatvori"><X size={17} /></Button></div><div className="grid gap-4 p-5"><div className="grid gap-3 sm:grid-cols-[100px_minmax(0,1fr)]"><Input label="Emoji" maxLength={32} value={categoryDraft.emoji || ""} onChange={(event) => setCategoryDraft({ ...categoryDraft, emoji: event.target.value })} /><Input label="Naziv kategorije" maxLength={100} value={categoryDraft.label || ""} onChange={(event) => setCategoryDraft({ ...categoryDraft, label: event.target.value, id: editingIndex === null ? makeId(event.target.value) : categoryDraft.id })} /></div><Input label="Kratak opis" maxLength={100} value={categoryDraft.description || ""} onChange={(event) => setCategoryDraft({ ...categoryDraft, description: event.target.value })} /><Textarea label="Usluge (jedna po redu, do 12)" value={categoryDraft.servicesText || ""} onChange={(event) => setCategoryDraft({ ...categoryDraft, servicesText: event.target.value })} />
      <fieldset className="grid gap-4 rounded-xl border border-white/[0.08] p-4">
        <legend className="px-1 text-sm font-semibold text-white">Engleski (mobilni portal)</legend>
        <p className="text-xs leading-5 text-slate-400">Prikazuje se kad klijent odabere engleski. Ako polje ostane prazno, koristi se tekst koji vidiš sivo u polju.</p>
        <Input label="Naziv na engleskom" maxLength={100} placeholder={translateToEnglish(categoryDraft.label)} value={categoryDraft.labelEn || ""} onChange={(event) => setCategoryDraft({ ...categoryDraft, labelEn: event.target.value })} />
        <Input label="Kratak opis na engleskom" maxLength={100} placeholder={translateToEnglish(categoryDraft.description)} value={categoryDraft.descriptionEn || ""} onChange={(event) => setCategoryDraft({ ...categoryDraft, descriptionEn: event.target.value })} />
        <Textarea label="Usluge na engleskom (jedna po redu, do 12)" placeholder={servicesFromText(categoryDraft.servicesText || "").map(translateToEnglish).join("\n")} value={categoryDraft.servicesEnText || ""} onChange={(event) => setCategoryDraft({ ...categoryDraft, servicesEnText: event.target.value })} />
      </fieldset><Select label="Discord kategorija za nove kanale" value={categoryDraft.categoryId || ""} onChange={(event) => setCategoryDraft({ ...categoryDraft, categoryId: event.target.value })}><option value="">Koristi zadanu kategoriju</option>{discordCategories.map((channel) => <option key={channel.id} value={channel.id}>{channel.name}</option>)}</Select></div><div className="flex justify-end gap-2 border-t border-white/[0.07] bg-white/[0.015] px-5 py-4"><Button variant="secondary" onClick={() => setCategoryDraft(null)}>Odustani</Button><Button onClick={saveCategory}><Check size={15} /> Spremi kategoriju</Button></div></div></div>}
  </div>;
}
