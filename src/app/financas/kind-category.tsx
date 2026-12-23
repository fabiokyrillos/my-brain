"use client";

import { useEffect, useRef, useState } from "react";
import { lineClass } from "@/components/fields";
import { NOBODY } from "@/lib/finance";
import { NONE, NO_SUBCATEGORY, type Subcategory } from "@/lib/subcategories";
import type { MoneyKind } from "@/lib/vocab";

type Option = { id: string; name: string; subcategories: Subcategory[] };

const GROUPS = { expense: "Despesas", income: "Receitas" } as const;
const EVERY = { "": "Todas as categorias", expense: "Todas as de despesa", income: "Todas as de receita" } as const;

/**
 * The filters that depend on each other: a kind, the categories of that kind, the subcategories of the one chosen, and who
 * paid, which only an income has. What is of another one goes back to "all" with the change of what it is of, so the `LiveForm` around them sends all at once; and
 * the incomes with no payer are of "Receitas". `payer` and `payers`: as the address writes them.
 */
export function KindAndCategory({
  kind,
  category,
  subcategory,
  payer,
  options,
  payers,
}: {
  kind: MoneyKind | null;
  category: string | null;
  subcategory: string | null;
  payer: string | null;
  options: Record<MoneyKind, Option[]>;
  payers: { value: string; label: string }[];
}) {
  const saved = { kind: kind ?? "", category: category ?? "", subcategory: subcategory ?? "", payer: payer ?? "" } as const;
  const [chosen, setChosen] = useState<{ kind: MoneyKind | ""; category: string; subcategory: string; payer: string }>(saved);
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
    const clear = () => setChosen({ kind: "", category: "", subcategory: "", payer: "" });
    form?.addEventListener("reset", clear);
    return () => form?.removeEventListener("reset", clear);
  }, []);

  /** The category, and its subcategory, still there when only one kind is asked for. */
  const kept = (next: MoneyKind | "", { category, subcategory }: typeof chosen) => (next && !options[next].some((o) => o.id === category) ? { category: "", subcategory: "" } : { category, subcategory });
  const within = [...options.expense, ...options.income].find((o) => o.id === chosen.category)?.subcategories ?? [];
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
          setChosen((c) => ({ kind: next, ...kept(next, c), payer: next === "expense" || (!next && c.payer === NOBODY) ? "" : c.payer }));
        }}
        className={lineClass}
      >
        <option value="">Despesas e receitas</option>
        {(["expense", "income"] as const).map((k) => (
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
              return { kind: of, ...kept(of, c), payer: next };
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
      <select name="categoria" aria-label="Categoria" value={chosen.category} onChange={(e) => setChosen((c) => ({ ...c, category: e.target.value, subcategory: "" }))} className={lineClass}>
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
      {within.length > 0 ? (
        <select name="subcategoria" aria-label="Subcategoria" value={chosen.subcategory} onChange={(e) => setChosen((c) => ({ ...c, subcategory: e.target.value }))} className={lineClass}>
          <option value="">Subcategoria: todas</option>
          {[...within, { ...NONE, name: NO_SUBCATEGORY }].map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      ) : null}
    </>
  );
}
