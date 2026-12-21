import Link from "next/link";
import type { Metadata } from "next";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireSession } from "@/lib/session";
import { addDays, isDate, todayLocal } from "@/lib/time";
import {
  BANKS,
  MONEY_KINDS,
  MONEY_KIND_KEYS,
  PAYMENT_METHODS,
  PAYMENT_METHOD_KEYS,
  oneOf,
} from "@/lib/vocab";
import {
  type Category,
  type Details,
  type Filters,
  committed,
  details,
  difference,
  formatMoney,
  isPartial,
  list,
  methodLabel,
  monthLabel,
  monthRange,
  paidOf,
  plans,
  readCategories,
  shiftMonth,
  shortDate,
  total,
  totals,
} from "@/lib/finance";
import { Nav } from "@/components/nav";
import { ClearLink } from "@/components/clear-link";
import { ConfirmButton } from "@/components/confirm-button";
import { SubmitButton } from "@/components/submit-button";
import { Field, Select, inputClass, pairClass } from "@/components/fields";
import { deletePlan, deleteTransaction, setRecurringActive, updateTransaction } from "./actions";

export const metadata: Metadata = { title: "Finanças · My Brain" };

type Search = Promise<Record<string, string | string[] | undefined>>;

const PAGE = 40;
const VIEWS = { mes: "Mês", parcelas: "Parcelamentos", recorrencias: "Recorrências" } as const;

/** Builds a link to this page, keeping the given parameters and dropping empty ones. */
function href(params: Record<string, string | null | undefined>) {
  const q = new URLSearchParams(Object.entries(params).filter((e): e is [string, string] => Boolean(e[1])));
  const s = q.toString();
  return s ? `/financas?${s}` : "/financas";
}

export default async function FinancePage({ searchParams }: { searchParams: Search }) {
  const { supabase: db, timezone: tz } = await requireSession();
  const sp = await searchParams;
  const param = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string).trim() : "");
  const today = todayLocal(tz);
  const view = oneOf(Object.keys(VIEWS) as (keyof typeof VIEWS)[], param("ver")) ?? "mes";
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(param("mes")) ? param("mes") : today.slice(0, 7);

  return (
    <main className="mx-auto flex max-w-md flex-col gap-5 px-4 py-6">
      <Nav />
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h1 className="text-2xl font-semibold">Finanças</h1>
        <div className="flex gap-4 text-sm">
          <Link href="/financas/novo" className="underline">
            Novo lançamento
          </Link>
          <Link href="/financas/importar" className="underline">
            Importar fatura
          </Link>
        </div>
      </div>
      <div className="flex gap-4 border-b border-neutral-200 text-sm">
        {Object.entries(VIEWS).map(([k, label]) => (
          <Link
            key={k}
            href={href({ ver: k === "mes" ? null : k, mes: param("mes") })}
            aria-current={k === view ? "page" : undefined}
            className={`-mb-px border-b-2 pb-1.5 ${k === view ? "border-neutral-900 font-medium" : "border-transparent text-neutral-600"}`}
          >
            {label}
          </Link>
        ))}
      </div>

      {view === "mes" ? <MonthView db={db} month={month} today={today} param={param} /> : null}
      {view === "parcelas" ? <PlansView db={db} all={param("todas") === "1"} month={param("mes")} today={today} /> : null}
      {view === "recorrencias" ? <RecurringView db={db} /> : null}
    </main>
  );
}

