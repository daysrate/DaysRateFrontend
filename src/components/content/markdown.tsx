import { Fragment } from "react";

/**
 * Renders the backend's Markdown subset (academy/markdown.py): paragraphs,
 * ## / ### headings, - and 1. lists, **bold**, *italic*, https links. Builds
 * React elements, never HTML strings, so content can't inject markup.
 */
export function Markdown({ text }: { text: string }) {
  return (
    <div className="content-prose">
      {parseBlocks(text).map((block, i) => {
        switch (block.kind) {
          case "h2":
            return (
              <h2 key={i} id={headingId(block.text)} className="scroll-mt-24">
                {inline(block.text)}
              </h2>
            );
          case "h3":
            return <h3 key={i}>{inline(block.text)}</h3>;
          case "ul":
          case "ol": {
            const List = block.kind;
            return (
              <List key={i}>
                {block.items.map((item, j) => (
                  <li key={j}>{inline(item)}</li>
                ))}
              </List>
            );
          }
          default:
            return <p key={i}>{inline(block.text)}</p>;
        }
      })}
    </div>
  );
}

/** A stable anchor for a ## heading, shared with the "On this page" list. */
export function headingId(text: string): string {
  return (
    "h-" +
    text
      .replace(/\[([^\]]+)\]\([^)]*\)|\*+/g, "$1")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60)
  );
}

/** The ## headings of a body, in order, for a table of contents. */
export function outline(text: string): { id: string; text: string }[] {
  return parseBlocks(text)
    .filter((b): b is { kind: "h2"; text: string } => b.kind === "h2")
    .map((b) => ({ id: headingId(b.text), text: b.text.replace(/\[([^\]]+)\]\([^)]*\)|\*+/g, "$1") }));
}

type Block = { kind: "p" | "h2" | "h3"; text: string } | { kind: "ul" | "ol"; items: string[] };

export function parseBlocks(text: string): Block[] {
  const blocks: Block[] = [];
  let open = false; // whether the next plain line continues the last paragraph
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    const last = blocks[blocks.length - 1];
    const heading = /^(#{2,3}) (.+)$/.exec(line);
    const item = /^(-|\d+\.) (.+)$/.exec(line);
    if (!line) {
      open = false;
    } else if (heading) {
      blocks.push({ kind: heading[1].length === 2 ? "h2" : "h3", text: heading[2] });
      open = false;
    } else if (item) {
      const kind = item[1] === "-" ? "ul" : "ol";
      if (last?.kind === kind && "items" in last) last.items.push(item[2]);
      else blocks.push({ kind, items: [item[2]] });
      open = false;
    } else if (open && last && "text" in last) {
      last.text += ` ${line}`;
    } else {
      blocks.push({ kind: "p", text: line });
      open = true;
    }
  }
  return blocks;
}

const TOKEN = /\[([^\]]+)\]\((https:\/\/[^)\s]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*/g;

function inline(text: string): React.ReactNode {
  const out: React.ReactNode[] = [];
  let at = 0;
  for (const m of text.matchAll(TOKEN)) {
    if (m.index > at) out.push(text.slice(at, m.index));
    if (m[2]) {
      out.push(
        <a href={m[2]} target="_blank" rel="noopener noreferrer">
          {m[1]}
        </a>,
      );
    } else if (m[3]) out.push(<strong>{inline(m[3])}</strong>);
    else out.push(<em>{m[4]}</em>);
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push(text.slice(at));
  return out.map((node, i) => <Fragment key={i}>{node}</Fragment>);
}
