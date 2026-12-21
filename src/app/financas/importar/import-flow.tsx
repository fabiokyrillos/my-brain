"use client";

import Link from "next/link";
import { useActionState, useState, useTransition } from "react";
import { formatMoney, monthLabel, shiftMonth, shortDate } from "@/lib/finance";
import { inputClass } from "@/components/fields";
import {
  applyStatement,
  previewStatement,
  type ApplyResult,
  type Preview,
  type PreviewRow,
  type PreviewState,
} from "./actions";

type Option = { id: string; name: string };
const initial: PreviewState = { error: null, preview: null };

/** Choose the file, see the preview, confirm. Nothing is written before "Importar". */
export function ImportFlow({ categories }: { categories: Option[] }) {
  const [state, action, pending] = useActionState(previewStatement, initial);
  return (
    <div className="flex flex-col gap-4">
      <form action={action} className="flex flex-col gap-2">
        <input
          type="file"
          name="file"
          accept=".csv,text/csv"
          required
          aria-label="Arquivo da fatura (.csv)"
          className="w-full min-w-0 text-sm file:mr-3 file:rounded-md file:border file:border-neutral-300 file:bg-white file:px-3 file:py-1.5"
        />
        <button
          type="submit"
          disabled={pending}
          className="self-start rounded-md bg-neutral-900 px-4 py-1.5 text-white disabled:opacity-60"
        >
          {pending ? "Lendo…" : "Ver prévia"}
        </button>
        {state.error ? (
          <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
            {state.error}
          </p>
        ) : null}
      </form>
      {/* A new preview starts from its own defaults. */}
      {state.preview ? <PreviewView key={state.preview.issued} preview={state.preview} categories={categories} /> : null}
    </div>
  );
}

const lastMonth = (r: PreviewRow) => monthLabel(shiftMonth(r.occurredOn.slice(0, 7), (r.installments ?? 1) - 1));

