import { counted } from "@/lib/text";
import { Icon } from "./icons";

const LOOKS = {
  /** What matters: a rating, what is left to do. */
  strong: "h-7 bg-white px-2.5 font-bold",
  /** The same on a card, which is white. */
  card: "h-7 bg-surface px-2.5 font-bold",
  /** The one in use, among several alike. */
  accent: "h-7 bg-accent px-2.5 font-bold",
  /** The rest, without a ground of its own. */
  quiet: "h-7 px-1.5 text-muted",
  /** The same among other small words, on any ground: only its line. */
  line: "h-6 border border-control px-2",
  /** A name among several, a little taller. */
  name: "h-8 max-w-full bg-white px-3",
  /** The state of what stands out in a page: in two lines when the text is large. */
  ink: "min-h-8 max-w-full bg-ink px-3 py-1 text-[min(0.875rem,6.5vw)]! text-white",
};

/** A small pill that is only read: a count or a rating at the right of a row, a name, a state. Never a zero. */
export function Badge({ look = "strong", children }: { look?: keyof typeof LOOKS; children: React.ReactNode }) {
  return <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full text-label ${look === "ink" ? "" : "whitespace-nowrap"} ${LOOKS[look]}`}>{look === "name" ? <span className="truncate">{children}</span> : children}</span>;
}

/** How many files a record has: a paperclip and the number. Nothing for none. */
export const FileCount = ({ n }: { n: number }) =>
  n > 0 ? (
    <span className="inline-flex shrink-0 items-center gap-1 text-muted">
      <Icon name="clip" size={14} />
      <span aria-hidden>{n}</span>
      <span className="sr-only">{counted(n, "anexo", "anexos")}</span>
    </span>
  ) : null;
