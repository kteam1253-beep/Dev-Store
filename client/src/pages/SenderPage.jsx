import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { Send } from "lucide-react";
import { api } from "../lib/api.js";
import { useAppStore } from "../store/appStore.js";
import { Button, Card, Select, Textarea } from "../components/ui.jsx";
import { DiscordPreview } from "../components/DiscordPreview.jsx";

export default function SenderPage() {
  const selectedGuildId = useAppStore((state) => state.selectedGuildId);
  const selectedGuild = useAppStore((state) => state.guilds.find((guild) => guild.id === state.selectedGuildId));
  const [channels, setChannels] = useState([]);
  const [embeds, setEmbeds] = useState([]);
  const [buttons, setButtons] = useState([]);
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState({ channelId: "", embedId: "", buttonTemplateId: "", content: "" });
  const selectedEmbed = useMemo(() => embeds.find((embed) => embed.id === form.embedId), [embeds, form.embedId]);
  const selectedButtons = useMemo(() => buttons.find((button) => button.id === form.buttonTemplateId), [buttons, form.buttonTemplateId]);

  useEffect(() => {
    if (!selectedGuildId) return;

    if (selectedGuild && !selectedGuild.botJoined) {
      setNotice("Invite the bot to this server before sending messages.");
      setChannels([]);
      setEmbeds([]);
      setButtons([]);
      setForm((current) => ({ ...current, channelId: "", embedId: "", buttonTemplateId: "" }));
      return;
    }

    setNotice("");
    Promise.all([
      api.get(`/api/guilds/${selectedGuildId}/channels`),
      api.get("/api/templates/embeds", { params: { guildId: selectedGuildId } }),
      api.get("/api/templates/buttons", { params: { guildId: selectedGuildId } })
    ]).then(([channelRes, embedRes, buttonRes]) => {
      const textChannels = channelRes.data.filter((channel) => channel.type === 0);
      setChannels(textChannels);
      setEmbeds(embedRes.data);
      setButtons(buttonRes.data);
      setForm((current) => ({ ...current, channelId: current.channelId || textChannels[0]?.id || "" }));
    }).catch((error) => {
      setNotice(error.response?.data?.message || "Unable to load message sender data.");
    });
  }, [selectedGuild, selectedGuildId]);

  const send = async () => {
    try {
      await api.post("/api/messages/send", { guildId: selectedGuildId, ...form });
      toast.success("Message sent to Discord");
    } catch (error) {
      toast.error(error.response?.data?.message || "Message could not be sent");
    }
  };

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(360px,520px)]">
      <Card className="grid gap-4">
        <div>
          <h2 className="text-2xl font-bold">Message Sender</h2>
          <p className="text-sm text-slate-400">Select a channel, saved embed, optional button template, and send directly.</p>
        </div>
        {notice ? <div className="rounded-md border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-sm text-amber-100">{notice}</div> : null}
        <Select label="Channel" value={form.channelId} onChange={(e) => setForm({ ...form, channelId: e.target.value })}>
          {channels.map((channel) => <option key={channel.id} value={channel.id}>#{channel.name}</option>)}
        </Select>
        <Select label="Saved embed" value={form.embedId} onChange={(e) => setForm({ ...form, embedId: e.target.value })}>
          <option value="">No embed</option>{embeds.map((embed) => <option key={embed.id} value={embed.id}>{embed.name}</option>)}
        </Select>
        <Select label="Button template" value={form.buttonTemplateId} onChange={(e) => setForm({ ...form, buttonTemplateId: e.target.value })}>
          <option value="">No buttons</option>{buttons.map((button) => <option key={button.id} value={button.id}>{button.name}</option>)}
        </Select>
        <Textarea label="Message content" value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} />
        <Button onClick={send} disabled={!form.channelId || (!form.content && !form.embedId)}><Send size={17} />Send Message</Button>
      </Card>
      <DiscordPreview content={form.content} embeds={selectedEmbed?.payload || []} buttons={selectedButtons?.payload || []} />
    </div>
  );
}
