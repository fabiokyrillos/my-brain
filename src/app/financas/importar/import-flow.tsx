"use client";

import { Block, DayMonth, Empty, Row, Rows } from "@/components/block";
import { Fold } from "@/components/disclosure";
import { Notice } from "@/components/notice";
import { ActionStrip } from "@/components/action-strip";
import { WorkButton } from "@/components/submit-button";
import { button } from "@/components/button";
import Link from "next/link";
import { Fragment, useActionState, useState, useTransition } from "react";
import { formatMoney, monthLabel, monthRange, shiftMonth, shortDate } from "@/lib/finance";
import { listHref } from "@/lib/money-views";
import { type Given, afterCategory, finals, givenBy, otherInvoice, tally } from "@/lib/statement";
import { counted } from "@/lib/text";
import { longDay } from "@/lib/time";
import { inputClass } from "@/components/fields";
import { SubcategoryField, type WithSubcategories } from "../subcategory-field";
import {
  applyStatement,
  previewStatement,
  type ApplyResult,
  type Preview,
  type PreviewRow,
  type PreviewState,
} from "./actions";

const initial: PreviewState = { error: null, preview: null };

/** Choose the file, see the preview, confirm. Nothing is written before "Importar". */
export function ImportFlow({ categories }: { categories: WithSubcategories[] }) {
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
          className="min-h-12 w-full min-w-0 rounded-field border border-control bg-card p-1.5 text-meta file:mr-3 file:min-h-9 file:rounded-full file:bg-sunken file:px-4 file:font-semibold"
        />
        {state.error ? (
          <Notice kind="danger" role="alert">
            {state.error}
          </Notice>
        ) : null}
        <WorkButton type="submit" kind={state.preview ? "secondary" : "primary"} pending={pending} waiting="Lendo…" className="self-start">
          Ver prévia
        </WorkButton>
      </form>
      {/* A new preview starts from its own defaults. */}
      {state.preview ? <PreviewView key={state.preview.issued} preview={state.preview} categories={categories} /> : null}
    </div>
  );
}

const lastMonth = (r: PreviewRow) => monthLabel(shiftMonth(r.occurredOn.slice(0, 7), (r.installments ?? 1) - 1));

