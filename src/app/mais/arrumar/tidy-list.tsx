"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { Block, Empty, Row, Rows } from "@/components/block";
import { button } from "@/components/button";
import { LeaveButton, useCloseSheet, useLeaveSheet } from "@/components/dialog";
import { Fold } from "@/components/disclosure";
import { type Done, OFFLINE, OFFLINE_NOW, useSay } from "@/components/done-line";
import { Field, inputClass } from "@/components/fields";
import { useLeave } from "@/components/leave";
import { Notice } from "@/components/notice";
import { Sheet, SheetFoot, sheetBody, tall } from "@/components/sheet";
import { WorkButton } from "@/components/submit-button";
import { MANY, SELECTION_CHANGED, launched, thousands } from "@/lib/bulk";
import { type Choice, DISMISSED, PARTS, PART_KEYS, type Part, tidiedWords } from "@/lib/tidy";
import { putBackMany } from "../../financas/many-actions";
import { PAYERS } from "../../financas/payer-field";
import { SubcategoryField, type WithSubcategories } from "../../financas/subcategory-field";
import { dismiss, settle, showAgain } from "./actions";

/** A row as the page shows it. `stamp` stands for it to the server. */
export type Shown = {
  stamp: string;
  part: Part;
  label: string;
  words: string;
  lead: string;
  items: number;
  /** The ways of writing it, or its categories. */
  choices: Choice[];
  /** The one whose subcategories are offered. */
  category: string | null;
  /** The equal ones, and where each is opened. */
  twins: { id: string; title: string; meta: string; href: string }[];
  /** Its transactions in "Lançamentos", when they are too many to be changed at once. */
  list: string | null;
};

/** How many of a part are shown before the rest folds. */
const FEW = 3;

/** The parts that have something, each with its rows. The dialog is of the list, not of a row: it stays whatever becomes of the row behind it. */
export function TidyList({ rows, categories }: { rows: Shown[]; categories: WithSubcategories[] }) {
  const [open, setOpen] = useState<{ row: Shown; remember: () => void; back: () => void } | null>(null);
  if (rows.length === 0 && !open) return <Empty>Tudo em ordem por aqui.</Empty>;
  const line = (r: Shown) => <TidyLine key={r.stamp} row={r} open={(remember, back) => setOpen({ row: r, remember, back })} />;
  return (
    <>
      <p>Pequenos acertos nos lançamentos. Cada item some quando é resolvido.</p>
      <div className="grid grid-cols-1 items-start gap-6 wide:grid-cols-2">
        {PART_KEYS.map((part) => {
          const of = rows.filter((r) => r.part === part);
          return of.length === 0 ? null : (
            <Block key={part} title={PARTS[part]} count={thousands(of.length)}>
              <Rows>{of.slice(0, FEW).map(line)}</Rows>
              {of.length > FEW ? (
                <Fold list rest label={`Ver os ${thousands(of.length)} itens`}>
                  <Rows>{of.slice(FEW).map(line)}</Rows>
                </Fold>
              ) : null}
            </Block>
          );
        })}
      </div>
      {open ? (
        <Sheet
          title={<span className="wrap-anywhere">{open.row.label}</span>}
          closed={() => {
            setOpen(null);
            open.back();
          }}
        >
          <Settling row={open.row} category={categories.find((c) => c.id === open.row.category)} remember={open.remember} />
        </Sheet>
      ) : null}
    </>
  );
}

/** Words of a row, with an amount in one line: smaller only when a long one would not fit beside large text. */
const whole = (words: string, size: string) =>
  words.split(/(-?\u2060?R\$\u00a0[\d.,]*\d)/).map((part, i) =>
    i % 2 === 0 ? (
      part
    ) : (
      <span key={i} className={`whitespace-nowrap ${size}`}>
        {part}
      </span>
    ),
  );
const META = "text-[min(0.8125rem,5.5vw)]";

/** `open` is told how to note where the line stands, and how to give the focus back: to it, or to the one that took its place. */
function TidyLine({ row, open }: { row: Shown; open: (remember: () => void, back: () => void) => void }) {
  const title = useRef<HTMLSpanElement>(null);
  const remember = useLeave(title);
  const press = () => {
    const [line, list] = [title.current?.closest("button"), title.current?.closest("section")];
    const place = [...(list?.querySelectorAll("li button") ?? [])].findIndex((b) => b === line);
    open(remember, () => {
      // The list may have come back without it before the dialog was closed.
      const lines = list?.isConnected ? [...list.querySelectorAll<HTMLElement>("li button")] : [];
      const to = line?.isConnected ? line : (lines[Math.min(place, lines.length - 1)] ?? document.getElementById("conteudo"));
      to?.focus({ preventScroll: true });
    });
  };
  return <Row title={<span ref={title}>{row.label}</span>} meta={whole(row.words, META)} onPress={press} />;
}

const RIGHT: Partial<Record<Part, string>> = { category: "Está certo assim", duplicate: "Não é repetido", payer: "Está certo assim", subcategory: "Está certo assim" };

