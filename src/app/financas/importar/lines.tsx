"use client";

import { memo } from "react";
import { lineAmount } from "@/components/amount-row";
import { DayMonth, Row, Warned } from "@/components/block";
import { button } from "@/components/button";
import { lineClass } from "@/components/fields";
import { formatMoney, monthLabel, shiftMonth, shortDate, uncut } from "@/lib/finance";
import { type Choice, type Choices, type Ticked, alsoWords, fileSays, givenTo, withCategory } from "@/lib/statement-review";
import { inOrder } from "@/lib/subcategories";
import { shortDay } from "@/lib/time";
import type { WithSubcategories } from "../subcategory-field";
import type { PreviewRow } from "./actions";

/** What a line of the review does; the same functions for as long as it lasts, so that a press draws one line again, and not three hundred. */
export type Does = {
  toggle: (line: number) => void;
  open: (line: number, from?: HTMLElement) => void;
  change: (line: number, choice: Choice) => void;
  also: (line: number) => void;
};
/** `year`: the one that a day need not name; `many`: the file has more than one card, and each line says its own. */
export type Told = { categories: WithSubcategories[]; year: string; many: boolean };
type LineProps = Told & Does & { r: PreviewRow; on: boolean; choice: Choice; /** Of the lines that are asked for a decision about a whole purchase. */ whole?: boolean };

const Amount = ({ cents, on = false }: { cents: number; on?: boolean }) => <span className={`font-semibold whitespace-nowrap ${on ? "" : "text-muted"} ${lineAmount}`}>{formatMoney(cents / 100)}</span>;

const Mark = ({ r, on, toggle }: { r: PreviewRow; on: boolean; toggle: Does["toggle"] }) => (
  <label className="relative z-over grid size-line cursor-pointer place-items-center">
    <input type="checkbox" checked={on} onChange={() => toggle(r.line)} aria-label={`Lançar ${r.description}`} className="size-5.5 cursor-pointer desk:size-4.5" />
  </label>
);

/** What the line says besides its choice: its instalments, what it is like in the records, or the purchase that the records do not have. */
function About({ r, on, whole, toggle }: { r: PreviewRow; on: boolean; whole?: boolean; toggle: Does["toggle"] }) {
  if (whole) {
    return (
      <>
        <Warned>
          Parcela {r.installmentNumber} de {r.installments}: esta compra não está nos registros.
        </Warned>
        <label className="relative z-over flex min-h-control cursor-pointer items-center gap-2 self-start text-ink">
          <input type="checkbox" checked={on} onChange={() => toggle(r.line)} className="size-5.5 shrink-0 cursor-pointer desk:size-4.5" />
          <span className="min-w-0">
            Lançar a compra inteira ({r.installments} vezes desde {shortDate(r.occurredOn)} de {r.occurredOn.slice(0, 4)})
          </span>
        </label>
      </>
    );
  }
  return (
    <>
      {r.installments ? (
        <span>
          em {r.installments} vezes, até {monthLabel(shiftMonth(r.occurredOn.slice(0, 7), r.installments - 1))}
        </span>
      ) : null}
      {r.match ? (
        <span>
          Já existe: {shortDay(r.match.on, r.occurredOn.slice(0, 4))} · {r.match.description} · {uncut(r.match.amount)}
        </span>
      ) : null}
    </>
  );
}

/** The names of what a line goes with; one still to be made says so. */
function named(r: PreviewRow, choice: Choice, categories: WithSubcategories[]) {
  const category = categories.find((c) => c.id === choice.category);
  const { id, fresh } = givenTo(r, choice, categories);
  return [category?.name, fresh ? `${fresh} (nova)` : category?.subcategories.find((s) => s.id === id)?.name];
}