function PreviewView({ preview, categories }: { preview: Preview; categories: WithSubcategories[] }) {
  const launchable = [...preview.toLaunch, ...preview.duplicates, ...preview.earlierMissing];
  const [ticked, setTicked] = useState(() => new Set(preview.toLaunch.map((r) => r.line)));
  const [category, setCategory] = useState(
    () => new Map(launchable.map((r) => [r.line, r.categoryId ?? ""])),
  );
  /** The subcategories chosen by hand, or taken away; a row with none here has what the file says. */
  const [byHand, setByHand] = useState<ReadonlyMap<number, Given>>(new Map());
  const [result, setResult] = useState<ApplyResult | null>(null);
  const [saving, startSaving] = useTransition();

  const chosen = launchable.filter((r) => ticked.has(r.line));
  const categoryOf = (r: PreviewRow) => categories.find((c) => c.id === category.get(r.line));
  /** A new one that has been made in the meantime is that one. */
  const subcategoryOf = (r: PreviewRow): Given => {
    const hand = byHand.get(r.line);
    return hand && !hand.fresh ? hand : givenBy(hand?.fresh ?? r.subcategory, categoryOf(r)?.subcategories ?? []);
  };
  const uncategorised = chosen.filter((r) => !category.get(r.line)).length;
  // Display only: the ticked rows' sum.
  const sum = tally(chosen).amount;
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
        subcategory_id: subcategoryOf(r).id || null,
        new_subcategory: subcategoryOf(r).fresh || null,
        // Instalment 1 of N, or "Lançar a compra inteira": the whole purchase, every month from its date.
        installments: r.installments && (earlier.has(r.line) || r.installmentNumber === 1) ? r.installments : null,
        card_last4: r.cardLast4,
        statement_text: r.statementText || null,
      }));
      setResult(
        await applyStatement({
          bank: preview.bank,
          invoiceDueOn: preview.invoiceDueOn,
          invoiceTotal: preview.invoiceTotal,
          invoiceClosedOn: preview.invoiceClosedOn,
          fileName: preview.fileName,
          rows,
        }),
      );
    });

  if (result && "count" in result) {
    return (
      <div role="status" className="flex flex-col items-start gap-1 rounded-card bg-sunken p-4">
        <p className="font-semibold">
          {result.count === null ? "Importação feita. Só não consegui contar os lançamentos." : `Importação feita: ${result.count} ${result.count === 1 ? "lançamento gravado" : "lançamentos gravados"}.`}
        </p>
        <Link href={listHref(monthRange(result.month))} className={button.text}>
          Ver {monthLabel(result.month)}
        </Link>
      </div>
    );
  }

  const choose = (line: number, given: Given) => setByHand((m) => new Map(m).set(line, given));
  const recategorise = (r: PreviewRow, id: string) => {
    setCategory((m) => new Map(m).set(r.line, id));
    const kept = afterCategory(byHand.get(r.line), categories.find((c) => c.id === id)?.subcategories ?? []);
    if (kept) choose(r.line, kept);
  };
  const choices = (r: PreviewRow) => {
    const its = categoryOf(r);
    const given = subcategoryOf(r);
    return (
      <>
        <select
          value={category.get(r.line) ?? ""}
          onChange={(e) => recategorise(r, e.target.value)}
          aria-label="Categoria"
          className={`${inputClass} ${category.get(r.line) ? "" : "edge border-ink"}`}
        >
          <option value="">{r.category ? `Sem categoria (“${r.category}” não existe)` : "Escolha a categoria"}</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        {its ? (
          <SubcategoryField
            key={its.id}
            category={its}
            value={given.id}
            onChange={(id) => choose(r.line, { id, fresh: "" })}
            later={{
              fresh: given.fresh,
              onFresh: (fresh) => choose(r.line, { id: "", fresh }),
              note: (fresh) => `“${fresh}” será criada em ${its.name} ao importar.`,
            }}
          />
        ) : null}
      </>
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-2">
        <p>
          <strong>{preview.bank}</strong>
          {preview.cards.length > 0 ? ` · ${finals(preview.cards)}` : ""}
          {preview.invoiceClosedOn ? ` · fechou em ${longDay(preview.invoiceClosedOn, preview.invoiceDueOn.slice(0, 4))}` : ""} · vence em{" "}
          {longDay(preview.invoiceDueOn, "none")} · {counted(preview.rowCount, "linha", "linhas")} no arquivo
        </p>
        {preview.invoiceTotal === null ? (
          <Notice kind="warning">
            Este arquivo não traz o total da fatura. Para ele entrar no que sai da conta, gere o CSV de novo com a skill atualizada.
          </Notice>
        ) : (
          <InvoiceTotal total={preview.invoiceTotal} preview={preview} chosen={chosen} />
        )}
        {preview.importedBefore ? (
          <Notice kind="warning">
            Esta fatura já foi importada antes, em {preview.importedBefore}.
          </Notice>
        ) : preview.others.length > 0 ? (
          <p className="text-muted">{otherInvoice(preview.bank, preview.others, preview.cards)}</p>
        ) : null}
      </section>

      <Group title="Para lançar" empty="Nada novo nesta fatura." rows={preview.toLaunch}>
        {(r) => (
          <Tickable r={r} on={ticked.has(r.line)} toggle={toggle} choices={choices(r)}>
            {r.installments ? (
              <span className="text-meta text-muted">
                em {r.installments} vezes, até {lastMonth(r)}
              </span>
            ) : null}
          </Tickable>
        )}
      </Group>

      <Group title="Parece já lançado" rows={preview.duplicates}>
        {(r) => (
          <Tickable r={r} on={ticked.has(r.line)} toggle={toggle} choices={choices(r)}>
            {r.match ? (
              <span className="text-meta text-muted">
                Já existe: {shortDate(r.match.on)} · {r.match.description} ·{" "}
                <span className="whitespace-nowrap">{formatMoney(r.match.amount)}</span>
              </span>
            ) : null}
          </Tickable>
        )}
      </Group>

      {preview.earlierFound.length + preview.earlierMissing.length > 0 ? (
        <Block title="Parcelas de compras anteriores">
          <Rows>
            {preview.earlierMissing.map((r) => (
              <li key={r.line} className="flex flex-col gap-2 py-3">
                <div className="flex flex-wrap gap-x-3">
                  <Line r={r} />
                </div>
                <Notice kind="warning">
                  Parcela {r.installmentNumber} de {r.installments}: esta compra não está nos registros.
                </Notice>
                <label className="flex min-h-11 items-center gap-3">
                  <input type="checkbox" checked={ticked.has(r.line)} onChange={() => toggle(r.line)} className="size-5 shrink-0" />
                  <span>
                    Lançar a compra inteira ({r.installments} vezes desde {shortDate(r.occurredOn)} de {r.occurredOn.slice(0, 4)})
                  </span>
                </label>
                {ticked.has(r.line) ? choices(r) : null}
              </li>
            ))}
            {preview.earlierFound.map((r) => (
              <Row
                key={r.line}
                quiet
                lead={<DayMonth date={r.occurredOn} />}
                title={r.description}
                meta={`parcela ${r.installmentNumber} de ${r.installments}, já lançada`}
                trail={formatMoney(r.cents / 100)}
              />
            ))}
          </Rows>
        </Block>
      ) : null}

      {preview.ignored.length > 0 ? (
        <Block>
          <Fold label={`Ignorados (${preview.ignored.length})`} less="Esconder os ignorados">
            <Rows>
              {preview.ignored.map((r) => (
                <Row
                  key={r.line}
                  quiet
                  lead={<DayMonth date={r.occurredOn} />}
                  title={r.description || r.statementText || "—"}
                  meta={r.credit ? "crédito, não importado" : r.reason || "ignorado"}
                  trail={formatMoney(r.cents / 100)}
                />
              ))}
            </Rows>
          </Fold>
        </Block>
      ) : null}

      <ActionStrip>
        <p className="text-label">
          {chosen.length} {chosen.length === 1 ? "linha marcada" : "linhas marcadas"} ·{" "}
          <span className="font-semibold whitespace-nowrap">{formatMoney(sum)}</span>
        </p>
        {uncategorised > 0 ? (
          <Notice kind="warning">
            Escolha a categoria de {uncategorised} {uncategorised === 1 ? "linha marcada" : "linhas marcadas"}.
          </Notice>
        ) : null}
        {result && "error" in result ? (
          <Notice kind="danger" role="alert">
            {result.error}
          </Notice>
        ) : null}
        <WorkButton kind="primary" onClick={confirm} pending={saving} waiting="Importando…" disabled={chosen.length === 0 || uncategorised > 0} className="min-h-12">
          Importar
        </WorkButton>
      </ActionStrip>
    </div>
  );
}

