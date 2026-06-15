import { useState } from "react";
import toast from "react-hot-toast";
import { DndContext, closestCenter } from "@dnd-kit/core";
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Plus, Save, Trash2 } from "lucide-react";
import { api } from "../lib/api.js";
import { useAppStore } from "../store/appStore.js";
import { Button, Card, Input, Textarea, Toggle } from "../components/ui.jsx";
import { DiscordPreview } from "../components/DiscordPreview.jsx";

const emptyEmbed = () => ({
  title: "",
  description: "",
  color: "#5865F2",
  author: { name: "", iconUrl: "" },
  thumbnail: "",
  image: "",
  footer: { text: "", iconUrl: "" },
  timestamp: false,
  fields: []
});

function SortableField({ field, index, update, remove }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: field.id });
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className="grid gap-2 rounded-md border border-discord-line bg-[#151721] p-3">
      <div className="flex items-center justify-between">
        <button className="text-slate-400" {...attributes} {...listeners}><GripVertical size={18} /></button>
        <Button variant="ghost" className="h-8 w-8 px-0" onClick={() => remove(field.id)}><Trash2 size={15} /></Button>
      </div>
      <Input label="Field name" value={field.name} onChange={(e) => update(index, { ...field, name: e.target.value })} />
      <Textarea label="Field value" value={field.value} onChange={(e) => update(index, { ...field, value: e.target.value })} />
      <Toggle label="Inline field" checked={field.inline} onChange={(checked) => update(index, { ...field, inline: checked })} />
    </div>
  );
}

export default function EmbedBuilderPage() {
  const selectedGuildId = useAppStore((state) => state.selectedGuildId);
  const [name, setName] = useState("New embed");
  const [embeds, setEmbeds] = useState([emptyEmbed()]);
  const active = embeds[0];
  const setActive = (patch) => setEmbeds(([first, ...rest]) => [{ ...first, ...patch }, ...rest]);

  const addField = () => setActive({ fields: [...active.fields, { id: crypto.randomUUID(), name: "Field", value: "Value", inline: false }] });
  const updateField = (index, field) => setActive({ fields: active.fields.map((item, i) => i === index ? field : item) });
  const removeField = (id) => setActive({ fields: active.fields.filter((field) => field.id !== id) });

  const save = async () => {
    await api.post("/api/templates/embeds", { guildId: selectedGuildId, name, payload: embeds });
    toast.success("Embed template saved");
  };

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(360px,520px)]">
      <div className="grid gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold">Advanced Embed Builder</h2>
            <p className="text-sm text-slate-400">Build, preview, save, and reuse Discord embeds.</p>
          </div>
          <Button onClick={save}><Save size={17} />Save Template</Button>
        </div>
        <Card className="grid gap-4">
          <Input label="Template name" value={name} onChange={(e) => setName(e.target.value)} />
          <Input label="Title" value={active.title} onChange={(e) => setActive({ title: e.target.value })} />
          <Textarea label="Description" value={active.description} onChange={(e) => setActive({ description: e.target.value })} />
          <Input label="Color" type="color" value={active.color} onChange={(e) => setActive({ color: e.target.value })} />
          <div className="grid gap-4 md:grid-cols-2">
            <Input label="Author" value={active.author.name} onChange={(e) => setActive({ author: { ...active.author, name: e.target.value } })} />
            <Input label="Author icon" value={active.author.iconUrl} onChange={(e) => setActive({ author: { ...active.author, iconUrl: e.target.value } })} />
            <Input label="Thumbnail URL" value={active.thumbnail} onChange={(e) => setActive({ thumbnail: e.target.value })} />
            <Input label="Image URL" value={active.image} onChange={(e) => setActive({ image: e.target.value })} />
            <Input label="Footer" value={active.footer.text} onChange={(e) => setActive({ footer: { ...active.footer, text: e.target.value } })} />
            <Input label="Footer icon" value={active.footer.iconUrl} onChange={(e) => setActive({ footer: { ...active.footer, iconUrl: e.target.value } })} />
          </div>
          <Toggle label="Timestamp" checked={active.timestamp} onChange={(checked) => setActive({ timestamp: checked })} />
        </Card>
        <Card className="grid gap-3">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">Fields</h3>
            <Button variant="secondary" onClick={addField}><Plus size={16} />Add Field</Button>
          </div>
          <DndContext collisionDetection={closestCenter} onDragEnd={({ active: drag, over }) => {
            if (over && drag.id !== over.id) {
              const oldIndex = active.fields.findIndex((field) => field.id === drag.id);
              const newIndex = active.fields.findIndex((field) => field.id === over.id);
              setActive({ fields: arrayMove(active.fields, oldIndex, newIndex) });
            }
          }}>
            <SortableContext items={active.fields.map((field) => field.id)} strategy={verticalListSortingStrategy}>
              <div className="grid gap-3">
                {active.fields.map((field, index) => <SortableField key={field.id} field={field} index={index} update={updateField} remove={removeField} />)}
              </div>
            </SortableContext>
          </DndContext>
        </Card>
      </div>
      <div className="xl:sticky xl:top-8 xl:self-start">
        <DiscordPreview embeds={embeds} />
      </div>
    </div>
  );
}
