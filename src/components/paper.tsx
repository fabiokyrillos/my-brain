/** The words of a moment, as every size of its paper shows them. `by`: its signature. */
export type PaperWords = { id: string; title: string; body: string | null; full: string; short: string; by: string | null };

const title = "font-display wrap-anywhere hyphens-auto text-ink [hyphenate-limit-chars:8_3_3]";
const SIZES = {
  /** One of a month. */
  small: { paper: "rounded-card p-4", title: `${title} text-title-2 font-extrabold`, text: "text-moment", tilt: 0.6 },
  /** The one of "Para lembrar". */
  large: { paper: "rounded-panel p-6", title: `${title} text-moment-title`, text: "text-moment-large", tilt: -1.2 },
  /** The one on the screen, in "Rever o ano": what does not fit scrolls inside it. */
  full: { paper: "max-h-full overflow-y-auto overscroll-contain rounded-panel p-6 focus-visible:outline-ink!", title: `${title} text-moment-title-full`, text: "text-moment-full", tilt: -1.5 },
};

/** How much of its tilt a paper keeps: the taller it is, the less, as at its ends the tilt would be wider than the margin of a phone. */
const leaning = (body: string | null) => (body ? Math.min(1, 400 / Math.max(body.length, body.split("\n").length * 30)) : 1);

/**
 * A moment on a paper, like the one that goes into the jar at home: yellow, a little tilted, with a soft shadow, whole and
 * signed. `position`: in its list, which leans one to each side. `children`: what stands at its foot; `menu`: in its corner, at the end of the line of its day.
 */
export function Paper({ size, words, position = 0, className = "", ref, children, menu, "data-paper": mark }: { menu?: React.ReactNode; size: keyof typeof SIZES; words: PaperWords; position?: number; className?: string; ref?: React.Ref<HTMLElement>; children?: React.ReactNode; "data-paper"?: string }) {
  const look = SIZES[size];
  const tilt = look.tilt * (size === "small" && position % 2 === 0 ? -1 : 1) * leaning(words.body);
  return (
    <article ref={ref} data-on="paper" data-paper={mark} tabIndex={mark ? -1 : undefined} style={{ rotate: `${tilt.toFixed(3)}deg` }} className={`relative flex w-full min-w-0 flex-col gap-2 bg-note text-ink shadow-paper ${look.paper} ${className}`}>
      <p className={`text-label text-muted ${menu ? "phone:pr-9" : ""}`}>{size === "small" ? words.short : words.full}</p>
      <h3 className={look.title}>{words.title}</h3>
      {words.body ? <p className={`whitespace-pre-wrap wrap-anywhere ${look.text}`}>{words.body}</p> : null}
      {words.by ? <p className={`self-end text-right wrap-anywhere italic ${look.text}`}>{words.by}</p> : null}
      {children}
      {menu}
    </article>
  );
}

/** A paper folded in two, as it lies in the jar: a button that shows only its month. */
export function FoldedPaper({ month, position, onOpen, "data-paper": mark }: { month: string; position: number; onOpen: () => void; "data-paper": string }) {
  return (
    <button
      type="button"
      data-on="paper" data-paper={mark}
      aria-label={`Abrir um papel de ${month}`}
      onClick={onOpen}
      style={{ rotate: `${[-1.6, 1.2, 0.8, -1][position % 4]}deg` }}
      className="relative flex h-full min-h-26 w-full flex-col items-center justify-between gap-4 rounded-field bg-note px-3 py-3 text-center text-ink shadow-paper after:absolute after:inset-x-0 after:top-1/2 after:h-px after:bg-control"
    >
      <span className="font-extrabold wrap-anywhere first-letter:uppercase">{month}</span>
      <span className="text-meta text-muted">toque para abrir</span>
    </button>
  );
}
