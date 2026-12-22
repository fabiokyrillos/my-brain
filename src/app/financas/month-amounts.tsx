import { Rows } from "@/components/block";
import { formatMoney, monthLabel, type TotalRow } from "@/lib/finance";

/** One line per month with its amount: what is already committed. */
export function MonthAmounts({ months }: { months: TotalRow[] }) {
  return (
    <Rows>
      {months.map((m) => (
        <li key={m.label} className="flex min-h-11 flex-wrap items-center justify-between gap-x-3">
          <span className="first-letter:uppercase">{monthLabel(m.label)}</span>
          <span className="font-bold whitespace-nowrap">{formatMoney(m.total)}</span>
        </li>
      ))}
    </Rows>
  );
}