/** A line of a phone: the mark puts it in or out, and the rest of it opens the choice. */
export const PhoneLine = memo(function PhoneLine({ r, on, choice, whole, categories, year, many, toggle, open }: LineProps) {
  const lacks = on && !choice.category;
  const its = [shortDay(r.occurredOn, year), ...named(r, choice, categories), many && r.cardLast4 && `final ${r.cardLast4}`].filter(Boolean).join(" · ");
  const about = <About r={r} on={on} whole={whole} toggle={toggle} />;
  return (
    <Row
      alike
      dialog
      quiet={!on}
      lead={whole ? undefined : <Mark r={r} on={on} toggle={toggle} />}
      onPress={() => open(r.line)}
      title={
        <span data-choose={r.line} data-lacks={lacks ? "" : undefined}>
          {r.description}
          <span className="sr-only">, mudar a categoria</span>
        </span>
      }
      meta={
        lacks ? (
          <>
            {its} · <Warned>falta a categoria</Warned>
          </>
        ) : (
          its
        )
      }
      trail={<Amount cents={r.cents} on={on} />}
      foot={whole ? <span className="flex flex-col text-meta text-muted">{about}</span> : undefined}
    >
      {whole ? null : <span className="flex flex-col text-meta text-muted">{about}</span>}
    </Row>
  );
});

/** A line of a phone that has no category: what the file says of it, whole, and the button that chooses one. */
export const LackingLine = memo(function LackingLine({ r, on, year, many, toggle, open }: Omit<LineProps, "categories" | "choice">) {
  return (
    <Row
      quiet={!on}
      lead={<Mark r={r} on={on} toggle={toggle} />}
      title={r.description}
      trail={<Amount cents={r.cents} on={on} />}
      foot={
        <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-2 pl-10">
          <span className={`flex min-w-0 flex-1 basis-32 flex-col text-meta ${on ? "text-warning" : "text-muted"}`}>
            <span>
              {[shortDay(r.occurredOn, year), many && r.cardLast4 && `final ${r.cardLast4}`, fileSays(r)].filter(Boolean).join(" · ")}
            </span>
            <About r={r} on={on} toggle={toggle} />
          </span>
          <button type="button" aria-haspopup="dialog" aria-label={`Escolher a categoria: ${r.description}`} data-choose={r.line} data-lacks={on ? "" : undefined} onClick={(e) => open(r.line, e.currentTarget)} className={`${button.primary} shrink-0 px-4! fit-label/5.5 whitespace-nowrap`}>
            Escolher
          </button>
        </div>
      }
    />
  );
});

/** What stays out whatever is chosen: an instalment of a purchase that the records have, a credit, a line that the file leaves out. */
export const StillLines = ({ rows, children }: { rows: PreviewRow[]; children: (r: PreviewRow) => string }) => (
  <>
    {rows.map((r) => (
      <Row key={r.line} quiet lead={<DayMonth date={r.occurredOn} />} title={r.description || r.statementText || "—"} meta={children(r)} trail={<Amount cents={r.cents} />} />
    ))}
  </>
);

const cell = "py-0.5 pr-3 align-middle last:pr-2";
const HEADS = [["Data", "w-16"], ["Descrição", ""], ["Categoria", "w-[21%]"], ["Subcategoria", "w-[21%]"], ["Valor", "w-28 text-right"]];
const small = `${lineClass} min-h-control! py-0.5!`;
const NEW = "nova";
const OTHER = "outra";

