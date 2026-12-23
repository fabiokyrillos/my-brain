"use client";

import { monthId } from "@/lib/explore";
import type { Category, Details, Transaction } from "@/lib/finance";
import { editTransaction } from "../edit-transaction";
import { Transactions } from "../transactions";

/**
 * The transactions by month, the newest first; each opens its dialog. The dialogs are made in the browser: there may be
 * five hundred lines, and all have the same choices.
 */
export function MonthList({ months, extra, categories, payer }: { months: { month: string; title: string; rows: Transaction[] }[]; extra: Record<string, Details>; categories: Category[]; payer: boolean }) {
  return (
    <div className="flex flex-col gap-4">
      {months.map(({ month, title, rows }, i) => (
        <section key={month} aria-labelledby={monthId(month)}>
          <h3 id={monthId(month)} tabIndex={-1} className="scroll-mt-4 py-1 text-label text-muted first-letter:uppercase">
            {title}
          </h3>
          <Transactions rows={rows.map((t) => ({ ...t, edit: editTransaction(t, categories, extra[t.id]) }))} payer={payer} heads={i === 0} />
        </section>
      ))}
    </div>
  );
}
