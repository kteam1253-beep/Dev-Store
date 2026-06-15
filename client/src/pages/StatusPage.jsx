import { useEffect, useState } from "react";
import { Activity, Gauge, Server, Ticket, Users } from "lucide-react";
import { api } from "../lib/api.js";
import { Card } from "../components/ui.jsx";

const Stat = ({ icon: Icon, label, value }) => (
  <Card>
    <div className="flex items-center gap-3">
      <div className="grid h-10 w-10 place-items-center rounded-md bg-discord-soft text-discord-blurple"><Icon size={20} /></div>
      <div>
        <p className="text-sm text-slate-400">{label}</p>
        <p className="text-2xl font-bold">{value}</p>
      </div>
    </div>
  </Card>
);

export default function StatusPage() {
  const [status, setStatus] = useState(null);

  useEffect(() => {
    api.get("/api/status/bot").then((res) => setStatus(res.data));
  }, []);

  if (!status) return <p className="text-slate-300">Loading bot status...</p>;

  return (
    <div className="grid gap-6">
      <div>
        <h2 className="text-2xl font-bold">Bot Status</h2>
        <p className="text-sm text-slate-400">{status.tag} is {status.online ? "online" : "offline"}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Stat icon={Activity} label="Connection" value={status.online ? "Online" : "Offline"} />
        <Stat icon={Gauge} label="Latency" value={`${status.ping}ms`} />
        <Stat icon={Server} label="Guilds" value={status.guilds} />
        <Stat icon={Users} label="Users" value={status.users} />
        <Stat icon={Ticket} label="Open Tickets" value={status.openTickets} />
      </div>
    </div>
  );
}
