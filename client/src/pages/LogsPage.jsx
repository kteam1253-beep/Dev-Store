import { useEffect, useState } from "react";
import { api } from "../lib/api.js";
import { useAppStore } from "../store/appStore.js";
import { Card, Empty } from "../components/ui.jsx";

export default function LogsPage() {
  const selectedGuildId = useAppStore((state) => state.selectedGuildId);
  const [logs, setLogs] = useState([]);
  useEffect(() => {
    if (selectedGuildId) api.get(`/api/logs/${selectedGuildId}`).then((res) => setLogs(res.data));
  }, [selectedGuildId]);

  return (
    <div className="grid gap-6">
      <div>
        <h2 className="text-2xl font-bold">Logging System</h2>
        <p className="text-sm text-slate-400">Recent dashboard and bot activity for the selected server.</p>
      </div>
      <Card className="grid gap-3">
        {logs.length ? logs.map((log) => (
          <div key={log.id} className="rounded-md border border-discord-line bg-[#151721] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold">{log.type}</p>
              <p className="text-xs text-slate-400">{new Date(log.createdAt).toLocaleString()}</p>
            </div>
            <p className="mt-1 text-sm text-slate-300">{log.message}</p>
          </div>
        )) : <Empty>No logs yet.</Empty>}
      </Card>
    </div>
  );
}
