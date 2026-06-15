import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Copy, Edit3, Search, Trash2 } from "lucide-react";
import { api } from "../lib/api.js";
import { useAppStore } from "../store/appStore.js";
import { Button, Card, Empty, Input, Textarea } from "../components/ui.jsx";

export default function TemplatesPage() {
  const selectedGuildId = useAppStore((state) => state.selectedGuildId);
  const [search, setSearch] = useState("");
  const [embeds, setEmbeds] = useState([]);
  const [buttons, setButtons] = useState([]);
  const [editing, setEditing] = useState(null);

  const load = useCallback(async () => {
    const [embedRes, buttonRes] = await Promise.all([
      api.get("/api/templates/embeds", { params: { guildId: selectedGuildId, search } }),
      api.get("/api/templates/buttons", { params: { guildId: selectedGuildId, search } })
    ]);
    setEmbeds(embedRes.data);
    setButtons(buttonRes.data);
  }, [search, selectedGuildId]);

  useEffect(() => { if (selectedGuildId) load(); }, [load, selectedGuildId]);

  const duplicate = async (type, id) => {
    await api.post(`/api/templates/${type}/${id}/duplicate`);
    toast.success("Template duplicated");
    load();
  };

  const remove = async (type, id) => {
    await api.delete(`/api/templates/${type}/${id}`);
    toast.success("Template deleted");
    load();
  };

  const startEdit = (type, item) => {
    setEditing({ type, id: item.id, name: item.name, payloadText: JSON.stringify(item.payload, null, 2) });
  };

  const saveEdit = async () => {
    let payload;
    try {
      payload = JSON.parse(editing.payloadText);
    } catch {
      toast.error("Template JSON is invalid");
      return;
    }
    await api.put(`/api/templates/${editing.type}/${editing.id}`, { name: editing.name, payload });
    toast.success("Template updated");
    setEditing(null);
    load();
  };

  const renderList = (items, type) => items.length ? items.map((item) => (
    <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-discord-line bg-[#151721] p-3">
      <div>
        <p className="font-semibold">{item.name}</p>
        <p className="text-xs text-slate-400">Updated {new Date(item.updatedAt).toLocaleString()}</p>
      </div>
      <div className="flex gap-2">
        <Button variant="secondary" className="h-9" onClick={() => startEdit(type, item)}><Edit3 size={15} />Edit</Button>
        <Button variant="secondary" className="h-9" onClick={() => duplicate(type, item.id)}><Copy size={15} />Duplicate</Button>
        <Button variant="danger" className="h-9" onClick={() => remove(type, item.id)}><Trash2 size={15} />Delete</Button>
      </div>
    </div>
  )) : <Empty>No templates found.</Empty>;

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">Template System</h2>
          <p className="text-sm text-slate-400">Search, duplicate, and delete saved embed and button templates.</p>
        </div>
        <div className="flex gap-2">
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search templates" />
          <Button onClick={load}><Search size={16} /></Button>
        </div>
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="grid gap-3"><h3 className="font-semibold">Embeds</h3>{renderList(embeds, "embeds")}</Card>
        <Card className="grid gap-3"><h3 className="font-semibold">Buttons</h3>{renderList(buttons, "buttons")}</Card>
      </div>
      {editing && (
        <Card className="fixed inset-x-4 bottom-4 z-20 mx-auto grid max-w-3xl gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-semibold">Edit Template</h3>
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
              <Button onClick={saveEdit}>Save Changes</Button>
            </div>
          </div>
          <Input label="Name" value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
          <Textarea label="Payload JSON" className="min-h-72 font-mono text-xs" value={editing.payloadText} onChange={(e) => setEditing({ ...editing, payloadText: e.target.value })} />
        </Card>
      )}
    </div>
  );
}
