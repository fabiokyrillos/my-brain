/**
 * The size of a figure that stays in one line inside the `@container` it is in, whatever its length and the size of the
 * text: `most`, in rem, or as large as its room lets it be. A character of these figures takes 0.56 of their size, counted here as 0.58.
 */
export const fitted = (value: string, most: number) => ({ fontSize: `min(${most}rem, ${Math.floor(1000 / (value.length * 0.58)) / 10}cqw)` });

export function Tile({ label, value, tone = "", className = "" }: { label: string; value: string; tone?: string; className?: string }) {
  return (
    <div className={`@container min-w-0 rounded-card bg-white p-3 ${className}`}>
      <dt className="text-label wrap-anywhere hyphens-auto text-muted">{label}</dt>
      <dd style={fitted(value, 1.25)} className={`font-display text-heading whitespace-nowrap ${tone}`}>
        {value}
      </dd>
    </div>
  );
}

/** The figures that a list or a chart opens with; two stand side by side where both fit. */
export const Figures = ({ children }: { children: React.ReactNode }) => (
  <dl className="@container grid grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))] gap-x-8 gap-y-3 pb-1">{children}</dl>
);

/** What an amount is, the amount, and `beside` it what it is made of; `children`: a link about it, under both. It is never cut: a long one is smaller where there is little room. */
export function Figure({ label, value, tone = "", beside, children }: { label: string; value: string; tone?: string; beside: string; children?: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-label text-muted">{label}</dt>
      <dd className="flex flex-wrap items-baseline gap-x-3">
        <span className={`font-display leading-[1.1] font-extrabold whitespace-nowrap ${value.length > 12 ? "text-[min(2.5rem,9.5cqw)]" : "text-[min(2.5rem,13cqw)]"} ${tone}`}>{value}</span>
        <span className="text-label text-muted">{beside}</span>
      </dd>
      {children ? <dd>{children}</dd> : null}
    </div>
  );
}

/**
 * The figures of what is chosen, above all that follows them: one, or two side by side, each in one line whatever its
 * length, with what it is made of under it. `label`: what they are, to a screen reader.
 */
export function Totals({ figures, label = "Total" }: { figures: SideFigure[]; label?: string }) {
  if (figures.length === 0) return null;
  return (
    <section aria-label={label} className="rounded-block bg-surface p-4">
      <Beside figures={figures} />
    </section>
  );
}

type SideFigure = { label: string; value: string; tone?: string; beside: string };

/** The same figures with no ground of their own, for a dialog. Side by side, they are of one size: that of the longest, `most` rem. */
export function Beside({ figures, most = 2.5 }: { figures: SideFigure[]; most?: number }) {
  const longest = figures.reduce((a, f) => (f.value.length > a.length ? f.value : a), "");
  return (
    <dl className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,7rem),1fr))] items-end gap-x-4 gap-y-3">
      {figures.map((f) => (
        <div key={f.label} className="@container min-w-0">
          <dt className="text-label text-muted">{f.label}</dt>
          <dd style={fitted(longest, most)} className={`${figure} ${f.tone ?? ""}`}>{f.value}</dd>
          <dd className="text-label text-muted">{f.beside}</dd>
        </div>
      ))}
    </dl>
  );
}

export const figure = "font-display leading-[1.1] font-extrabold whitespace-nowrap";