function Settling({ row, category, remember }: { row: Shown; category: WithSubcategories | undefined; remember: () => void }) {
  const close = useCloseSheet();
  const leave = useLeaveSheet();
  const say = useSay();
  /** The place of what is chosen among the choices, who paid, or a subcategory. The most used comes first, and is chosen. */
  const first = row.choices.length > 0 ? "0" : "";
  const [choice, setChoice] = useState(first);
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();
  const [saying, startSaying] = useTransition();
  /** Two presses may come before the page is drawn again. */
  const busy = useRef(false);
  const gone = useRef(false);
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
    };
  }, []);

  const changes = row.choices.length > 0 ? row.choices[Number(choice)].changes : row.items;
  const tooMany = row.part !== "duplicate" && changes > MANY;

  /** What an answer leads to: the row is gone and the line says it, or another change came first, or it went wrong. */
  const run = (start: typeof startSaving, ask: () => Promise<Done | { changed: true } | { error: string }>) => {
    if (busy.current) return;
    busy.current = true;
    setProblem(null);
    start(async () => {
      const answer = await ask();
      busy.current = false;
      if ("error" in answer && !gone.current) return setProblem(answer.error);
      if (!gone.current) {
        remember();
        close();
      }
      say("changed" in answer ? { error: SELECTION_CHANGED } : answer);
    });
  };
  const save = () => {
    if (tooMany || !choice.trim()) return;
    run(startSaving, async () => {
      const answer = await settle(row.stamp, choice).catch(() => ({ error: OFFLINE_NOW }));
      return "before" in answer ? { text: tidiedWords(answer.before.length), undo: () => putBackMany(answer.before) } : answer;
    });
  };
  const right = () =>
    leave(() =>
      run(startSaying, async () => {
        const answer = await dismiss(row.stamp).catch(() => ({ error: OFFLINE }));
        return "key" in answer ? { text: DISMISSED, undo: () => showAgain(answer.key) } : answer;
      }),
    );

  const fields = {
    spelling: null,
    category: null,
    duplicate: (
      <Rows>
        {row.twins.map((t) => (
          <Row key={t.id} href={t.href} title={t.title} meta={t.meta} />
        ))}
      </Rows>
    ),
    payer: (
      <Field label="De quem veio">
        <input value={choice} onChange={(e) => setChoice(e.target.value)} list={PAYERS} maxLength={120} autoComplete="off" className={inputClass} />
      </Field>
    ),
    subcategory: <SubcategoryField category={category} value={choice} onChange={setChoice} legend="Subcategoria" />,
  }[row.part];

  return (
    <form
      className="contents"
      data-unsaved={choice.trim() !== first ? "" : undefined}
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      {/* The field of a subcategory would bring up the keyboard of a phone over the ones to choose from. */}
      <div tabIndex={-1} data-focus={row.part === "subcategory" ? "" : undefined} className={`${sheetBody} ${row.part === "subcategory" ? tall : ""} outline-none`}>
        {row.choices.length > 0 ? (
          <fieldset className="flex min-w-0 flex-col">
            <legend className="pb-1">{row.lead}</legend>
            {row.choices.map((c, i) => (
              <label key={i} className="flex min-h-11 items-center gap-3 py-1">
                <input type="radio" name="choice" value={i} checked={choice === `${i}`} onChange={() => setChoice(`${i}`)} className="size-5 shrink-0" />
                <span className="flex min-w-0 flex-col wrap-anywhere">
                  {/* Two ways may differ only by a space. */}
                  <span className="whitespace-pre-wrap">{c.name}</span>
                  <span className="text-meta text-muted">{launched(c.items)}</span>
                </span>
              </label>
            ))}
          </fieldset>
        ) : (
          <p className={row.part === "duplicate" ? "" : "text-meta text-muted"}>{whole(row.lead, row.part === "duplicate" ? "text-[min(1rem,7vw)]" : META)}</p>
        )}
        {fields}
        {tooMany ? (
          <Notice
            kind="warning"
            action={
              row.list ? (
                <Link href={row.list} className={button.text}>
                  Abrir Lançamentos
                </Link>
              ) : null
            }
          >
            São mais de {MANY} lançamentos: arrume em “Lançamentos”.
          </Notice>
        ) : null}
      </div>
      <SheetFoot problem={problem}>
        {RIGHT[row.part] ? (
          <WorkButton kind="text" pending={saying} onClick={right} className="mr-auto cursor-pointer">
            {RIGHT[row.part]}
          </WorkButton>
        ) : null}
        {row.part === "duplicate" || tooMany ? null : (
          <>
            <LeaveButton className={`${button.text} cursor-pointer`}>Cancelar</LeaveButton>
            <WorkButton type="submit" kind="primary" pending={saving} disabled={!choice.trim()} className="max-w-full cursor-pointer px-[min(1.25rem,5vw)]! disabled:cursor-default">
              {row.part === "spelling" ? "Usar em todos" : "Salvar"}
            </WorkButton>
          </>
        )}
      </SheetFoot>
    </form>
  );
}
