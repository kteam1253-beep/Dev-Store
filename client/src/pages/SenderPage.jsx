import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { ImagePlus, Send, Trash2, Upload } from "lucide-react";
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
  const [image, setImage] = useState(null);
  const [imagePreview, setImagePreview] = useState("");
  const [sending, setSending] = useState(false);
  const [form, setForm] = useState({ channelId: "", embedId: "", buttonTemplateId: "", content: "" });
  const selectedEmbed = useMemo(() => embeds.find((embed) => embed.id === form.embedId), [embeds, form.embedId]);
  const selectedButtons = useMemo(() => buttons.find((button) => button.id === form.buttonTemplateId), [buttons, form.buttonTemplateId]);

  useEffect(() => {
    if (!image) { setImagePreview(""); return undefined; }
    const url = URL.createObjectURL(image);
    setImagePreview(url);
    return () => URL.revokeObjectURL(url);
  }, [image]);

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
    setSending(true);
    try {
      let imageData;
      if (image) {
        imageData = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = () => reject(new Error("Image could not be read"));
          reader.readAsDataURL(image);
        });
      }
      await api.post("/api/messages/send", { guildId: selectedGuildId, ...form, imageData, imageName: image?.name });
      toast.success("Message sent to Discord");
    } catch (error) {
      toast.error(error.response?.data?.message || "Message could not be sent");
    } finally {
      setSending(false);
    }
  };

  const chooseImage = (event) => {
    const nextImage = event.target.files?.[0];
    event.target.value = "";
    if (!nextImage) return;
    if (!["image/png", "image/jpeg", "image/gif", "image/webp"].includes(nextImage.type)) {
      toast.error("Choose a PNG, JPG, GIF, or WebP image.");
      return;
    }
    if (nextImage.size > 8 * 1024 * 1024) {
      toast.error("Image must be smaller than 8 MB.");
      return;
    }
    setImage(nextImage);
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
        <div className="grid gap-2">
          <span className="text-sm text-slate-300">Image attachment <span className="text-slate-500">(optional)</span></span>
          {image ? (
            <div className="flex items-center gap-3 rounded-lg border border-discord-line bg-[#151721] p-3">
              <img src={imagePreview} alt="Selected upload preview" className="h-16 w-16 rounded-md object-cover" />
              <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium text-slate-100">{image.name}</p><p className="text-xs text-slate-400">{(image.size / 1024 / 1024).toFixed(2)} MB · PNG, JPG, GIF, or WebP</p></div>
              <Button type="button" variant="ghost" className="h-9 w-9 px-0 text-rose-300 hover:bg-rose-400/10" onClick={() => setImage(null)} aria-label="Remove image"><Trash2 size={16} /></Button>
            </div>
          ) : (
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-discord-line bg-[#151721]/70 px-4 py-5 text-sm text-slate-300 transition hover:border-discord-blurple hover:bg-discord-blurple/5">
              <input type="file" accept="image/png,image/jpeg,image/gif,image/webp" className="sr-only" onChange={chooseImage} />
              <ImagePlus size={18} className="text-indigo-300" /><span>Choose an image to attach</span><Upload size={15} className="text-slate-500" />
            </label>
          )}
          <p className="text-xs text-slate-500">Maximum file size: 8 MB. The image is uploaded to Discord with the message.</p>
        </div>
        <Button onClick={send} disabled={sending || !form.channelId || (!form.content && !form.embedId && !image)}>{sending ? <span className="animate-spin">◌</span> : <Send size={17} />}{sending ? "Sending…" : "Send Message"}</Button>
      </Card>
      <DiscordPreview content={form.content} embeds={selectedEmbed?.payload || []} buttons={selectedButtons?.payload || []} image={imagePreview} />
    </div>
  );
}
