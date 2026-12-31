import { counted } from "@/lib/text";
import { VISIBILITIES } from "@/lib/vocab";
import { Icon } from "./icons";

const LOOKS = {
  /** What matters: a rating, what is left to do. */
  strong: "bg-sunken px-2 font-semibold",
  /** The one in use, among several alike. */
  here: "bg-night px-2 text-on-night",
  /** How many things wait, at the head of what holds them. */
  count: "bg-night px-2 font-semibold text-on-night",
  /** The rest, without a ground of its own. */
  quiet: "px-1.5 text-muted",
  /** The same among other small words, on any ground: only its line. In two lines where one does not fit. */
  line: "max-w-full border border-line px-2 text-muted",
  /** What is only foreseen. */
  forecast: "edge border-dashed border-forecast bg-forecast-tint px-2 text-forecast",
  /** What it stands beside lacks something. */
  warning: "bg-warning-tint px-2 text-warning",
  /** On night: how the month is, when it is well. */
  sun: "max-w-full bg-sun px-2 text-ink",
  /** On night: and when it is not, beside its octagon. */
  alarm: "max-w-full bg-card px-2 text-danger",
  /** A name among several. */
  name: "max-w-full bg-sunken px-2",
  /** The state of what stands out in a page: in two lines when the text is large. */
  ink: "max-w-full bg-night px-2 py-0.5 fit-label/6.5 text-on-night",
};

/**
 * What is only read: a rating at the right of a row, a name, a state. 24 px high, with the corners of a tag: nothing that
 * is pressed has them, and it is never a pill. Never a zero.
 */
export function Badge({ look = "strong", children }: { look?: keyof typeof LOOKS; children: React.ReactNode }) {
  return <span className={`inline-flex min-h-6 shrink-0 items-center gap-1.5 rounded-tag text-label ${["ink", "line", "sun", "alarm"].includes(look) ? "" : "whitespace-nowrap"} ${LOOKS[look]}`}>{look === "name" ? <span className="truncate">{children}</span> : children}</span>;
}

/** How many there are of something, over the corner of the control that leads to it. Never a zero. `night`: it stands on night; `sun`: on the night of the head of Hoje, where it is what is lit. */
export const Tally = ({ n, night = false, sun = false, className = "" }: { n: number; night?: boolean; sun?: boolean; className?: string }) =>
  n > 0 ? (
    <span aria-hidden className={`grid tally place-items-center rounded-full leading-none font-bold ${sun ? "bg-sun text-ink" : night ? "bg-on-night text-night" : "bg-night text-on-night"} ${className}`}>
      {n > 9 ? "9+" : n}
    </span>
  ) : null;

/** What is of the two, at the end of a line of a list where most is of one: two people, "Nosso" to a screen reader. */
export const Ours = () => (
  <span className="inline-flex shrink-0 text-muted">
    <Icon name="pair" size={16} />
    <span className="sr-only">{VISIBILITIES.household}</span>
  </span>
);

/** How many files a record has: a paperclip and the number. Nothing for none. */
export const FileCount = ({ n }: { n: number }) =>
  n > 0 ? (
    <span className="inline-flex shrink-0 items-center gap-1 text-muted">
      <Icon name="clip" size={14} />
      <span aria-hidden>{n}</span>
      <span className="sr-only">{counted(n, "anexo", "anexos")}</span>
    </span>
  ) : null;
