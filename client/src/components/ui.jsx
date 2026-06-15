import clsx from "clsx";

export const Card = ({ children, className = "" }) => (
  <section className={clsx("rounded-lg border border-discord-line bg-discord-panel p-4 shadow-glow", className)}>
    {children}
  </section>
);

export const Button = ({ children, variant = "primary", className = "", ...props }) => {
  const variants = {
    primary: "bg-discord-blurple text-white hover:bg-[#4752c4]",
    secondary: "bg-discord-soft text-slate-100 hover:bg-[#383b4d]",
    danger: "bg-discord-red text-white hover:bg-[#c9363a]",
    ghost: "bg-transparent text-slate-300 hover:bg-discord-soft"
  };
  return (
    <button className={clsx("inline-flex h-10 items-center justify-center gap-2 rounded-md px-4 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50", variants[variant], className)} {...props}>
      {children}
    </button>
  );
};

export const Input = ({ label, className = "", ...props }) => (
  <label className="grid gap-2 text-sm text-slate-300">
    {label && <span>{label}</span>}
    <input className={clsx("h-10 rounded-md border border-discord-line bg-[#151721] px-3 text-slate-100 outline-none focus:border-discord-blurple", className)} {...props} />
  </label>
);

export const Textarea = ({ label, className = "", ...props }) => (
  <label className="grid gap-2 text-sm text-slate-300">
    {label && <span>{label}</span>}
    <textarea className={clsx("min-h-24 rounded-md border border-discord-line bg-[#151721] px-3 py-2 text-slate-100 outline-none focus:border-discord-blurple", className)} {...props} />
  </label>
);

export const Select = ({ label, children, className = "", ...props }) => (
  <label className="grid gap-2 text-sm text-slate-300">
    {label && <span>{label}</span>}
    <select className={clsx("h-10 rounded-md border border-discord-line bg-[#151721] px-3 text-slate-100 outline-none focus:border-discord-blurple", className)} {...props}>
      {children}
    </select>
  </label>
);

export const Toggle = ({ label, checked, onChange }) => (
  <label className="flex items-center justify-between gap-4 rounded-md border border-discord-line bg-[#151721] px-3 py-2 text-sm text-slate-200">
    <span>{label}</span>
    <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="h-5 w-5 accent-discord-blurple" />
  </label>
);

export const Empty = ({ children }) => (
  <div className="rounded-lg border border-dashed border-discord-line p-8 text-center text-sm text-slate-400">{children}</div>
);
