"use client";

import { useEffect, useRef, useState } from "react";
import { inputClass } from "@/components/fields";
import type { MoneyKind } from "@/lib/vocab";

type Option = { id: string; name: string };

const GROUPS = { expense: "Despesas", income: "Receitas" } as const;
const EVERY = { "": "Todas as categorias", expense: "Todas as de despesa", income: "Todas as de receita" } as const;

/**
 * The two filters that depend on each other: a kind, and the categories of that kind. A category of another kind goes
 * back to "all" with the kind's own change, so the `LiveForm` around them sends both at once.
 */
export function KindAndCategory({ kind, category, options }: { kind: MoneyKind | null; category: string | null; options: Record<MoneyKind, Option[]> }) {
  const saved = { kind: kind ?? "", category: category ?? "" } as const;
  const [chosen, setChosen] = useState<{ kind: MoneyKind | ""; category: string }>(saved);
  // The address changes by other ways too ("Voltar", a category pressed in "Por categoria").
  const shown = `${saved.kind} ${saved.category}`;
  const [before, setBefore] = useState(shown);
  if (before !== shown) {
    setBefore(shown);
    setChosen(saved);
  }
  const first = useRef<HTMLSelectElement>(null);
  useEffect(() => {
    const form = first.current?.form;
    const clear = () => setChosen({ kind: "", category: "" });
    form?.addEventListener("reset", clear);
    return () => form?.removeEventListener("reset", clear);
  }, []);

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
          setChosen((c) => ({ kind: next, category: next && !options[next].some((o) => o.id === c.category) ? "" : c.category }));
        }}
        className={inputClass}
      >
        <option value="">Despesas e receitas</option>
        <option value="expense">{GROUPS.expense}</option>
        <option value="income">{GROUPS.income}</option>
      </select>
      <select name="categoria" aria-label="Categoria" value={chosen.category} onChange={(e) => setChosen((c) => ({ ...c, category: e.target.value }))} className={inputClass}>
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
