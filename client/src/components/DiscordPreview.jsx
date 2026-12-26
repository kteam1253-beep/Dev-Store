import { Card } from "./ui.jsx";

const styleMap = {
  LINK: "bg-[#4e5058]",
  PRIMARY: "bg-discord-blurple",
  SECONDARY: "bg-[#4e5058]",
  SUCCESS: "bg-[#248046]",
  DANGER: "bg-discord-red"
};

export const DiscordPreview = ({ embeds = [], buttons = [], content = "", image = "" }) => (
  <Card className="bg-[#313338]">
    <div className="flex gap-3">
      <div className="h-10 w-10 rounded-full bg-discord-blurple" />
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex items-center gap-2">
          <span className="font-semibold text-white">Dashboard Bot</span>
          <span className="rounded bg-discord-blurple px-1 text-[10px] font-bold text-white">BOT</span>
          <span className="text-xs text-slate-400">Today at 12:00</span>
        </div>
        {content && <p className="mb-2 whitespace-pre-wrap text-sm text-slate-100">{content}</p>}
        {image && <img src={image} alt="Message attachment preview" className="mb-3 max-h-80 max-w-full rounded-lg object-contain" />}
        <div className="grid gap-2">
          {embeds.map((embed, index) => (
            <article key={index} className="max-w-xl overflow-hidden rounded border-l-4 bg-[#2b2d31] p-3" style={{ borderColor: embed.color || "#5865F2" }}>
              {embed.author?.name && <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-slate-100">{embed.author.iconUrl && <img src={embed.author.iconUrl} className="h-5 w-5 rounded-full" alt="" />}{embed.author.name}</div>}
              {embed.title && <h3 className="font-semibold text-white">{embed.title}</h3>}
              {embed.description && <p className="mt-1 whitespace-pre-wrap text-sm text-slate-200">{embed.description}</p>}
              {embed.thumbnail && <img src={embed.thumbnail} className="float-right ml-3 h-20 w-20 rounded object-cover" alt="" />}
              {embed.fields?.length > 0 && (
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {embed.fields.map((field) => (
                    <div key={field.id || field.name} className={field.inline ? "" : "sm:col-span-3"}>
                      <div className="text-xs font-semibold text-white">{field.name}</div>
                      <div className="whitespace-pre-wrap text-xs text-slate-300">{field.value}</div>
                    </div>
                  ))}
                </div>
              )}
              {embed.image && <img src={embed.image} className="mt-3 max-h-72 rounded object-cover" alt="" />}
              {(embed.footer?.text || embed.timestamp) && <p className="mt-3 text-xs text-slate-400">{embed.footer?.text}{embed.timestamp ? " • Today" : ""}</p>}
            </article>
          ))}
        </div>
        {buttons.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {buttons.map((button, index) => (
              <button key={index} className={`h-8 rounded px-3 text-xs font-semibold text-white ${styleMap[button.style] || styleMap.SECONDARY}`}>
                {button.emoji ? `${button.emoji} ` : ""}{button.label || "Button"}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  </Card>
);