/** A line of the table of a computer, which is changed in its own place, also by the keyboard alone. `offer`: how many others of the shop would take what was just chosen. */
const TableLine = memo(function TableLine({ r, on, choice, whole, offer, categories, year, many, toggle, open, change, also }: LineProps & { offer: number }) {
  const category = categories.find((c) => c.id === choice.category);
  const given = givenTo(r, choice, categories);
  const lacks = on && !category;
  return (
    <>
      <tr className={`h-10 ${lacks ? "bg-warning-tint" : ""} ${on ? "" : "text-muted"}`}>
        <td className="w-10 pl-1">{whole ? null : <Mark r={r} on={on} toggle={toggle} />}</td>
        <td className={`${cell} text-muted`}>{shortDay(r.occurredOn, year)}</td>
        <td className={`${cell} wrap-anywhere`}>
          <span className="font-semibold">{r.description}</span>
          {!category && !r.categoryId ? <span className={`text-meta ${lacks ? "text-warning" : "text-muted"}`}> {fileSays(r)}</span> : null}
          <span className="flex flex-col text-meta text-muted">
            {many && r.cardLast4 ? <span>final {r.cardLast4}</span> : null}
            <About r={r} on={on} whole={whole} toggle={toggle} />
          </span>
        </td>
        <td className={cell}>
          <select
            data-choose={r.line}
            data-lacks={lacks ? "" : undefined}
            aria-label={`Categoria de ${r.description}`}
            value={choice.category}
            onChange={(e) => change(r.line, withCategory(choice, e.target.value, categories))}
            className={`${small} ${lacks ? "border-warning-mark! font-semibold text-warning" : ""}`}
          >
            <option value="">Escolha</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </td>
        <td className={cell}>
          {category ? (
            <select
              aria-label={`Subcategoria de ${r.description}`}
              value={given.id || (given.fresh ? NEW : "")}
              onChange={(e) => {
                const { value } = e.target;
                if (value === OTHER) return open(r.line, e.target);
                if (value !== NEW) change(r.line, { ...choice, hand: { id: value, fresh: "" } });
              }}
              className={small}
            >
              <option value="">Nenhuma</option>
              {given.fresh ? <option value={NEW}>{given.fresh} (nova)</option> : null}
              {inOrder(category.subcategories).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
              <option value={OTHER}>Criar outra…</option>
            </select>
          ) : null}
        </td>
        <td className={`${cell} text-right font-semibold whitespace-nowrap tabular-nums`}>{formatMoney(r.cents / 100)}</td>
      </tr>
      {offer > 0 ? (
        <tr className="border-t-0!">
          <td colSpan={2} />
          <td colSpan={4} className="pb-1.5">
            <button type="button" onClick={() => also(r.line)} className={button.tonal}>
              {alsoWords(offer)}
            </button>
          </td>
        </tr>
      ) : null}
    </>
  );
});

/** The lines of one part of the review, on a computer. `label`: what they are; `still`: those that nothing is chosen for, after the others. */
export function LinesTable({ rows, label, ticked, choices, offer, whole, still, ...rest }: Told & Does & { rows: PreviewRow[]; label: string; ticked: Ticked; choices: Choices; offer: { line: number; count: number } | null; whole?: boolean; still?: { rows: PreviewRow[]; says: (r: PreviewRow) => string } }) {
  // Where nothing is chosen there is neither of the two columns for it.
  const heads = rows.length > 0 ? HEADS : HEADS.filter(([name]) => !name.includes("ategoria"));
  return (
    <table aria-label={label} className="w-full table-fixed text-left">
      <thead>
        <tr className="border-b border-line">
          <th scope="col" className="w-10">
            <span className="sr-only">Lançar</span>
          </th>
          {heads.map(([name, look]) => (
            <th key={name} scope="col" className={`${cell} text-label text-muted ${look}`}>
              {name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-line">
        {rows.map((r) => (
          <TableLine key={r.line} r={r} on={ticked.has(r.line)} choice={choices.get(r.line) ?? NONE} whole={whole} offer={offer?.line === r.line ? offer.count : 0} {...rest} />
        ))}
        {still?.rows.map((r) => (
          <tr key={r.line} className="h-9 text-muted">
            <td />
            <td className={`${cell} whitespace-nowrap`}>{shortDay(r.occurredOn, rest.year)}</td>
            <td colSpan={heads.length - 2} className={`${cell} wrap-anywhere`}>
              {r.description || r.statementText || "—"} <span className="text-meta">{still.says(r)}</span>
            </td>
            <td className={`${cell} text-right font-semibold whitespace-nowrap tabular-nums`}>{formatMoney(r.cents / 100)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
const NONE: Choice = { category: "" };

