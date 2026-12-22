import { formatMoney, monthLabel, type TotalRow } from "@/lib/finance";

/** One line per month with its amount: what is already committed. `wide`: in two columns on a computer. */
export function MonthAmounts({ months, wide = false }: { months: TotalRow[]; wide?: boolean }) {
  return (
    <ul
      style={{ "--half": Math.ceil(months.length / 2) } as React.CSSProperties}
      className={`divide-y divide-line ${wide ? "wide:grid wide:grid-flow-col wide:grid-rows-[repeat(var(--half),auto)] wide:gap-x-10" : ""}`}
    >
      {months.map((m) => (
        <li key={m.label} className="flex min-h-11 flex-wrap items-center justify-between gap-x-3">
          <span className="first-letter:uppercase">{monthLabel(m.label)}</span>
          <span className="font-bold whitespace-nowrap">{formatMoney(m.total)}</span>
        </li>
      ))}
    </ul>
  );
}
