import { useCallback, useEffect, useState } from "react";
import { ChevronRight, Download, LogOut, MessageCircle, RotateCw, Search, SlidersHorizontal } from "lucide-react";
import { api } from "../lib/api.js";
import { usePortal } from "./context.js";
import { formatDate } from "./helpers.js";
import { Avatar, Button, EmptyState, Segmented, Sheet } from "./ui.jsx";

const Row = ({ icon: Icon, title, hint, href, ...props }) => {
  const Tag = href ? "a" : "button";
  return (
    <li>
      <Tag {...(href ? { href } : { type: "button" })} {...props}>
        <span className="p-emoji" aria-hidden="true"><Icon size={20} /></span>
        <span className="p-list-text"><strong>{title}</strong><span>{hint}</span></span>
        <ChevronRight size={20} aria-hidden="true" />
      </Tag>
    </li>
  );
};

export const ProfileView = ({ canInstall, onInstall, onContact, onLogout }) => {
  const { t, data, language, setLanguage, theme, setTheme } = usePortal();
  return (
    <div className="p-view p-view--narrow">
      <header className="p-view-head"><h1>{t.profile.title}</h1></header>
      <div className="p-person">
        <Avatar src={data.user.avatar} name={data.user.displayName} team={data.role !== "MEMBER"} size={60} />
        <div>
          <p className="p-person-name">{data.user.displayName}</p>
          <p>{data.user.email || `@${data.user.username}`}</p>
          <p>{t.roles[data.role]}</p>
        </div>
      </div>
      <div className="p-settings">
        <div><span>{t.profile.language}</span><Segmented label={t.profile.language} value={language} onChange={setLanguage} options={[{ value: "hr", label: "Hrvatski" }, { value: "en", label: "English" }]} /></div>
        <div><span>{t.profile.theme}</span><Segmented label={t.profile.theme} value={theme} onChange={setTheme} options={["system", "light", "dark"].map((value) => ({ value, label: t.profile.themes[value] }))} /></div>
        <div><span>{t.profile.server}</span><strong>{data.guild.name}</strong></div>
      </div>
      <ul className="p-list">
        <Row icon={MessageCircle} title={t.profile.contact} hint={t.profile.contactHint} onClick={onContact} />
        {canInstall && <Row icon={Download} title={t.profile.install} hint={t.profile.installHint} onClick={onInstall} />}
        {data.role === "OWNER" && <Row icon={SlidersHorizontal} title={t.profile.dashboard} hint={t.profile.dashboardHint} href="/dashboard" />}
      </ul>
      <Button variant="danger-quiet" icon={LogOut} block onClick={onLogout}>{t.profile.logout}</Button>
    </div>
  );
};

export const InstallSheet = ({ onClose }) => {
  const { t } = usePortal();
  const guides = [[t.install.ios, t.install.iosSteps], [t.install.android, t.install.androidSteps]];
  if (/android/i.test(window.navigator.userAgent)) guides.reverse();
  return (
    <Sheet title={t.install.title} onClose={onClose}>
      <div className="p-stack">{guides.map(([name, steps]) => (
        <section key={name}><h3>{name}</h3><ol className="p-steps">{steps.map((step) => <li key={step}>{step}</li>)}</ol></section>
      ))}</div>
    </Sheet>
  );
};

export const UsersView = () => {
  const { t } = usePortal();
  const [users, setUsers] = useState(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    setFailed(false);
    try { setUsers((await api.get("/api/mobile/users", { silent: true })).data); } catch { setFailed(true); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const needle = query.trim().toLocaleLowerCase();
  const visible = (users || []).filter((user) => !needle || `${user.email} ${user.username}`.toLocaleLowerCase().includes(needle));

  return (
    <div className="p-view p-view--narrow">
      <header className="p-view-head"><h1>{t.users.title}</h1><p>{t.users.intro}</p></header>
      {users?.length > 0 && <div className="p-search"><Search size={18} aria-hidden="true" /><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t.users.search} aria-label={t.users.search} /></div>}
      {failed ? <EmptyState title={t.users.loadFailed} action={<Button variant="secondary" icon={RotateCw} onClick={load}>{t.retry}</Button>} />
        : users === null ? <div className="p-list-skeleton" aria-busy="true"><span /><span /><span /></div>
          : visible.length ? (
            <ul className="p-list p-list--static">{visible.map((user) => (
              <li key={user.id}><div>
                <Avatar name={user.email} size={42} />
                <span className="p-list-text"><strong>{user.email}</strong><span>{t.users.joined} {formatDate(user.createdAt, t)}</span></span>
              </div></li>
            ))}</ul>
          ) : <EmptyState title={users.length ? t.users.noMatch : t.users.empty} />}
    </div>
  );
};
