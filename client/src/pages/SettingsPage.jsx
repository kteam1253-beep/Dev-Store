import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { api } from "../lib/api.js";
import { useAppStore } from "../store/appStore.js";
import { Button, Card, Input, Select, Textarea, Toggle } from "../components/ui.jsx";

const emptySettings = {
  prefix: "!",
  welcomeEnabled: false,
  welcomeChannelId: "",
  welcomeMessage: "Welcome {user} to {server}!",
  leaveEnabled: false,
  leaveChannelId: "",
  leaveMessage: "{username} left {server}.",
  autoRoleEnabled: false,
  autoRoleIds: [],
  loggingEnabled: false,
  logChannelId: "",
  ticketsEnabled: false,
  ticketCategoryId: "",
  verificationEnabled: false,
  verificationRoleId: "",
  moderationEnabled: true,
  muteRoleId: ""
};

export default function SettingsPage() {
  const selectedGuildId = useAppStore((state) => state.selectedGuildId);
  const [settings, setSettings] = useState(emptySettings);
  const [channels, setChannels] = useState([]);
  const [roles, setRoles] = useState([]);
  const textChannels = useMemo(() => channels.filter((channel) => channel.type === 0), [channels]);
  const categories = useMemo(() => channels.filter((channel) => channel.type === 4), [channels]);

  useEffect(() => {
    if (!selectedGuildId) return;
    Promise.all([
      api.get(`/api/guilds/${selectedGuildId}`),
      api.get(`/api/guilds/${selectedGuildId}/channels`),
      api.get(`/api/guilds/${selectedGuildId}/roles`)
    ]).then(([guild, channelRes, roleRes]) => {
      setSettings({ ...emptySettings, ...(guild.data.settings || {}) });
      setChannels(channelRes.data);
      setRoles(roleRes.data.filter((role) => role.name !== "@everyone"));
    });
  }, [selectedGuildId]);

  const update = (key, value) => setSettings((current) => ({ ...current, [key]: value }));

  const save = async () => {
    await api.patch(`/api/guilds/${selectedGuildId}/settings`, settings);
    toast.success("Settings saved");
  };

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">Server Settings</h2>
          <p className="text-sm text-slate-400">Configure automation, moderation, logging, tickets, and verification.</p>
        </div>
        <Button onClick={save}>Save Settings</Button>
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="grid gap-4">
          <h3 className="font-semibold">General</h3>
          <Input label="Command prefix" value={settings.prefix || ""} onChange={(e) => update("prefix", e.target.value)} />
          <Toggle label="Moderation commands" checked={settings.moderationEnabled} onChange={(v) => update("moderationEnabled", v)} />
          <Select label="Mute role" value={settings.muteRoleId || ""} onChange={(e) => update("muteRoleId", e.target.value)}>
            <option value="">None</option>{roles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}
          </Select>
        </Card>
        <Card className="grid gap-4">
          <h3 className="font-semibold">Welcome System</h3>
          <Toggle label="Enable welcome messages" checked={settings.welcomeEnabled} onChange={(v) => update("welcomeEnabled", v)} />
          <Select label="Welcome channel" value={settings.welcomeChannelId || ""} onChange={(e) => update("welcomeChannelId", e.target.value)}>
            <option value="">Select channel</option>{textChannels.map((channel) => <option key={channel.id} value={channel.id}>#{channel.name}</option>)}
          </Select>
          <Textarea label="Welcome message" value={settings.welcomeMessage || ""} onChange={(e) => update("welcomeMessage", e.target.value)} />
        </Card>
        <Card className="grid gap-4">
          <h3 className="font-semibold">Leave System</h3>
          <Toggle label="Enable leave messages" checked={settings.leaveEnabled} onChange={(v) => update("leaveEnabled", v)} />
          <Select label="Leave channel" value={settings.leaveChannelId || ""} onChange={(e) => update("leaveChannelId", e.target.value)}>
            <option value="">Select channel</option>{textChannels.map((channel) => <option key={channel.id} value={channel.id}>#{channel.name}</option>)}
          </Select>
          <Textarea label="Leave message" value={settings.leaveMessage || ""} onChange={(e) => update("leaveMessage", e.target.value)} />
        </Card>
        <Card className="grid gap-4">
          <h3 className="font-semibold">Auto Roles</h3>
          <Toggle label="Enable auto roles" checked={settings.autoRoleEnabled} onChange={(v) => update("autoRoleEnabled", v)} />
          <div className="grid gap-2 sm:grid-cols-2">
            {roles.map((role) => (
              <label key={role.id} className="flex items-center gap-2 rounded-md bg-[#151721] p-2 text-sm">
                <input type="checkbox" className="accent-discord-blurple" checked={(settings.autoRoleIds || []).includes(role.id)} onChange={(e) => {
                  const next = e.target.checked ? [...(settings.autoRoleIds || []), role.id] : (settings.autoRoleIds || []).filter((id) => id !== role.id);
                  update("autoRoleIds", next);
                }} />
                {role.name}
              </label>
            ))}
          </div>
        </Card>
        <Card className="grid gap-4">
          <h3 className="font-semibold">Logging</h3>
          <Toggle label="Enable dashboard logs" checked={settings.loggingEnabled} onChange={(v) => update("loggingEnabled", v)} />
          <Select label="Log channel" value={settings.logChannelId || ""} onChange={(e) => update("logChannelId", e.target.value)}>
            <option value="">Select channel</option>{textChannels.map((channel) => <option key={channel.id} value={channel.id}>#{channel.name}</option>)}
          </Select>
        </Card>
        <Card className="grid gap-4">
          <h3 className="font-semibold">Tickets & Verification</h3>
          <Toggle label="Enable tickets" checked={settings.ticketsEnabled} onChange={(v) => update("ticketsEnabled", v)} />
          <Select label="Ticket category" value={settings.ticketCategoryId || ""} onChange={(e) => update("ticketCategoryId", e.target.value)}>
            <option value="">No category</option>{categories.map((channel) => <option key={channel.id} value={channel.id}>{channel.name}</option>)}
          </Select>
          <Toggle label="Enable verification" checked={settings.verificationEnabled} onChange={(v) => update("verificationEnabled", v)} />
          <Select label="Verification role" value={settings.verificationRoleId || ""} onChange={(e) => update("verificationRoleId", e.target.value)}>
            <option value="">Select role</option>{roles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}
          </Select>
        </Card>
      </div>
    </div>
  );
}
