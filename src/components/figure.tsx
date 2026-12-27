import { type Ground, Surface } from "./surface";

/** On a computer the last two are smaller: they are among others there (globals.css). */
const MOST = { xl: "3rem", l: "var(--figure-l)", m: "var(--figure-m)" };
type Size = keyof typeof MOST;

/**
 * The size of a figure that stays in one line inside the `@container` it is in, whatever its length and the size of the
 * text: `most`, or as large as its room lets it be. A character of these figures takes 0.56 of their size, counted here as 0.58.
 */
export const fitted = (value: string, most: string) => ({ fontSize: `min(${most}, ${Math.floor(1000 / (value.length * 0.58)) / 10}cqw)` });

/** Green is for money that came in: a zero, or an amount that went back, is plain ink. */
export const cameIn = (value: number) => (value > 0 ? "text-positive" : "");

export type FigureOf = {
  /** What it is, over it. None where the heading of its block says it. */
  label?: string;
  /** What a screen reader is told in the place of that, when the page says less. */
  said?: string;
  /** A `Badge` after that. */
  state?: React.ReactNode;
  /** The badge stands at the end of the line, and the name takes two lines beside it before it goes under. */
  apart?: boolean;
  /** As the server gave it, or a function of `src/lib`: nothing is added up here. */
  value: string;
  size?: Size;
  /** The longest of those beside it, when all are to be of one size. */
  like?: string;
  tone?: string;
  /** An icon before it, 28 px. */
  mark?: React.ReactNode;
  /** After it, in its line: what it is of, or a chip. */
  beside?: React.ReactNode;
  /** Under it: what it is made of. */
  note?: React.ReactNode;
  /** Its name and its value in one line where both fit, and what is under it from one side to the other. For one with no `state`, `mark` or `note`. */
  inline?: boolean;
  /** A screen reader hears its name and its value as one: "Falta na conta em agosto: R$ 10,00". */
  asOne?: boolean;
};

/**
 * A figure that stands out, drawn in one way only: what it is, the value in one line, and what is said of it. `as`: a
 * `term` of a `Figures` or of another `<dl>`; a `heading`, when it names its block; `words`, alone. `on`: a ground of its own.
 * It is as wide as its place, never as its words: in a line that shares its room, it is given a width.
 */
export function Figure({ label, said, state, apart = false, value, size = "l", like = value, tone = "", mark, beside, note, inline = false, asOne = false, as = "term", on = "ground", className = "", children }: FigureOf & { as?: "term" | "heading" | "words"; on?: Ground; className?: string; children?: React.ReactNode }) {
  const [Label, Line] = ({ term: ["dt", "dd"], heading: ["h2", "p"], words: ["p", "p"] } as const)[as];
  const { fontSize } = fitted(like, MOST[size]);
  const name = label ? <Label aria-label={asOne ? `${label}: ${value}` : undefined} className={`${apart && state ? "min-w-0 flex-1 basis-36" : ""} font-sans text-overline wrap-anywhere hyphens-auto text-muted uppercase`}>{said ? <><span aria-hidden>{label}</span><span className="sr-only">{said}</span></> : label}</Label> : null;
  return (
    <Surface on={on} data-figure={size} className={`@container flex min-w-0 ${inline ? "flex-wrap items-baseline justify-between gap-x-3" : "flex-col gap-0.5"} ${className}`}>
      {state ? (
        <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 ${apart ? "min-h-6" : ""}`}>
          {name}
          {state}
        </div>
      ) : (
        name
      )}
      <Line className={`flex flex-wrap gap-x-3 ${typeof beside === "string" ? "items-baseline" : "items-center"}`}>
        <span
          aria-hidden={asOne || undefined}
          // The mark is part of the line that the value must fit in.
          style={{ fontSize: mark ? `min(${MOST[size]}, (100cqw - 2.25rem) / ${like.length * 0.58})` : fontSize }}
          className={`flex items-center gap-2 font-display leading-[1.125] whitespace-nowrap ${size === "m" ? "font-bold" : "font-extrabold"} ${tone}`}
        >
          {mark}
          {value}
        </span>
        {typeof beside === "string" ? <span className="text-label text-muted">{beside}</span> : beside}
      </Line>
      {note ? <Line className="text-meta text-muted">{note}</Line> : null}
      {children}
    </Surface>
  );
}

/** Figures side by side where there is room for them, all of the size that the longest can have. */
export function Figures({ figures, size, className = "" }: { figures: FigureOf[]; size?: Size; className?: string }) {
  const like = figures.reduce((a, f) => (f.value.length > a.length ? f.value : a), "");
  return (
    <dl className={`grid grid-cols-[repeat(auto-fit,minmax(min(100%,7rem),1fr))] items-end gap-x-4 gap-y-3 ${className}`}>
      {figures.map((f) => (
        <Figure key={f.label ?? f.value} {...f} size={size} like={like} />
      ))}
    </dl>
  );
}

/** The figures of what is chosen, above all that follows them. `label`: what they are, to a screen reader. */
export const Totals = ({ figures, label = "Total" }: { figures: FigureOf[]; label?: string }) =>
  figures.length === 0 ? null : (
    <Surface as="section" aria-label={label}>
      <Figures figures={figures} />
    </Surface>
  );
