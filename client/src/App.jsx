import { useEffect, useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import toast from "react-hot-toast";
import Layout from "./components/Layout.jsx";
import { api, loginUrl } from "./lib/api.js";
import { useAppStore } from "./store/appStore.js";
import StatusPage from "./pages/StatusPage.jsx";
import SettingsPage from "./pages/SettingsPage.jsx";
import EmbedBuilderPage from "./pages/EmbedBuilderPage.jsx";
import ButtonBuilderPage from "./pages/ButtonBuilderPage.jsx";
import SenderPage from "./pages/SenderPage.jsx";
import TemplatesPage from "./pages/TemplatesPage.jsx";
import LogsPage from "./pages/LogsPage.jsx";
import TicketsPage from "./pages/TicketsPage.jsx";
import MobilePortalPage from "./pages/MobilePortalPage.jsx";
import { Button } from "./components/ui.jsx";

function Login() {
  return (
    <div className="grid min-h-screen place-items-center p-6">
      <div className="w-full max-w-md rounded-lg border border-discord-line bg-discord-panel p-6 shadow-glow">
        <h1 className="text-2xl font-bold">Discord Bot Dashboard</h1>
        <p className="mt-2 text-sm text-slate-400">Sign in with Discord to manage only the servers where you have Administrator or Manage Server permission.</p>
        <Button className="mt-6 w-full" onClick={() => { window.location.href = loginUrl; }}>Continue with Discord</Button>
      </div>
    </div>
  );
}

export default function App() {
  const [loading, setLoading] = useState(true);
  const { user, setUser, setGuilds } = useAppStore();

  useEffect(() => {
    const boot = async () => {
      try {
        const me = await api.get("/api/auth/me");
        setUser(me.data);

        if (window.location.pathname !== "/app") {
          try {
            const guilds = await api.get("/api/guilds");
            setGuilds(guilds.data);
          } catch (error) {
            toast.error(error.response?.data?.message || "Could not load your Discord servers.");
          }
        }
      } catch {
        setUser(null);
      } finally {
        setLoading(false);
      }
    };
    boot();
  }, [setGuilds, setUser]);

  useEffect(() => {
    const interceptorId = api.interceptors.response.use((response) => response, (error) => {
      // Portal sam prikazuje svoje greške (silent), na jeziku korisnika.
      if (error.response?.status >= 500 && !error.config?.silent) {
        toast.error("Something went wrong on the server.", { id: "server-error" });
      }
      return Promise.reject(error);
    });

    return () => api.interceptors.response.eject(interceptorId);
  }, []);

  if (loading && window.location.pathname !== "/app") return <div className="grid min-h-screen place-items-center text-slate-300">Loading dashboard...</div>;

  return (
    <Routes>
      <Route path="/app" element={<MobilePortalPage />} />
      <Route path="/" element={user ? <Navigate to={user.discordId ? "/dashboard" : "/app"} /> : <Login />} />
      <Route path="/dashboard" element={user ? (user.discordId ? <Layout /> : <Navigate to="/app" />) : <Navigate to="/" />}>
        <Route index element={<StatusPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="builder" element={<EmbedBuilderPage />} />
        <Route path="buttons" element={<ButtonBuilderPage />} />
        <Route path="send" element={<SenderPage />} />
        <Route path="templates" element={<TemplatesPage />} />
        <Route path="tickets" element={<TicketsPage />} />
        <Route path="logs" element={<LogsPage />} />
      </Route>
    </Routes>
  );
}
