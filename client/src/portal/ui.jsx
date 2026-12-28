import { useEffect, useId, useRef, useState } from "react";
import clsx from "clsx";
import { Eye, EyeOff, X } from "lucide-react";
import { usePortal } from "./context.js";

export const Spinner = ({ size = 18 }) => (
  <span className="p-spinner" style={{ width: size, height: size }} aria-hidden="true" />
);

export const Button = ({ variant = "primary", block, busy, icon: Icon, className, children, disabled, ...props }) => (
  <button
    type="button"
    className={clsx("p-button", `p-button--${variant}`, block && "p-button--block", className)}
    disabled={disabled || busy}
    aria-busy={busy || undefined}
    {...props}
  >
    {busy ? <Spinner /> : Icon && <Icon size={18} aria-hidden="true" />}
    <span>{children}</span>
  </button>
);

export const IconButton = ({ icon: Icon, label, className, ...props }) => (
  <button type="button" className={clsx("p-icon-button", className)} aria-label={label} title={label} {...props}>
    <Icon size={20} aria-hidden="true" />
  </button>
);

export const Field = ({ label, hint, as: Tag = "input", className, ...props }) => {
  const id = useId();
  return (
    <div className={clsx("p-field", className)}>
      <label htmlFor={id}>{label}</label>
      <Tag id={id} aria-describedby={hint ? `${id}-hint` : undefined} {...props} />
      {hint && <p id={`${id}-hint`} className="p-hint">{hint}</p>}
    </div>
  );
};

export const PasswordField = ({ label, hint, ...props }) => {
  const { t } = usePortal();
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <div className="p-field">
      <label htmlFor={id}>{label}</label>
      <div className="p-password">
        <input id={id} type={visible ? "text" : "password"} aria-describedby={hint ? `${id}-hint` : undefined} {...props} />
        <IconButton
          icon={visible ? EyeOff : Eye}
          label={visible ? t.auth.hidePassword : t.auth.showPassword}
          aria-pressed={visible}
          onClick={() => setVisible((current) => !current)}
        />
      </div>
      {hint && <p id={`${id}-hint`} className="p-hint">{hint}</p>}
    </div>
  );
};

export const Segmented = ({ label, options, value, onChange }) => (
  <div className="p-segmented" role="group" aria-label={label}>
    {options.map((option) => (
      <button key={option.value} type="button" aria-pressed={value === option.value} onClick={() => onChange(option.value)}>
        {option.label}
        {option.count > 0 && <span className="p-segmented-count">{option.count}</span>}
      </button>
    ))}
  </div>
);

export const Notice = ({ tone = "info", children, action }) => (
  <div className={clsx("p-notice", `p-notice--${tone}`)} role={tone === "danger" ? "alert" : "status"}>
    <p>{children}</p>
    {action}
  </div>
);

export const EmptyState = ({ title, children, action }) => (
  <div className="p-empty">
    <p className="p-empty-title">{title}</p>
    {children && <p>{children}</p>}
    {action}
  </div>
);

/** Prsten iz DevCore logotipa označava tim; klijenti ga nemaju. */
export const Avatar = ({ src, name, team, size = 36 }) => {
  const [failed, setFailed] = useState(false);
  return (
    <span className={clsx("p-avatar", team && "p-avatar--team")} style={{ width: size, height: size }} aria-hidden="true">
      {src && !failed
        ? <img src={src} alt="" onError={() => setFailed(true)} />
        : team ? <img src="/logo-mark.webp" alt="" /> : (name || "?").slice(0, 1).toUpperCase()}
    </span>
  );
};

/** Izvorni <dialog>: preglednik sam drži fokus unutar prozora, a Esc i dodir izvan ga zatvaraju. */
export const Sheet = ({ title, icon, onClose, children, footer, size }) => {
  const { t } = usePortal();
  const ref = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className={clsx("p-sheet", size && `p-sheet--${size}`)}
      aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onMouseDown={(event) => { if (event.target === ref.current) onClose(); }}
    >
      <div className="p-sheet-panel">
        <header className="p-sheet-head">
          {icon}
          <h2 id={titleId}>{title}</h2>
          <IconButton icon={X} label={t.close} onClick={onClose} />
        </header>
        <div className="p-sheet-body">{children}</div>
        {footer && <footer className="p-sheet-foot">{footer}</footer>}
      </div>
    </dialog>
  );
};
