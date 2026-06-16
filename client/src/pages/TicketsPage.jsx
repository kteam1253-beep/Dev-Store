import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { Edit3, Plus, Send, Trash2, X } from "lucide-react";
import { api } from "../lib/api.js";
import { useAppStore } from "../store/appStore.js";
import { Button, Card, Empty, Input, Select, Textarea, Toggle } from "../components/ui.jsx";

const defaultPanelMessage = "Dobrodosli u sluzbeni sustav podrske.\n\nOdaberite kategoriju koja najbolje odgovara vasem zahtjevu.";

const defaultServices = {
  "discord-bot-development": ["Custom Discord botovi", "Moderacijski sustavi", "Ticket sustavi", "Economy i Level sustavi", "Verification sustavi", "AI botovi", "API integracije"],
  "web-stranica": ["Poslovne web stranice", "Landing stranice", "Portfolio stranice", "E-commerce trgovine", "Web aplikacije", "SEO optimizacija"],
  "mobilna-aplikacija": ["Android aplikacije", "iOS aplikacije", "Flutter razvoj", "UI/UX dizajn", "API integracije"],
  "ai-automatizacija": ["AI Chatbotovi", "OpenAI integracije", "Automatizacija poslovanja", "AI asistenti", "Customer Support AI"],
  "custom-software": ["Desktop aplikacije", "CRM sustavi", "ERP sustavi", "Poslovni alati", "Automatizacije", "Baze podataka"],
  "zatrazi-ponudu": ["Procjena projekta", "Informacije o cijenama", "Dogovor suradnje", "Konzultacije"],
  podrska: ["Tehnicka podrska", "Prijava bugova", "Opca pitanja", "Pomoc korisnicima"]
};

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
    { id: "discord-bot-development", emoji: "🤖", label: "Discord Bot Development", description: "Custom botovi, moderacija, ticketi, AI i API integracije.", services: defaultServices["discord-bot-development"], categoryId: "" },
    { id: "web-stranica", emoji: "🌐", label: "Web Stranica", description: "Web stranice, landing stranice, e-commerce i SEO.", services: defaultServices["web-stranica"], categoryId: "" },
    { id: "mobilna-aplikacija", emoji: "📱", label: "Mobilna Aplikacija", description: "Android, iOS, Flutter, UI/UX i API integracije.", services: defaultServices["mobilna-aplikacija"], categoryId: "" },
    { id: "ai-automatizacija", emoji: "🤖", label: "AI Automatizacija", description: "AI chatbotovi, OpenAI integracije i automatizacija.", services: defaultServices["ai-automatizacija"], categoryId: "" },
    { id: "custom-software", emoji: "💻", label: "Custom Software", description: "Desktop aplikacije, CRM, ERP, alati i baze podataka.", services: defaultServices["custom-software"], categoryId: "" },
    { id: "zatrazi-ponudu", emoji: "💰", label: "Zatrazi Ponudu", description: "Procjena projekta, cijene, suradnja i konzultacije.", services: defaultServices["zatrazi-ponudu"], categoryId: "" },
    { id: "podrska", emoji: "🛠️", label: "Podrska", description: "Tehnicka podrska, bugovi, pitanja i pomoc.", services: defaultServices.podrska, categoryId: "" }
  ]
};

const emptyCategory = {
  id: "",
  emoji: "🎫",
  label: "",
  description: "",
  services: [],
  categoryId: ""
};

const makeId = (label) => {
  const slug = label.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return slug || `ticket-${Date.now()}`;
};

const toServiceText = (services = []) => services.join("\n");
const fromServiceText = (value) => value.split("\n").map((item) => item.trim()).filter(Boolean);

