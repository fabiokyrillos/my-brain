"use client";

import { useState, useTransition } from "react";
import { AmountRow } from "@/components/amount-row";
import { Lost } from "@/components/lost";
import { WorkButton } from "@/components/submit-button";
import { launched } from "@/lib/bulk";
import { type Category, type TotalRow, formatMoney, shareText, yearRange } from "@/lib/finance";
import { listHref } from "@/lib/money-views";
import { yearCategories } from "./actions";

/** One category of a year: what was spent on it, and which part of all that was spent. */
export function CategoryRow({ name, total, items, spent, year, category }: { name: string; total: number; items: number; spent: number; year: number; category?: Category }) {
  const part = shareText(total, spent);
  return (
    <AmountRow
      name={name}
      href={category && listHref(yearRange(year), { kind: "expense", category })}
      amount={formatMoney(total)}
      value={total}
      whole={spent}
      under={[part && `${part} do gasto`, launched(items)].filter(Boolean).join(" · ")}
    />
  );
}

/** The categories after the first ones (`seen`), read when they are asked for, and then in place. */
export function OtherCategories({ year, spent, seen, categories }: { year: number; spent: number; seen: string[]; categories: Category[] }) {
  const [rows, setRows] = useState<TotalRow[] | null>(null);
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  const read = () =>
    start(async () => {
      const all = await yearCategories(year).catch(() => null);
      setFailed(!all);
      if (!all) return;
      setRows(all.filter((r) => !seen.includes(r.label)));
      setOpen(true);
    });
  if (failed) return <Lost quiet what="Não consegui ler as outras categorias agora." pending={pending} onRetry={read} />;
  return (
    <div className="flex flex-col items-start gap-1">
      <WorkButton kind="tonal" pending={pending} expanded={open} onClick={() => (rows ? setOpen(!open) : read())}>
        {open ? "Ver menos" : "Ver as outras categorias"}
      </WorkButton>
      {open && rows ? (
        rows.length > 0 ? (
          <ul aria-label="As outras categorias" className="w-full">
            {rows.map((r) => (
              <CategoryRow key={r.label} name={r.label} total={r.total} items={r.items} spent={spent} year={year} category={categories.find((c) => c.kind === "expense" && c.name === r.label)} />
            ))}
          </ul>
        ) : (
          <p className="text-meta text-muted">Não houve gasto em nenhuma outra.</p>
        )
      ) : null}
    </div>
  );
}
