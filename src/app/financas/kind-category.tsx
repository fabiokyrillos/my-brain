"use client";

import { useEffect, useRef, useState } from "react";
import { lineClass } from "@/components/fields";
import { NOBODY } from "@/lib/finance";
import type { MoneyKind } from "@/lib/vocab";

type Option = { id: string; name: string };

const GROUPS = { expense: "Despesas", income: "Receitas" } as const;
const EVERY = { "": "Todas as categorias", expense: "Todas as de despesa", income: "Todas as de receita" } as const;

/**
 * The filters that depend on each other: a kind, the categories of that kind, and who paid, which only an income has. What
 * is of another kind goes back to "all" with the kind's own change, so the `LiveForm` around them sends all at once; and
 * the incomes with no payer are of "Receitas". `payer` and `payers`: as the address writes them. `one`: always one kind,
 * never both.
 */
export function KindAndCategory({
  kind,
  category,
  payer,
  options,
  payers,
  one = false,
}: {
  kind: MoneyKind | null;
  category: string | null;
  payer: string | null;
  options: Record<MoneyKind, Option[]>;
  payers: { value: string; label: string }[];
  one?: boolean;
}) {
  const saved = { kind: kind ?? "", category: category ?? "", payer: payer ?? "" } as const;
  const [chosen, setChosen] = useState<{ kind: MoneyKind | ""; category: string; payer: string }>(saved);
  // The address changes by other ways too ("Voltar", a category pressed in "Por categoria").
  const shown = JSON.stringify(saved);
  const [before, setBefore] = useState(shown);
  if (before !== shown) {
    setBefore(shown);
    setChosen(saved);
  }
  const first = useRef<HTMLSelectElement>(null);
  useEffect(() => {
    const form = first.current?.form;
    const clear = () => setChosen({ kind: "", category: "", payer: "" });
    form?.addEventListener("reset", clear);
    return () => form?.removeEventListener("reset", clear);
  }, []);

  /** The category that is still there when only one kind is asked for. */
  const kept = (next: MoneyKind | "", id: string) => (next && !options[next].some((o) => o.id === id) ? "" : id);
  const list = (k: MoneyKind) =>
    options[k].map((c) => (
      <option key={c.id} value={c.id}>
        {c.name}
      </option>
    ));

  return (
    <>
      <select
        ref={first}
        name="tipo"
        aria-label="Tipo"
        value={chosen.kind}
        onChange={(e) => {
          const next = e.target.value as MoneyKind | "";
          // With "Sem pagador" the kind is "Receitas": another kind lets go of it.
          setChosen((c) => ({ kind: next, category: kept(next, c.category), payer: next === "expense" || (!next && c.payer === NOBODY) ? "" : c.payer }));
        }}
        className={lineClass}
      >
        {one ? null : <option value="">Despesas e receitas</option>}
        {(one ? (["income", "expense"] as const) : (["expense", "income"] as const)).map((k) => (
          <option key={k} value={k}>
            {GROUPS[k]}
          </option>
        ))}
      </select>
      {chosen.kind === "expense" ? null : (
        <select
          name="de"
          aria-label="De quem"
          value={chosen.payer}
          onChange={(e) => {
            const next = e.target.value;
            setChosen((c) => {
              const of = next === NOBODY ? "income" : c.kind;
              return { kind: of, category: kept(of, c.category), payer: next };
            });
          }}
          className={lineClass}
        >
          <option value="">De quem: todos</option>
          {payers.map((p) => (
            <option key={p.label} value={p.value}>
              {p.label}
            </option>
          ))}
        </select>
      )}
      <select name="categoria" aria-label="Categoria" value={chosen.category} onChange={(e) => setChosen((c) => ({ ...c, category: e.target.value }))} className={lineClass}>
        <option value="">{EVERY[chosen.kind]}</option>
        {chosen.kind ? (
          list(chosen.kind)
        ) : (
          <>
            <optgroup label={GROUPS.expense}>{list("expense")}</optgroup>
            <optgroup label={GROUPS.income}>{list("income")}</optgroup>
          </>
        )}
      </select>
    </>
  );
}
