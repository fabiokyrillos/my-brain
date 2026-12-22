/** The words of a moment, as every size of its paper shows them. `by`: its signature. */
export type PaperWords = { id: string; title: string; body: string | null; full: string; short: string; by: string | null };

const title = "font-display wrap-anywhere hyphens-auto text-ink [hyphenate-limit-chars:8_3_3]";
const SIZES = {
  /** One of a month. */
  small: { paper: "rounded-card p-4", title: `${title} text-heading font-extrabold`, text: "text-paper", tilt: 0.6 },
  /** The one of "Para lembrar". */
  large: { paper: "rounded-block p-6", title: `${title} text-paper-title`, text: "text-paper-large", tilt: -1.2 },
  /** The one on the screen, in "Rever o ano": what does not fit scrolls inside it. */
  full: { paper: "max-h-full overflow-y-auto overscroll-contain rounded-block p-6 focus-visible:outline-ink!", title: `${title} text-paper-title-full`, text: "text-paper-full", tilt: -1.5 },
};

/** How much of its tilt a paper keeps: the taller it is, the less, as at its ends the tilt would be wider than the margin of a phone. */
const leaning = (body: string | null) => (body ? Math.min(1, 400 / Math.max(body.length, body.split("\n").length * 30)) : 1);

/**
 * A moment on a paper, like the one that goes into the jar at home: yellow, a little tilted, with a soft shadow, whole and
 * signed. `position`: in its list, which leans one to each side. `children`: what stands at its foot.
 */
export function Paper({ size, words, position = 0, className = "", ref, children }: { size: keyof typeof SIZES; words: PaperWords; position?: number; className?: string; ref?: React.Ref<HTMLElement>; children?: React.ReactNode }) {
  const look = SIZES[size];
  const tilt = look.tilt * (size === "small" && position % 2 === 0 ? -1 : 1) * leaning(words.body);
  return (
    <article ref={ref} style={{ rotate: `${tilt.toFixed(3)}deg` }} className={`flex w-full min-w-0 flex-col gap-2 bg-note text-ink shadow-paper ${look.paper} ${className}`}>
      <p className="text-label text-muted">{size === "small" ? words.short : words.full}</p>
      <h3 className={look.title}>{words.title}</h3>
      {words.body ? <p className={`whitespace-pre-wrap wrap-anywhere ${look.text}`}>{words.body}</p> : null}
      {words.by ? <p className={`self-end text-right wrap-anywhere italic ${look.text}`}>{words.by}</p> : null}
      {children}
    </article>
  );
}