export default function TicketsPage() {
  const selectedGuildId = useAppStore((state) => state.selectedGuildId);
  const [tickets, setTickets] = useState([]);
  const [channels, setChannels] = useState([]);
  const [roles, setRoles] = useState([]);
  const [settings, setSettings] = useState(defaultSettings);
  const [categoryDraft, setCategoryDraft] = useState(null);
  const [editingIndex, setEditingIndex] = useState(null);

  const textChannels = useMemo(() => channels.filter((channel) => channel.type === 0), [channels]);
  const categories = useMemo(() => channels.filter((channel) => channel.type === 4), [channels]);
  const ticketCategories = Array.isArray(settings.ticketCategories) ? settings.ticketCategories : [];
  const staffRoleIds = Array.isArray(settings.ticketStaffRoleIds) ? settings.ticketStaffRoleIds : [];

  useEffect(() => {
    if (!selectedGuildId) return;
    Promise.all([
      api.get(`/api/tickets/${selectedGuildId}`),
      api.get(`/api/guilds/${selectedGuildId}`),
      api.get(`/api/guilds/${selectedGuildId}/channels`),
      api.get(`/api/guilds/${selectedGuildId}/roles`)
    ]).then(([ticketRes, guildRes, channelRes, roleRes]) => {
      setTickets(ticketRes.data);
      setChannels(channelRes.data);
      setRoles(roleRes.data.filter((role) => role.name !== "@everyone"));
      setSettings({ ...defaultSettings, ...(guildRes.data.settings || {}) });
    }).catch((error) => {
      toast.error(error.response?.data?.message || "Ticket settings could not be loaded");
    });
  }, [selectedGuildId]);

  const update = (key, value) => setSettings((current) => ({ ...current, [key]: value }));

  const openCategoryModal = (category = emptyCategory, index = null) => {
    setEditingIndex(index);
    setCategoryDraft({ ...emptyCategory, ...category, servicesText: toServiceText(category.services || []) });
  };

  const saveCategory = () => {
    if (!categoryDraft.label.trim()) {
      toast.error("Category label is required");
      return;
    }
    const nextCategory = {
      ...categoryDraft,
      id: categoryDraft.id || makeId(categoryDraft.label),
      label: categoryDraft.label.trim(),
      description: categoryDraft.description.trim(),
      services: fromServiceText(categoryDraft.servicesText || "")
    };
    delete nextCategory.servicesText;
    update("ticketCategories", editingIndex === null
      ? [...ticketCategories, nextCategory]
      : ticketCategories.map((category, index) => index === editingIndex ? nextCategory : category));
    setCategoryDraft(null);
    setEditingIndex(null);
  };

  const removeCategory = (index) => {
    update("ticketCategories", ticketCategories.filter((_, itemIndex) => itemIndex !== index));
  };

  const toggleStaffRole = (roleId, checked) => {
    update("ticketStaffRoleIds", checked ? [...staffRoleIds, roleId] : staffRoleIds.filter((id) => id !== roleId));
  };

  const saveSettings = async () => {
    await api.patch(`/api/guilds/${selectedGuildId}/settings`, settings);
    toast.success("Ticket settings saved");
  };

  const sendPanel = async () => {
    try {
      await saveSettings();
      await api.post(`/api/tickets/${selectedGuildId}/panel`);
      toast.success("Ticket panel sent");
    } catch (error) {
      toast.error(error.response?.data?.message || "Ticket panel could not be sent");
    }
  };

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">Ticket System</h2>
          <p className="text-sm text-slate-400">Configure the Discord ticket panel, ticket categories, staff access, logs, and channel message.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={saveSettings}>Save Settings</Button>
          <Button onClick={sendPanel} disabled={!settings.ticketPanelChannelId || ticketCategories.length === 0}><Send size={17} />Send Panel</Button>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(360px,520px)]">
        <div className="grid gap-4">
          <Card className="grid gap-4">
            <h3 className="font-semibold">Panel Settings</h3>
            <Toggle label="Enable ticket system" checked={settings.ticketsEnabled} onChange={(value) => update("ticketsEnabled", value)} />
            <div className="grid gap-3 md:grid-cols-2">
              <Select label="Panel channel" value={settings.ticketPanelChannelId || ""} onChange={(e) => update("ticketPanelChannelId", e.target.value)}>
                <option value="">Select channel</option>
                {textChannels.map((channel) => <option key={channel.id} value={channel.id}>#{channel.name}</option>)}
              </Select>
              <Select label="Default ticket category" value={settings.ticketCategoryId || ""} onChange={(e) => update("ticketCategoryId", e.target.value)}>
                <option value="">No category</option>
                {categories.map((channel) => <option key={channel.id} value={channel.id}>{channel.name}</option>)}
              </Select>
              <Select label="Transcript log channel" value={settings.ticketLogChannelId || ""} onChange={(e) => update("ticketLogChannelId", e.target.value)}>
                <option value="">Use logging channel / none</option>
                {textChannels.map((channel) => <option key={channel.id} value={channel.id}>#{channel.name}</option>)}
              </Select>
              <Select label="Message style" value={settings.ticketPanelMessageType || "EMBED"} onChange={(e) => update("ticketPanelMessageType", e.target.value)}>
                <option value="EMBED">Embed message</option>
                <option value="PLAIN">Plain message</option>
              </Select>
            </div>
            <Input label="Panel title" value={settings.ticketPanelTitle || ""} onChange={(e) => update("ticketPanelTitle", e.target.value)} />
            <Textarea label="Panel message" value={settings.ticketPanelMessage || ""} onChange={(e) => update("ticketPanelMessage", e.target.value)} />
            <div className="grid gap-3 md:grid-cols-2">
              <Input label="Embed color" type="color" value={settings.ticketPanelColor || "#5865F2"} onChange={(e) => update("ticketPanelColor", e.target.value)} />
              <Input label="Footer text" value={settings.ticketPanelFooter || ""} onChange={(e) => update("ticketPanelFooter", e.target.value)} />
            </div>
          </Card>

          <Card className="grid gap-4">
            <h3 className="font-semibold">Staff Roles</h3>
            <div className="grid gap-2 sm:grid-cols-2">
              {roles.map((role) => (
                <label key={role.id} className="flex items-center gap-2 rounded-md bg-[#151721] p-2 text-sm">
                  <input type="checkbox" className="accent-discord-blurple" checked={staffRoleIds.includes(role.id)} onChange={(event) => toggleStaffRole(role.id, event.target.checked)} />
                  {role.name}
                </label>
              ))}
            </div>
          </Card>

          <Card className="grid gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-semibold">Ticket Categories</h3>
              <Button variant="secondary" onClick={() => openCategoryModal()} disabled={ticketCategories.length >= 25}><Plus size={17} />Add Category</Button>
            </div>
            <div className="grid gap-2">
              {ticketCategories.map((category, index) => (
                <div key={category.id || index} className="grid gap-3 rounded-md border border-discord-line bg-[#151721] p-3 md:grid-cols-[minmax(0,1fr)_220px_auto] md:items-center">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{category.emoji ? `${category.emoji} ` : ""}{category.label}</p>
                    <p className="truncate text-sm text-slate-400">{category.description || "No description"}</p>
                  </div>
                  <p className="truncate text-sm text-slate-400">{categories.find((channel) => channel.id === category.categoryId)?.name || "Default category"}</p>
                  <div className="flex gap-2">
                    <Button variant="ghost" className="h-9 w-9 px-0" onClick={() => openCategoryModal(category, index)} aria-label="Edit category"><Edit3 size={16} /></Button>
                    <Button variant="danger" className="h-9 w-9 px-0" onClick={() => removeCategory(index)} aria-label="Remove category"><Trash2 size={16} /></Button>
                  </div>
                </div>
              ))}
              {!ticketCategories.length ? <Empty>No ticket categories yet.</Empty> : null}
            </div>
          </Card>
        </div>

        <Card className="self-start bg-[#313338]">
          <div className="flex gap-3">
            <div className="h-10 w-10 rounded-full bg-discord-blurple" />
            <div className="min-w-0 flex-1">
              <div className="mb-1 flex items-center gap-2">
                <span className="font-semibold text-white">DevCore Studio</span>
                <span className="rounded bg-discord-blurple px-1 text-[10px] font-bold text-white">BOT</span>
                <span className="text-xs text-slate-400">Today at 22:33</span>
              </div>
              <article className={settings.ticketPanelMessageType === "EMBED" ? "max-w-xl rounded border-l-4 bg-[#2b2d31] p-3" : "max-w-xl whitespace-pre-wrap text-sm text-slate-100"} style={{ borderColor: settings.ticketPanelColor || "#5865F2" }}>
                <h3 className="font-semibold text-white">{settings.ticketPanelTitle}</h3>
                <p className="mt-2 whitespace-pre-wrap text-sm text-slate-100">{settings.ticketPanelMessage}</p>
                <div className="mt-4 grid gap-1 text-sm text-slate-100">
                  {ticketCategories.map((category) => <p key={category.id}>{category.emoji ? `${category.emoji} ` : ""}<strong>{category.label}</strong></p>)}
                </div>
                {settings.ticketPanelFooter ? <p className="mt-4 text-xs font-semibold text-slate-200">{settings.ticketPanelFooter}</p> : null}
              </article>
              <div className="mt-2 flex h-10 max-w-md items-center justify-between rounded-md border border-[#3f4147] bg-[#2b2d31] px-3 text-sm text-slate-200">
                <span>Odaberite kategoriju ticketa</span>
                <span className="text-lg leading-none">⌄</span>
              </div>
            </div>
          </div>
        </Card>
      </div>

      <Card className="grid gap-3">
        <h3 className="font-semibold">Open Tickets</h3>
        {tickets.length ? tickets.map((ticket) => (
          <div key={ticket.id} className="rounded-md border border-discord-line bg-[#151721] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold">{ticket.subject || "Support ticket"}</p>
              <span className="rounded bg-discord-soft px-2 py-1 text-xs">{ticket.status}</span>
            </div>
            <p className="mt-1 text-sm text-slate-400">Opened by {ticket.openerDiscordId} in channel {ticket.channelId || "unknown"}</p>
          </div>
        )) : <Empty>No tickets yet.</Empty>}
      </Card>

      {categoryDraft ? (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4">
          <div className="w-full max-w-lg rounded-lg border border-discord-line bg-discord-panel p-4 shadow-glow">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h3 className="font-semibold">{editingIndex === null ? "Add Ticket Category" : "Edit Ticket Category"}</h3>
              <Button variant="ghost" className="h-9 w-9 px-0" onClick={() => setCategoryDraft(null)} aria-label="Close category modal"><X size={17} /></Button>
            </div>
            <div className="grid gap-3">
              <div className="grid gap-3 sm:grid-cols-[90px_minmax(0,1fr)]">
                <Input label="Emoji" value={categoryDraft.emoji || ""} onChange={(e) => setCategoryDraft({ ...categoryDraft, emoji: e.target.value })} />
                <Input label="Label" value={categoryDraft.label || ""} onChange={(e) => setCategoryDraft({ ...categoryDraft, label: e.target.value, id: categoryDraft.id || makeId(e.target.value) })} />
              </div>
              <Input label="Description" value={categoryDraft.description || ""} onChange={(e) => setCategoryDraft({ ...categoryDraft, description: e.target.value })} />
              <Textarea label="Services shown in ticket embed" value={categoryDraft.servicesText || ""} onChange={(e) => setCategoryDraft({ ...categoryDraft, servicesText: e.target.value })} />
              <Select label="Discord category for created channels" value={categoryDraft.categoryId || ""} onChange={(e) => setCategoryDraft({ ...categoryDraft, categoryId: e.target.value })}>
                <option value="">Use default category</option>
                {categories.map((channel) => <option key={channel.id} value={channel.id}>{channel.name}</option>)}
              </Select>
              <div className="mt-2 flex justify-end gap-2">
                <Button variant="secondary" onClick={() => setCategoryDraft(null)}>Cancel</Button>
                <Button onClick={saveCategory}>Save Category</Button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