/** What the invoice asks to be paid, and what of the file goes in and stays out, to compare with the paper: the app does not judge whether they add up to it. */
function InvoiceTotal({ total, preview, chosen }: { total: string; preview: Preview; chosen: PreviewRow[] }) {
  const going = new Set(chosen.map((r) => r.line));
  const of = (rows: PreviewRow[], one: string, many: string) => {
    const { count, amount } = tally(rows);
    // An amount stays in one line.
    return count > 0 ? `${counted(count, one, many)}, ${formatMoney(amount).replace(" ", "\u00a0")}` : null;
  };
  const out = [
    of([...preview.earlierFound, ...preview.duplicates.filter((r) => !going.has(r.line))], "já lançada antes", "já lançadas antes"),
    of(preview.ignored.filter((r) => r.credit), "crédito", "créditos"),
    of([...preview.toLaunch, ...preview.earlierMissing, ...preview.ignored.filter((r) => !r.credit)].filter((r) => !going.has(r.line)), "outra linha", "outras linhas"),
  ].filter(Boolean);
  return (
    <Block>
      <h2 className="text-label text-muted">Total da fatura</h2>
      <p className="font-display fit-figure-l/11 leading-[1.1] font-extrabold">{formatMoney(Number(total))}</p>
      <p className="text-meta text-muted">
        Deste arquivo, {of(chosen, "linha vai ser lançada", "linhas vão ser lançadas") ?? "nada vai ser lançado"}.{out.length > 0 ? ` Ficam de fora: ${out.join("; ")}.` : ""}
      </p>
    </Block>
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
    <Block title={`${title} (${rows.length})`}>
      {rows.length === 0 ? <Empty>{empty}</Empty> : null}
      <Rows>
        {rows.map((r) => (
          <Fragment key={r.line}>{children(r)}</Fragment>
        ))}
      </Rows>
    </Block>
  );
}

/** The words of a row and its amount, side by side in a wrapping line: the amount goes under them, over the whole width, when what is left beside it is too narrow for words. */
function Line({ r }: { r: PreviewRow }) {
  return (
    <>
      <span className="flex min-w-0 flex-1 basis-16 flex-col wrap-anywhere">
        <span>{r.description}</span>
        <span className="text-meta text-muted">
          {shortDate(r.occurredOn)}
          {r.cardLast4 ? ` · final ${r.cardLast4}` : ""}
        </span>
      </span>
      <span className="ml-auto max-w-full shrink-0 text-right font-semibold">{formatMoney(r.cents / 100)}</span>
    </>
  );
}

function Tickable({
  r,
  on,
  toggle,
  choices,
  children,
}: {
  r: PreviewRow;
  on: boolean;
  toggle: (line: number) => void;
  choices: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <li className={`flex flex-col gap-2 py-3 ${on ? "" : "text-muted"}`}>
      <label className="flex min-h-11 flex-wrap items-start gap-x-3">
        <input type="checkbox" checked={on} onChange={() => toggle(r.line)} className="mt-0.5 size-5 shrink-0" aria-label={`Lançar ${r.description}`} />
        <Line r={r} />
      </label>
      {children}
      {on ? choices : null}
    </li>
  );
}
