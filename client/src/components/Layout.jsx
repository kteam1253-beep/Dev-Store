import { NavLink, Outlet } from "react-router-dom";
import { Bot, FileCode2, Home, LogOut, MessageSquare, Send, Settings, Shield, Ticket } from "lucide-react";
import { api, assetUrl } from "../lib/api.js";
import { useAppStore } from "../store/appStore.js";
import { Button, Select } from "./ui.jsx";

const nav = [
  { to: "/dashboard", label: "Status", icon: Home },
  { to: "/dashboard/settings", label: "Settings", icon: Settings },
  { to: "/dashboard/builder", label: "Embed Builder", icon: FileCode2 },
  { to: "/dashboard/buttons", label: "Buttons", icon: MessageSquare },
  { to: "/dashboard/send", label: "Sender", icon: Send },
  { to: "/dashboard/templates", label: "Templates", icon: Bot },
  { to: "/dashboard/tickets", label: "Tickets", icon: Ticket },
  { to: "/dashboard/logs", label: "Logs", icon: Shield }
];

export default function Layout() {
  const { user, guilds, selectedGuildId, selectGuild } = useAppStore();
  const selected = guilds.find((guild) => guild.id === selectedGuildId);

  const logout = async () => {
    await api.post("/api/auth/logout");
    window.location.href = "/";
  };

  return (
    <div className="min-h-screen lg:flex">
      <aside className="border-b border-discord-line bg-[#12141c]/95 p-4 lg:fixed lg:inset-y-0 lg:left-0 lg:w-72 lg:border-b-0 lg:border-r">
        <div className="mb-6 flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-lg bg-discord-blurple">
            <Bot size={24} />
          </div>
          <div>
            <h1 className="font-bold">Discord Manager</h1>
            <p className="text-xs text-slate-400">Bot control dashboard</p>
          </div>
        </div>
        <Select value={selectedGuildId} onChange={(event) => selectGuild(event.target.value)}>
          {guilds.map((guild) => <option key={guild.id} value={guild.id}>{guild.name}{guild.botJoined ? "" : " (invite bot)"}</option>)}
        </Select>
        {selected && (
          <div className="mt-3 flex items-center gap-3 rounded-md bg-discord-panel p-3">
            {selected.icon && <img src={assetUrl.guildIcon(selected.id, selected.icon)} className="h-9 w-9 rounded-full" alt="" />}
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{selected.name}</p>
              <p className="text-xs text-slate-400">{selected.botJoined ? "Bot connected" : "Bot not in server"}</p>
            </div>
          </div>
        )}
        <nav className="mt-6 grid gap-1">
          {nav.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === "/dashboard"} className={({ isActive }) => `flex items-center gap-3 rounded-md px-3 py-2 text-sm transition ${isActive ? "bg-discord-blurple text-white" : "text-slate-300 hover:bg-discord-panel"}`}>
              <Icon size={18} /> {label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-6 flex items-center justify-between border-t border-discord-line pt-4">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{user?.username}</p>
            <p className="text-xs text-slate-400">Authenticated</p>
          </div>
          <Button variant="ghost" className="h-9 w-9 px-0" onClick={logout} title="Log out"><LogOut size={17} /></Button>
        </div>
      </aside>
      <main className="min-h-screen p-4 lg:ml-72 lg:p-8">
        <Outlet />
      </main>
    </div>
  );
}