async function MonthView({
  db,
  month,
  today,
  param,
}: {
  db: SupabaseClient;
  month: string;
  today: string;
  param: (k: string) => string;
}) {
  const range = monthRange(month);
  const kind = oneOf(MONEY_KIND_KEYS, param("tipo"));
  const method = oneOf(PAYMENT_METHOD_KEYS, param("forma"));
  const category = param("categoria") || null;
  const query = param("q") || null;
  const cursor = isDate(param("ate")) && param("ate") >= range.from && param("ate") <= range.to ? param("ate") : null;
  const month0: Filters = { ...range, kind: null, category: null, method: null, query: null };
  const filters: Filters = { ...range, kind, category, method, query };
  const filtered = Boolean(kind || method || category || query);

  const [categories, spent, received, byCategory, page, filteredTotals] = await Promise.all([
    readCategories(db),
    total(db, { ...month0, kind: "expense" }),
    total(db, { ...month0, kind: "income" }),
    totals(db, { ...month0, kind: "expense" }, "category"),
    monthPage(db, filters, cursor),
    filtered
      ? Promise.all((kind ? [kind] : MONEY_KIND_KEYS).map(async (k) => ({ kind: k, ...(await total(db, { ...filters, kind: k })) })))
      : Promise.resolve([]),
  ]);
  const extra = await details(db, page.rows.map((r) => r.id));
  const balance = difference(received.total, spent.total);
  const largest = Math.max(...byCategory.map((c) => c.total), 0);
  const keep = { mes: month, tipo: kind, forma: method, categoria: category, q: query };

  return (
    <>
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <Link href={href({ mes: shiftMonth(month, -1) })} aria-label="Mês anterior" className="rounded-md px-3 py-1 text-lg">
            ‹
          </Link>
          <h2 className="font-medium first-letter:uppercase">{monthLabel(month)}</h2>
          <Link href={href({ mes: shiftMonth(month, 1) })} aria-label="Próximo mês" className="rounded-md px-3 py-1 text-lg">
            ›
          </Link>
        </div>
        {isPartial(range.to) ? (
          <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
            Os registros deste mês estão incompletos: estão completos só até junho de 2026.
          </p>
        ) : null}
        {range.to > today ? <p className="text-xs text-neutral-500">Os totais contam só até hoje.</p> : null}
        <dl className="flex flex-col divide-y divide-neutral-200 rounded-lg border border-neutral-200 px-3">
          <Figure label="Gasto" value={formatMoney(spent.total)} />
          <Figure label="Recebido" value={formatMoney(received.total)} />
          <Figure label="Diferença" value={formatMoney(balance)} tone={balance < 0 ? "text-red-700" : "text-green-800"} />
        </dl>

        {byCategory.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {byCategory.map((c) => (
              <li key={c.label} className="flex flex-col gap-1 text-sm">
                <div className="flex justify-between gap-3">
                  <Link href={href({ mes: month, tipo: "expense", categoria: c.label })} className="min-w-0 truncate">
                    {c.label}
                  </Link>
                  <span className="shrink-0 tabular-nums">{formatMoney(c.total)}</span>
                </div>
                <div className="h-1.5 rounded-full bg-neutral-100">
                  <div
                    className="h-1.5 rounded-full bg-neutral-700"
                    style={{ width: `${largest > 0 ? Math.max((c.total / largest) * 100, 0) : 0}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-neutral-500">Nenhuma despesa neste mês.</p>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-medium">Lançamentos</h2>
        {/* Mounted again when the address changes, so the fields always show the filters in use. */}
        <form key={href(keep)} className={pairClass} action="/financas">
          <input type="hidden" name="mes" value={month} />
          <input name="q" defaultValue={query ?? ""} placeholder="Buscar na descrição" aria-label="Buscar" className={`${inputClass} sm:col-span-2`} />
          <Select name="tipo" options={MONEY_KINDS} value={kind} empty="Despesas e receitas" />
          <Select name="forma" options={PAYMENT_METHODS} value={method} empty="Todas as formas" />
          <select name="categoria" defaultValue={category ?? ""} aria-label="Categoria" className={`${inputClass} sm:col-span-2`}>
            <option value="">Todas as categorias</option>
            {[...new Set(categories.map((c) => c.name))].map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
          <div className="flex items-center justify-between sm:col-span-2">
            <ClearLink href={href({ mes: month })} />
            <button type="submit" className="rounded-md bg-neutral-900 px-4 py-1.5 text-white">
              Filtrar
            </button>
          </div>
        </form>

        {filteredTotals.map((t) => (
          <p key={t.kind} className="text-sm">
            {t.kind === "expense" ? "Despesas" : "Receitas"} com estes filtros:{" "}
            <span className="font-medium tabular-nums">{formatMoney(t.total)}</span>{" "}
            <span className="text-neutral-500">({t.items} {t.items === 1 ? "lançamento" : "lançamentos"})</span>
          </p>
        ))}

        {page.rows.length === 0 ? <p className="text-sm text-neutral-500">Nenhum lançamento encontrado.</p> : null}
        <ul className="flex flex-col gap-2">
          {page.rows.map((t) => (
            <li key={t.id} className="rounded-lg border border-neutral-200">
              <details>
                <summary className="flex cursor-pointer items-start justify-between gap-3 px-3 py-2">
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="text-xs text-neutral-500">
                      {shortDate(t.occurred_on)} · {t.category} · {methodLabel(t.payment_method)}
                      {t.installment ? ` · ${t.installment}` : ""}
                    </span>
                    <span className="break-words">{t.description}</span>
                  </span>
                  <span className={`shrink-0 whitespace-nowrap tabular-nums ${t.kind === "income" ? "text-green-800" : ""}`}>
                    {formatMoney(t.amount)}
                  </span>
                </summary>
                <EditTransaction t={t} categories={categories} extra={extra.get(t.id)} />
              </details>
            </li>
          ))}
        </ul>
        <div className="flex justify-between text-sm">
          {cursor ? (
            <Link href={href(keep)} className="underline">
              Mais recentes
            </Link>
          ) : (
            <span />
          )}
          {page.next ? (
            <Link href={href({ ...keep, ate: page.next })} className="underline">
              Mais antigos
            </Link>
          ) : null}
        </div>
      </section>
    </>
  );
}

/**
 * One page of the month's transactions, newest first. `finance_list` has a limit and no offset, so a page
 * ends before its oldest day, which may be cut, and the next page starts on that day (`ate`).
 */
async function monthPage(db: SupabaseClient, f: Filters, cursor: string | null) {
  const rows = await list(db, { ...f, to: cursor ?? f.to }, PAGE);
  if (rows.length < PAGE) return { rows, next: null };
  const oldest = rows[rows.length - 1].occurred_on;
  const newer = rows.filter((r) => r.occurred_on > oldest);
  if (newer.length > 0) return { rows: newer, next: oldest };
  // A single day fills the page: show that day whole (up to the function's cap) and go on from the day before.
  const before = addDays(oldest, -1);
  return { rows: await list(db, { ...f, from: oldest, to: oldest }, 100), next: f.from && before >= f.from ? before : null };
}

function Figure({ label, value, tone = "" }: { label: string; value: string; tone?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-2">
      <dt className="text-sm text-neutral-600">{label}</dt>
      <dd className={`font-medium whitespace-nowrap tabular-nums ${tone}`}>{value}</dd>
    </div>
  );
}

function EditTransaction({
  t,
  categories,
  extra,
}: {
  t: Awaited<ReturnType<typeof list>>[number];
  categories: Category[];
  extra: Details | undefined;
}) {
  const options = Object.fromEntries(
    categories.filter((c) => c.kind === t.kind).map((c) => [c.id, c.is_active ? c.name : `${c.name} (inativa)`]),
  );
  const current = categories.find((c) => c.kind === t.kind && c.name === t.category)?.id ?? null;
  const bank = extra?.bank ?? null;
  const banks = Object.fromEntries([...BANKS, ...(bank && !(BANKS as readonly string[]).includes(bank) ? [bank] : [])].map((b) => [b, b]));
  const imported = extra?.statement_imports;
  return (
    <div className="flex flex-col gap-3 border-t border-neutral-200 px-3 py-3">
      {t.counterparty ? <p className="text-sm text-neutral-600">De: {t.counterparty}</p> : null}
      {extra?.statement_text || imported ? (
        <div className="flex flex-col gap-0.5 text-xs text-neutral-600">
          {extra?.statement_text ? <p className="break-words">Na fatura: {extra.statement_text}</p> : null}
          {imported ? (
            <p>
              Importado da fatura {imported.bank} com vencimento em {shortDate(imported.invoice_due_on)} de{" "}
              {imported.invoice_due_on.slice(0, 4)}
              {imported.file_name ? ` (${imported.file_name})` : ""}
            </p>
          ) : null}
        </div>
      ) : null}
      <form action={updateTransaction} className="flex flex-col gap-2">
        <input type="hidden" name="id" value={t.id} />
        <Field label="Descrição">
          <input name="description" defaultValue={t.description} required className={inputClass} />
        </Field>
        <div className={pairClass}>
          <Field label="Data">
            <input type="date" name="occurred_on" defaultValue={t.occurred_on} required className={inputClass} />
          </Field>
          <Field label="Valor (R$)">
            <input
              name="amount"
              inputMode="decimal"
              defaultValue={t.amount.toFixed(2).replace(".", ",")}
              required
              className={inputClass}
            />
          </Field>
          <Field label="Categoria">
            <Select name="category_id" options={options} value={current} />
          </Field>
          <Field label="Forma de pagamento">
            <Select
              name="payment_method"
              options={PAYMENT_METHODS}
              value={t.payment_method}
              empty={t.kind === "income" ? "—" : undefined}
            />
          </Field>
          {t.kind === "expense" && t.payment_method === "credit_card" ? (
            <Field label="Banco do cartão">
              <Select name="bank" options={banks} value={bank} empty="—" />
            </Field>
          ) : null}
        </div>
        {t.installment ? <p className="text-xs text-neutral-500">Muda só esta parcela.</p> : null}
        <SubmitButton className="self-end rounded-md bg-neutral-900 px-4 py-1.5 text-white">Salvar</SubmitButton>
      </form>
      <form action={deleteTransaction} className="self-start">
        <input type="hidden" name="id" value={t.id} />
        <ConfirmButton />
      </form>
    </div>
  );
}

async function PlansView({ db, all, month, today }: { db: SupabaseClient; all: boolean; month: string; today: string }) {
  const [rows, ahead] = await Promise.all([plans(db, null, !all), committed(db, today)]);
  // Open plans end soonest first; with the finished ones, the latest to end come first.
  const shown = all ? [...rows].reverse() : rows;
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-col gap-1 rounded-lg border border-neutral-200 px-3 py-2 text-sm">
        <h2 className="font-medium">Já comprometido nos próximos meses</h2>
        {ahead.length === 0 ? <p className="text-neutral-500">Nada lançado para os próximos meses.</p> : null}
        <ul className="flex flex-col">
          {ahead.map((m) => (
            <li key={m.label} className="flex justify-between gap-3">
              <span className="first-letter:uppercase">{monthLabel(m.label)}</span>
              <span className="whitespace-nowrap tabular-nums">{formatMoney(m.total)}</span>
            </li>
          ))}
        </ul>
      </div>
      <Link href={href({ ver: "parcelas", mes: month, todas: all ? null : "1" })} className="self-end text-sm underline">
        {all ? "Só os em aberto" : "Mostrar também os encerrados"}
      </Link>
      {shown.length === 0 ? <p className="text-sm text-neutral-500">Nenhum parcelamento em aberto.</p> : null}
      <ul className="flex flex-col gap-2">
        {shown.map((p) => (
          <li key={p.plan_id} className="flex flex-col gap-0.5 rounded-lg border border-neutral-200 px-3 py-2 text-sm">
            <div className="flex justify-between gap-3">
              <span className="min-w-0 break-words font-medium">{p.description}</span>
              <span className="shrink-0 tabular-nums">{formatMoney(p.installment_amount)}/mês</span>
            </div>
            <span className="text-neutral-600">
              {paidOf(p)}
              {p.remaining > 0 ? (
                <>
                  {` · faltam ${p.remaining} `}
                  <span className="whitespace-nowrap">({formatMoney(p.remaining_amount)})</span>
                </>
              ) : (
                " · encerrado"
              )}
            </span>
            <span className="text-xs text-neutral-500">
              {p.remaining > 0 ? "Última parcela" : "Última"} em {monthLabel(p.last_on.slice(0, 7))}
            </span>
            <form action={deletePlan} className="mt-1 self-start">
              <input type="hidden" name="id" value={p.plan_id} />
              <ConfirmButton
                label="Apagar parcelamento"
                confirmLabel={`Toque de novo: apaga ${p.paid + p.remaining} ${p.paid + p.remaining === 1 ? "parcela" : "parcelas"}`}
              />
            </form>
          </li>
        ))}
      </ul>
    </section>
  );
}

type Recurring = {
  id: string;
  name: string;
  category_id: string;
  due_day: number | null;
  amount_kind: string;
  payment_method: string;
  is_active: boolean;
  categories: { name: string } | null;
};

async function RecurringView({ db }: { db: SupabaseClient }) {
  const { data } = await db
    .from("recurring_costs")
    .select("id, name, category_id, due_day, amount_kind, payment_method, is_active, categories(name)")
    .order("is_active", { ascending: false })
    .order("due_day", { nullsFirst: false })
    .order("name");
  const rows = (data ?? []) as unknown as Recurring[];
  return (
    <section className="flex flex-col gap-2">
      {rows.length === 0 ? <p className="text-sm text-neutral-500">Nenhuma recorrência cadastrada.</p> : null}
      <ul className="flex flex-col gap-2">
        {rows.map((r) => (
          <li
            key={r.id}
            className={`flex flex-col gap-0.5 rounded-lg border border-neutral-200 px-3 py-2 text-sm ${r.is_active ? "" : "text-neutral-500"}`}
          >
            <div className="flex justify-between gap-3">
              <span className="min-w-0 break-words font-medium">{r.name}</span>
              <span className="shrink-0">{r.due_day ? `dia ${r.due_day}` : "no cartão"}</span>
            </div>
            <span className="text-xs text-neutral-500">
              {r.categories?.name ?? "—"} · {r.amount_kind === "fixed" ? "Valor fixo" : "Valor variável"} ·{" "}
              {methodLabel(r.payment_method)}
            </span>
            <div className="mt-1 flex items-center justify-between gap-3">
              <form action={setRecurringActive}>
                <input type="hidden" name="id" value={r.id} />
                <input type="hidden" name="active" value={r.is_active ? "0" : "1"} />
                <button type="submit" role="switch" aria-checked={r.is_active} className="flex items-center gap-2 text-xs text-neutral-700">
                  <span className={`relative inline-block h-5 w-9 rounded-full ${r.is_active ? "bg-neutral-900" : "bg-neutral-300"}`}>
                    <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white ${r.is_active ? "left-4" : "left-0.5"}`} />
                  </span>
                  {r.is_active ? "Ativa" : "Inativa"}
                </button>
              </form>
              {r.is_active ? (
                <Link
                  href={`/financas/novo?${new URLSearchParams({ descricao: r.name, categoria: r.category_id, forma: r.payment_method })}`}
                  className="rounded-md border border-neutral-300 px-3 py-1 text-neutral-900"
                >
                  Lançar
                </Link>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
