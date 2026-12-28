import { useState } from "react";
import { MessageCircle } from "lucide-react";
import { api } from "../lib/api.js";
import { usePortal } from "./context.js";
import { errorCode, errorText } from "./i18n.js";
import { Button, Field, Notice, PasswordField, Segmented } from "./ui.jsx";
import { GuestSupportSheet, readGuestTicket } from "./SupportSheets.jsx";

const DiscordLogo = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M20.3 4.4A19.8 19.8 0 0 0 15.4 3l-.6 1.2a18.3 18.3 0 0 0-5.5 0L8.6 3a19.7 19.7 0 0 0-4.9 1.5C.5 9 -.3 13.6.1 18.1a19.9 19.9 0 0 0 6 3l1.3-2a13 13 0 0 1-1.9-.9l.4-.4a14.2 14.2 0 0 0 12.1 0l.4.4c-.6.3-1.2.6-1.9.9l1.3 2a19.8 19.8 0 0 0 6-3c.5-5.2-.8-9.8-3.5-13.7ZM8 15.3c-1.2 0-2.1-1.1-2.1-2.4 0-1.4.9-2.4 2.1-2.4s2.2 1 2.1 2.4c0 1.3-.9 2.4-2.1 2.4Zm8 0c-1.2 0-2.2-1.1-2.2-2.4 0-1.4 1-2.4 2.2-2.4s2.1 1 2.1 2.4c0 1.3-.9 2.4-2.1 2.4Z" />
  </svg>
);

export const AuthScreen = ({ resetToken, onResetDone, onSignedIn }) => {
  const { t, language, setLanguage } = usePortal();
  const [mode, setMode] = useState(resetToken ? "reset" : "login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState("");
  const [supportOpen, setSupportOpen] = useState(false);

  const switchMode = (next) => {
    if (mode === "reset") onResetDone();
    setMode(next);
    setPassword("");
    setConfirm("");
    setError(null);
    setNotice("");
  };

  const submit = async (event) => {
    event.preventDefault();
    setError(null);
    setNotice("");
    if (mode === "reset" && password !== confirm) { setError({ text: t.auth.mismatch }); return; }
    setBusy(true);
    try {
      const options = { silent: true };
      if (mode === "forgot") {
        const response = await api.post("/api/auth/forgot-password", { email: email.trim(), locale: language }, options);
        setNotice(response.data.message);
        return;
      }
      if (mode === "reset") {
        await api.post("/api/auth/reset-password", { token: resetToken, password, rememberMe: remember }, options);
        onResetDone();
      } else {
        await api.post(`/api/auth/${mode}`, { email: email.trim(), password, rememberMe: remember }, options);
      }
      await onSignedIn(mode === "reset" ? t.auth.changed : "");
    } catch (failure) {
      setError({ text: errorText(failure, t), code: errorCode(failure) });
    } finally {
      setBusy(false);
    }
  };

  const heading = { login: t.auth.loginTitle, register: t.auth.registerTitle, forgot: t.auth.forgotTitle, reset: t.auth.resetTitle }[mode];
  const intro = { forgot: t.auth.forgotIntro, reset: t.auth.resetIntro }[mode];
  const action = { login: t.auth.signIn, register: t.auth.createAccount, forgot: t.auth.sendReset, reset: t.auth.savePassword }[mode];
  const entry = mode === "login" || mode === "register";

  return (
    <div className="p-auth">
      <div className="p-auth-brand">
        <img src="/logo.webp" alt="DevCore Studio" width="512" height="512" />
        <p>{t.auth.tagline}</p>
      </div>
      <main className="p-auth-main">
        <div className="p-auth-form">
          <header>
            <h1>{heading}</h1>
            <Segmented label={t.profile.language} value={language} onChange={setLanguage} options={[{ value: "hr", label: "HR" }, { value: "en", label: "EN" }]} />
          </header>
          {intro && <p className="p-muted">{intro}</p>}
          {entry && <>
            <a className="p-button p-button--discord p-button--block" href={`${api.defaults.baseURL}/api/auth/discord/mobile`}><DiscordLogo /><span>{t.auth.discord}</span></a>
            <p className="p-divider"><span>{t.auth.or}</span></p>
            <Segmented label={t.auth.or} value={mode} onChange={switchMode} options={[{ value: "login", label: t.auth.login }, { value: "register", label: t.auth.register }]} />
          </>}
          <form className="p-stack" onSubmit={submit}>
            {mode !== "reset" && <Field label={t.auth.email} name="username" type="email" inputMode="email" autoComplete="username" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} placeholder={t.auth.emailPlaceholder} />}
            {mode !== "forgot" && <PasswordField
              label={mode === "reset" ? t.auth.newPassword : t.auth.password}
              hint={mode === "login" ? undefined : t.auth.passwordHint}
              name="password"
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              required
              minLength={10}
              maxLength={128}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />}
            {mode === "reset" && <PasswordField label={t.auth.confirmPassword} name="confirm-password" autoComplete="new-password" required minLength={10} maxLength={128} value={confirm} onChange={(event) => setConfirm(event.target.value)} />}
            {entry && (
              <div className="p-auth-options">
                <label className="p-check"><input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} />{t.auth.remember}</label>
                {mode === "login" && <button type="button" className="p-link" onClick={() => switchMode("forgot")}>{t.auth.forgot}</button>}
              </div>
            )}
            {error && <Notice tone="danger">{error.text}</Notice>}
            {notice && <Notice tone="success">{notice}</Notice>}
            <Button type="submit" block busy={busy}>{action}</Button>
            {!entry && <Button variant="ghost" block onClick={() => switchMode("login")}>{t.auth.backToLogin}</Button>}
          </form>
          <footer>
            {!readGuestTicket() && <span>{t.auth.help}</span>}
            <button type="button" className="p-link" onClick={() => setSupportOpen(true)}><MessageCircle size={16} aria-hidden="true" /> {readGuestTicket() ? t.auth.continueSupport : t.auth.contact}</button>
          </footer>
        </div>
      </main>
      {supportOpen && <GuestSupportSheet initialEmail={email} onClose={() => setSupportOpen(false)} />}
    </div>
  );
};
