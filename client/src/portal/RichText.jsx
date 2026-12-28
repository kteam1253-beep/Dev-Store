import { Fragment } from "react";

/* Mali podskup Discord oblikovanja. Vraća React elemente, nikad sirovi HTML. */
const TOKENS = new RegExp([
  "```(?:[a-z0-9+#-]*\\n)?([\\s\\S]+?)```",
  "`([^`\\n]+)`",
  "\\[([^\\]\\n]+)\\]\\((https?:\\/\\/[^\\s)]+)\\)",
  "(https?:\\/\\/[^\\s<>]+)",
  "\\*\\*([\\s\\S]+?)\\*\\*",
  "~~([\\s\\S]+?)~~",
  "\\*([^*\\n]+)\\*",
  "<a?:(\\w+):\\d+>",
  "<t:(\\d+)(?::\\w)?>"
].join("|"), "gi");

const link = (href, label) => <a href={href} target="_blank" rel="noreferrer noopener">{label}</a>;

const parse = (text, locale, depth = 0) => {
  const nodes = [];
  let cursor = 0;
  for (const match of text.matchAll(TOKENS)) {
    if (match.index > cursor) nodes.push(text.slice(cursor, match.index));
    cursor = match.index + match[0].length;
    const [, block, code, label, href, url, bold, strike, italic, emoji, timestamp] = match;
    const nested = (value) => (depth < 3 ? parse(value, locale, depth + 1) : value);
    if (block !== undefined) nodes.push(<pre><code>{block.replace(/\n$/, "")}</code></pre>);
    else if (code !== undefined) nodes.push(<code>{code}</code>);
    else if (href) nodes.push(link(href, label));
    else if (url) {
      const trailing = url.match(/[.,;:!?)\]]+$/)?.[0] || "";
      const clean = url.slice(0, url.length - trailing.length);
      nodes.push(link(clean, clean), trailing);
    } else if (bold !== undefined) nodes.push(<strong>{nested(bold)}</strong>);
    else if (strike !== undefined) nodes.push(<s>{nested(strike)}</s>);
    else if (italic !== undefined) nodes.push(<em>{nested(italic)}</em>);
    else if (emoji) nodes.push(`:${emoji}:`);
    else if (timestamp) {
      nodes.push(new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(Number(timestamp) * 1000)));
    }
  }
  if (cursor < text.length) nodes.push(text.slice(cursor));
  return nodes.map((node, index) => <Fragment key={index}>{node}</Fragment>);
};

export const RichText = ({ children, locale }) => <div className="p-rich">{parse(children || "", locale)}</div>;
