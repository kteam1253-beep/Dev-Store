import { useState } from "react";
import toast from "react-hot-toast";
import { Plus, Save, Trash2 } from "lucide-react";
import { api } from "../lib/api.js";
import { useAppStore } from "../store/appStore.js";
import { Button, Card, Input, Select } from "../components/ui.jsx";
import { DiscordPreview } from "../components/DiscordPreview.jsx";

const emptyButton = () => ({ label: "Button", style: "PRIMARY", emoji: "", url: "", customId: crypto.randomUUID() });

export default function ButtonBuilderPage() {
  const selectedGuildId = useAppStore((state) => state.selectedGuildId);
  const [name, setName] = useState("New buttons");
  const [buttons, setButtons] = useState([emptyButton()]);

  const update = (index, patch) => setButtons((items) => items.map((item, i) => i === index ? { ...item, ...patch } : item));
  const save = async () => {
    await api.post("/api/templates/buttons", { guildId: selectedGuildId, name, payload: buttons });
    toast.success("Button template saved");
  };

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(360px,520px)]">
      <div className="grid gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold">Button Builder</h2>
            <p className="text-sm text-slate-400">Create link and interaction button rows with emoji support.</p>
          </div>
          <Button onClick={save}><Save size={17} />Save Template</Button>
        </div>
        <Card className="grid gap-4">
          <Input label="Template name" value={name} onChange={(e) => setName(e.target.value)} />
          <div className="grid gap-3">
            {buttons.map((button, index) => (
              <div key={button.customId || index} className="grid gap-3 rounded-md border border-discord-line bg-[#151721] p-3 md:grid-cols-2">
                <Input label="Label" value={button.label} onChange={(e) => update(index, { label: e.target.value })} />
                <Select label="Style" value={button.style} onChange={(e) => update(index, { style: e.target.value })}>
                  <option value="LINK">Link</option>
                  <option value="PRIMARY">Primary</option>
                  <option value="SECONDARY">Secondary</option>
                  <option value="SUCCESS">Success</option>
                  <option value="DANGER">Danger</option>
                </Select>
                <Input label="Emoji" value={button.emoji} onChange={(e) => update(index, { emoji: e.target.value })} />
                {button.style === "LINK" ? (
                  <Input label="URL" value={button.url} onChange={(e) => update(index, { url: e.target.value })} />
                ) : (
                  <Input label="Custom ID" value={button.customId} onChange={(e) => update(index, { customId: e.target.value })} />
                )}
                <Button variant="danger" className="md:col-span-2" onClick={() => setButtons((items) => items.filter((_, i) => i !== index))}><Trash2 size={16} />Remove</Button>
              </div>
            ))}
          </div>
          <Button variant="secondary" onClick={() => setButtons((items) => [...items, emptyButton()])} disabled={buttons.length >= 25}><Plus size={16} />Add Button</Button>
        </Card>
      </div>
      <div className="xl:sticky xl:top-8 xl:self-start">
        <DiscordPreview content="Preview message with buttons" buttons={buttons} />
      </div>
    </div>
  );
}
