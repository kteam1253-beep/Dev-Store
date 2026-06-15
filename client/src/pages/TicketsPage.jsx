import { useEffect, useState } from "react";
import { api } from "../lib/api.js";
import { useAppStore } from "../store/appStore.js";
import { Card, Empty } from "../components/ui.jsx";

export default function TicketsPage() {
  const selectedGuildId = useAppStore((state) => state.selectedGuildId);
  const [tickets, setTickets] = useState([]);
  useEffect(() => {
    if (selectedGuildId) api.get(`/api/tickets/${selectedGuildId}`).then((res) => setTickets(res.data));
  }, [selectedGuildId]);

  return (
    <div className="grid gap-6">
      <div>
        <h2 className="text-2xl font-bold">Ticket System</h2>
        <p className="text-sm text-slate-400">Tickets opened through the /ticket command.</p>
      </div>
      <Card className="grid gap-3">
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
    </div>
  );
}
