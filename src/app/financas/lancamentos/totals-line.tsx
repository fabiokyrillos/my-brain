/**
 * What a list adds up to, on a computer, in one line: each kind with its amount and in how many, and how many there are in
 * all. A screen reader has each with its whole name, as the figures of a phone are. `beside`: the control of what is still to
 * come stands at its end, where there is room for both (`list.tsx`).
 */
export const TotalsLine = ({ figures, count, beside }: { figures: { name: string; label: string; value: string; tone: string; note: string; short: string }[]; count: string; beside: boolean }) => (
  <section aria-label="Total" className={`flex min-h-control flex-wrap items-baseline gap-x-6 gap-y-1 content-center phone:hidden ${beside ? "wide:pr-38 broad:pr-56" : ""}`}>
    {figures.map((f) => (
      <p key={f.name} className="flex flex-wrap items-baseline gap-x-1.5 text-label text-muted">
        <span aria-hidden>{f.name}</span>
        <span className="sr-only">{f.label}: </span>
        <strong className={`text-title-2 font-bold whitespace-nowrap tabular-nums ${f.tone || "text-ink"}`}>{f.value}</strong>
        <span aria-hidden>{f.short}</span>
        <span className="sr-only">, {f.note}</span>
      </p>
    ))}
    <p className="text-label text-muted">{count}</p>
  </section>
);
