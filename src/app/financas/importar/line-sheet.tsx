"use client";

import { useState } from "react";
import { button } from "@/components/button";
import { useCloseSheet } from "@/components/dialog";
import { Field, lineClass } from "@/components/fields";
import { Sheet, sheetBody, sheetFoot, sheetForm } from "@/components/sheet";
import { formatMoney } from "@/lib/finance";
import { type Choice, type Choices, alsoWords, givenTo, isSame, takers, withCategory } from "@/lib/statement-review";
import { longDay } from "@/lib/time";
import { SubcategoryField, type WithSubcategories } from "../subcategory-field";
import type { PreviewRow } from "./actions";

/** What "Pronto" says: the choice of the line, and the other lines of the shop that it also goes to, when it does. */
type Done = (choice: Choice, also: { lines: number[]; choice: Choice } | null) => void;
type Of = { row: PreviewRow; choice: Choice; rows: PreviewRow[]; choices: Choices; categories: WithSubcategories[]; today: string; done: Done };

/** One line of the file opened: what it goes with. Nothing of the review changes before "Pronto". */
export function LineSheet({ opener, closed, ...of }: Of & { opener: React.RefObject<HTMLElement | null>; closed: () => void }) {
  return (
    <Sheet title={of.row.description} closed={closed} opener={opener}>
      <LineForm {...of} />
    </Sheet>
  );
}

function LineForm({ row, choice, rows, choices, categories, today, done }: Of) {
  const close = useCloseSheet();
  const [draft, setDraft] = useState(choice);
  /** Whether the others take it too, once the person has said it; until then, only when none of them has a category. */
  const [also, setAlso] = useState<boolean | null>(null);
  const category = categories.find((c) => c.id === draft.category);
  const given = givenTo(row, draft, categories);
  const others = takers(row, draft, rows, choices, categories);
  const on = also ?? others.unset;
  const changed = also !== null || !isSame(row, draft, choice, categories);
  return (
    <form
      data-unsaved={changed ? "" : undefined}
      onSubmit={(e) => {
        e.preventDefault();
        // It is a form of the sheet alone: the page has nothing sent.
        e.stopPropagation();
        done(draft, on && others.lines.length > 0 ? others : null);
        close();
      }}
      className={sheetForm}
    >
      <div className={sheetBody}>
        <p className="-mt-1 text-label font-normal text-muted">
          {[longDay(row.occurredOn, today.slice(0, 4)), formatMoney(row.cents / 100), row.cardLast4 && `final ${row.cardLast4}`].filter(Boolean).join(" · ")}
        </p>
        <Field label="Categoria">
          <select value={draft.category} onChange={(e) => setDraft(withCategory(draft, e.target.value, categories))} className={lineClass}>
            <option value="">{row.category && !row.categoryId ? `Sem categoria (“${row.category}” não existe)` : "Escolha a categoria"}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        {category ? (
          <SubcategoryField
            key={category.id}
            category={category}
            value={given.id}
            onChange={(id) => setDraft({ ...draft, hand: { id, fresh: "" } })}
            later={{
              fresh: given.fresh,
              onFresh: (fresh) => setDraft({ ...draft, hand: { id: "", fresh } }),
              note: (fresh) => `“${fresh}” será criada em ${category.name} ao importar.`,
            }}
          />
        ) : null}
        {others.lines.length > 0 ? (
          <label className="flex min-h-control items-center gap-3">
            <input type="checkbox" checked={on} onChange={(e) => setAlso(e.target.checked)} className="size-5 shrink-0" />
            <span className="min-w-0">{alsoWords(others.lines.length)}</span>
          </label>
        ) : null}
      </div>
      <div className={sheetFoot}>
        <button type="submit" className={button.primary}>
          Pronto
        </button>
      </div>
    </form>
  );
}