function PreviewView({ preview, categories }: { preview: Preview; categories: Option[] }) {
  const launchable = [...preview.toLaunch, ...preview.duplicates, ...preview.earlierMissing];
  const [ticked, setTicked] = useState(() => new Set(preview.toLaunch.map((r) => r.line)));
  const [category, setCategory] = useState(
    () => new Map(launchable.map((r) => [r.line, r.categoryId ?? ""])),
  );
  const [result, setResult] = useState<ApplyResult | null>(null);
  const [saving, startSaving] = useTransition();

  const chosen = launchable.filter((r) => ticked.has(r.line));
  const uncategorised = chosen.filter((r) => !category.get(r.line)).length;
  // Display only: the ticked rows' sum, in cents.
  const sum = chosen.reduce((s, r) => s + r.cents, 0) / 100;
  const earlier = new Set(preview.earlierMissing.map((r) => r.line));

  const toggle = (line: number) =>
    setTicked((t) => {
      const next = new Set(t);
      if (next.has(line)) next.delete(line);
      else next.add(line);
      return next;
    });

  const confirm = () =>
    startSaving(async () => {
      const rows = chosen.map((r) => ({
        occurred_on: r.occurredOn,
        description: r.description,
        amount: r.amount,
        category_id: category.get(r.line) ?? "",
        // Instalment 1 of N, or "Lançar a compra inteira": the whole purchase, every month from its date.
        installments: r.installments && (earlier.has(r.line) || r.installmentNumber === 1) ? r.installments : null,
        card_last4: r.cardLast4,
        statement_text: r.statementText || null,
      }));
      setResult(
        await applyStatement({ bank: preview.bank, invoiceDueOn: preview.invoiceDueOn, fileName: preview.fileName, rows }),
      );
    });

  if (result && "count" in result) {
    return (
      <div className="flex flex-col gap-2 rounded-lg border border-green-300 bg-green-50 px-3 py-3 text-sm">
        <p>
          Importação feita: {result.count} {result.count === 1 ? "lançamento gravado" : "lançamentos gravados"}.
        </p>
        <Link href={`/financas?mes=${result.month}`} className="underline">
          Ver {monthLabel(result.month)}
        </Link>
      </div>
    );
  }

  const select = (r: PreviewRow) => (
    <select
      value={category.get(r.line) ?? ""}
      onChange={(e) => setCategory((m) => new Map(m).set(r.line, e.target.value))}
      aria-label="Categoria"
      className={`${inputClass} text-sm ${category.get(r.line) ? "" : "border-amber-500"}`}
    >
      <option value="">{r.category ? `Sem categoria (“${r.category}” não existe)` : "Escolha a categoria"}</option>
      {categories.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
        </option>
      ))}
    </select>
  );

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-col gap-1 text-sm">
        <p>
          <strong>{preview.bank}</strong> · vence em {shortDate(preview.invoiceDueOn)} de {preview.invoiceDueOn.slice(0, 4)} ·{" "}
          {preview.rowCount} {preview.rowCount === 1 ? "linha" : "linhas"} no arquivo
        </p>
        {preview.importedBefore ? (
          <p className="rounded-md bg-amber-50 px-3 py-2 text-amber-900">
            Esta fatura já foi importada antes, em {preview.importedBefore}.
          </p>
        ) : null}
      </section>

      <Group title="Para lançar" empty="Nada novo nesta fatura." rows={preview.toLaunch}>
        {(r) => (
          <Tickable r={r} on={ticked.has(r.line)} toggle={toggle} select={select(r)}>
            {r.installments ? (
              <span className="text-xs text-neutral-600">
                em {r.installments} vezes, até {lastMonth(r)}
              </span>
            ) : null}
          </Tickable>
        )}
      </Group>

      <Group title="Parece já lançado" rows={preview.duplicates}>
        {(r) => (
          <Tickable r={r} on={ticked.has(r.line)} toggle={toggle} select={select(r)}>
            {r.match ? (
              <span className="text-xs text-neutral-600">
                Já existe: {shortDate(r.match.on)} · {r.match.description} ·{" "}
                <span className="whitespace-nowrap">{formatMoney(r.match.amount)}</span>
              </span>
            ) : null}
          </Tickable>
        )}
      </Group>

      {preview.earlierFound.length + preview.earlierMissing.length > 0 ? (
        <section className="flex flex-col gap-2">
          <h2 className="font-medium">Parcelas de compras anteriores</h2>
          <ul className="flex flex-col gap-2">
            {preview.earlierMissing.map((r) => (
              <li key={r.line} className="flex flex-col gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm">
                <Line r={r} />
                <p className="text-amber-900">
                  Parcela {r.installmentNumber} de {r.installments}: esta compra não está nos registros.
                </p>
                <label className="flex items-start gap-2">
                  <input type="checkbox" checked={ticked.has(r.line)} onChange={() => toggle(r.line)} className="mt-1" />
                  <span>
                    Lançar a compra inteira ({r.installments} vezes desde {shortDate(r.occurredOn)} de {r.occurredOn.slice(0, 4)})
                  </span>
                </label>
                {ticked.has(r.line) ? select(r) : null}
              </li>
            ))}
            {preview.earlierFound.map((r) => (
              <li key={r.line} className="flex justify-between gap-3 px-1 text-xs text-neutral-500">
                <span className="min-w-0 break-words">
                  {shortDate(r.occurredOn)} · {r.description} · parcela {r.installmentNumber} de {r.installments}, já lançada
                </span>
                <span className="shrink-0 whitespace-nowrap tabular-nums">{formatMoney(r.cents / 100)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {preview.ignored.length > 0 ? (
        <details className="rounded-lg border border-neutral-200 text-sm">
          <summary className="cursor-pointer px-3 py-2 font-medium">Ignorados ({preview.ignored.length})</summary>
          <ul className="flex flex-col gap-1 px-3 pb-3">
            {preview.ignored.map((r) => (
              <li key={r.line} className="flex justify-between gap-3 text-neutral-600">
                <span className="min-w-0 break-words">
                  {shortDate(r.occurredOn)} · {r.description || r.statementText || "—"}
                  <span className="text-xs text-neutral-500">
                    {" "}
                    · {r.credit ? "crédito, não importado" : r.reason || "ignorado"}
                  </span>
                </span>
                <span className="shrink-0 whitespace-nowrap tabular-nums">{formatMoney(r.cents / 100)}</span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      <div className="sticky bottom-0 flex flex-col gap-2 border-t border-neutral-200 bg-white py-3 text-sm">
        <p>
          {chosen.length} {chosen.length === 1 ? "linha marcada" : "linhas marcadas"} ·{" "}
          <span className="font-medium tabular-nums">{formatMoney(sum)}</span>
        </p>
        {uncategorised > 0 ? (
          <p className="text-amber-900">
            Escolha a categoria de {uncategorised} {uncategorised === 1 ? "linha marcada" : "linhas marcadas"}.
          </p>
        ) : null}
        {result && "error" in result ? (
          <p role="alert" className="text-red-800">
            {result.error}
          </p>
        ) : null}
        <button
          type="button"
          onClick={confirm}
          disabled={saving || chosen.length === 0 || uncategorised > 0}
          className="self-start rounded-md bg-neutral-900 px-4 py-1.5 text-white disabled:opacity-60"
        >
          {saving ? "Importando…" : "Importar"}
        </button>
      </div>
    </div>
  );
}

function Group({
  title,
  empty,
  rows,
  children,
}: {
  title: string;
  empty?: string;
  rows: PreviewRow[];
  children: (r: PreviewRow) => React.ReactNode;
}) {
  if (rows.length === 0 && !empty) return null;
  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-medium">
        {title} ({rows.length})
      </h2>
      {rows.length === 0 ? <p className="text-sm text-neutral-500">{empty}</p> : null}
      <ul className="flex flex-col gap-2">{rows.map(children)}</ul>
    </section>
  );
}

function Line({ r }: { r: PreviewRow }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="flex min-w-0 flex-col">
        <span className="text-xs text-neutral-500">
          {shortDate(r.occurredOn)}
          {r.cardLast4 ? ` · final ${r.cardLast4}` : ""}
        </span>
        <span className="break-words">{r.description}</span>
      </span>
      <span className="shrink-0 whitespace-nowrap tabular-nums">{formatMoney(r.cents / 100)}</span>
    </div>
  );
}

function Tickable({
  r,
  on,
  toggle,
  select,
  children,
}: {
  r: PreviewRow;
  on: boolean;
  toggle: (line: number) => void;
  select: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <li className={`flex flex-col gap-2 rounded-lg border px-3 py-2 text-sm ${on ? "border-neutral-300" : "border-neutral-200 text-neutral-500"}`}>
      <label className="flex items-start gap-2">
        <input type="checkbox" checked={on} onChange={() => toggle(r.line)} className="mt-1" aria-label={`Lançar ${r.description}`} />
        <span className="min-w-0 flex-1">
          <Line r={r} />
        </span>
      </label>
      {children}
      {on ? select : null}
    </li>
  );
}
