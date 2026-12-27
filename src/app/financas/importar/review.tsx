"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState, useTransition } from "react";
import { ActionStrip } from "@/components/action-strip";
import { Block, Empty, Row, Rows } from "@/components/block";
import { button } from "@/components/button";
import { Columns } from "@/components/columns";
import { Discard } from "@/components/dialog";
import { DoneLine } from "@/components/done-line";
import { Figure } from "@/components/figure";
import { GroupFold } from "@/components/fold";
import { Spinner } from "@/components/icons";
import { LeavePage } from "@/components/leave-page";
import { Notice } from "@/components/notice";
import { Sheet, sheetBody, useSheet } from "@/components/sheet";
import { WorkButton } from "@/components/submit-button";
import { Surface } from "@/components/surface";
import { formatMoney } from "@/lib/finance";
import { FIT } from "@/lib/sheet-heights";
import { otherInvoice } from "@/lib/statement";
import { type Choice, type Choices, alsoDone, choose, firstChoices, firstTicked, inAndOut, inTable, invoiceDays, invoiceName, isChanged, lacking, lackingLines, launchable, linesWords, nextLacking, putBack, takers, tickedWords, toApply } from "@/lib/statement-review";
import type { WithSubcategories } from "../subcategory-field";
import type { ApplyInput, Preview, PreviewRow } from "./actions";
import { FileInput } from "./file-input";
import { LineSheet } from "./line-sheet";
import { type Does, LackingLine, LinesTable, PhoneLine, StillLines } from "./lines";

const stripAmount = "fit-title-3/6";

/** The choice of one line that went to others, and what they had. */
type Spread = { from: number; lines: number[]; choice: Choice; before: Choices };

const foundWords = (r: PreviewRow) => `parcela ${r.installmentNumber} de ${r.installments}, já lançada`;
const ignoredWords = (r: PreviewRow) => (r.credit ? "crédito, não importado" : r.reason || "ignorado");

/**
 * The review of a statement: what needs a decision first, and the rest to be read at a glance. A phone has rows that open a
 * sheet; a computer a table that is changed in place, with the invoice and "Importar" beside it. Nothing is saved but by
 * `send`, which says what went wrong. `reading`: another file was chosen, and is on its way.
 */
export function Review({ preview, categories, today, reading, onFile, send }: { preview: Preview; categories: WithSubcategories[]; today: string; reading: boolean; onFile: (file: File) => void; send: (input: ApplyInput) => Promise<string | null> }) {
  const box = useRef<HTMLDivElement>(null);
  const [ticked, setTicked] = useState(() => firstTicked(preview));
  const [choices, setChoices] = useState(() => firstChoices(preview));
  /** The line that the table changed last: the others of its shop may take the same. */
  const [last, setLast] = useState<number | null>(null);
  const [spread, setSpread] = useState<Spread | null>(null);
  /** What a screen reader is told of what moved. */
  const [heard, setHeard] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();
  const { open: opened, opener, show, closed } = useSheet();
  const [line, setLine] = useState<number | null>(null);
  /** Where the focus goes when the sheet is away, when that is not back to what opened it. */
  const after = useRef<(() => void) | null>(null);

  const rows = useMemo(() => launchable(preview), [preview]);
  const table = useMemo(() => inTable(preview), [preview]);
  const { going, out, why } = useMemo(() => inAndOut(preview, ticked), [preview, ticked]);
  const changed = useMemo(() => isChanged(preview, ticked, choices, categories), [preview, ticked, choices, categories]);
  const without = useCallback((r: PreviewRow) => !choices.get(r.line)?.category, [choices]);
  const lacks = rows.filter((r) => ticked.has(r.line) && without(r)).length;
  const unset = preview.toLaunch.filter(without);
  const ready = preview.toLaunch.filter((r) => !without(r));
  const asking = unset.filter((r) => ticked.has(r.line)).length;

  const rowOf = (n: number | null) => rows.find((r) => r.line === n);
  const changedRow = rowOf(last);
  const offered = changedRow ? takers(changedRow, choices.get(changedRow.line)!, rows, choices, categories) : null;
  const offer = changedRow && offered ? { line: changedRow.line, count: offered.lines.length } : null;

  /** The layout that is seen: that of a phone or the table. */
  const seen = () => [...(box.current?.querySelectorAll<HTMLElement>("[data-layout]") ?? [])].find((e) => e.checkVisibility());
  const controlOf = (e: Element | null | undefined) => e?.closest<HTMLElement>("button, select") ?? null;
  const focusLine = (n: number) => controlOf(seen()?.querySelector(`[data-choose="${n}"]`))?.focus();

  const toggle = useCallback((n: number) => {
    setTicked((was) => {
      const next = new Set(was);
      if (!next.delete(n)) next.add(n);
      return next;
    });
    setSpread(null);
  }, []);
  const change = useCallback((n: number, choice: Choice) => {
    setChoices((was) => choose(was, [n], choice));
    setLast(n);
    setSpread(null);
  }, []);
  const open = useCallback(
    (n: number, from?: HTMLElement) => {
      const pressed = from ?? [...document.querySelectorAll(`[data-choose="${n}"]`)].find((e) => e.checkVisibility())?.closest<HTMLElement>("button");
      setLine(n);
      show(pressed ?? undefined);
    },
    [show],
  );
  /** Gives the choice of a line to others too, and keeps what they had. */
  const give = (from: number, own: Choice, also: { lines: number[]; choice: Choice } | null) => {
    setChoices((was) => choose(choose(was, [from], own), also?.lines ?? [], also?.choice ?? own));
    setSpread(also && { from, ...also, before: choices });
  };
  const alsoNow = useRef<Does["also"]>(() => {});
  useEffect(() => {
    alsoNow.current = (n) => {
      if (!offered) return;
      give(n, choices.get(n)!, offered);
      setHeard(alsoDone(offered.lines.length));
      focusLine(n);
    };
  });
  const also = useCallback((n: number) => alsoNow.current(n), []);
  const undo = () => {
    if (!spread) return;
    setChoices((was) => putBack(was, spread.lines, spread.choice, spread.before));
    setSpread(null);
    setHeard("Desfeito.");
    focusLine(spread.from);
  };

  const done = (row: PreviewRow, choice: Choice, others: { lines: number[]; choice: Choice } | null) => {
    const wasLacking = unset.some((r) => r.line === row.line);
    give(row.line, choice, others);
    setLast(null);
    const words = others ? alsoDone(others.lines.length) : "";
    const got = new Set([...(choice.category ? [row.line] : []), ...(others?.lines ?? [])]);
    const left = unset.filter((r) => !got.has(r.line));
    const next = nextLacking([...left.map((r) => r.line), row.line].sort((a, b) => a - b), row.line);
    after.current = () => {
      if (!wasLacking || !choice.category) return setHeard(words);
      const on = left.filter((r) => ticked.has(r.line)).length;
      setHeard(`${row.description} foi para “Prontas para entrar”. ${words} ${on > 0 ? `${lackingLines(on)}.` : "Nenhuma linha sem categoria."}`.replace("  ", " "));
      const place = seen();
      // In the table nothing moved.
      if (place?.dataset.layout !== "phone") return;
      (next === null ? place.querySelector<HTMLElement>("[data-ready] h2") : controlOf(place.querySelector(`[data-choose="${next}"]`)))?.focus();
    };
  };

  /** To the first ticked line with no category, wherever it is. */
  const goToLacking = () => {
    const mark = seen()?.querySelector("[data-lacks]");
    const fold = mark?.closest("details");
    if (fold) fold.open = true;
    const control = controlOf(mark);
    control?.scrollIntoView({ block: "center", behavior: "instant" });
    control?.focus({ preventScroll: true });
  };

  const save = () =>
    startSaving(async () => {
      setError(null);
      setError(await send(toApply(preview, preview, ticked, choices, categories)));
    });

  const told = { categories, year: today.slice(0, 4), many: preview.cards.length > 1 };
  const does = { toggle, open, change, also };
  const phone = (some: PreviewRow[], whole = false) => some.map((r) => <PhoneLine key={r.line} r={r} on={ticked.has(r.line)} choice={choices.get(r.line)!} whole={whole} {...told} {...does} />);
  const tableOf = (some: PreviewRow[], label: string, more: Partial<React.ComponentProps<typeof LinesTable>> = {}) => <LinesTable rows={some} label={label} ticked={ticked} choices={choices} offer={offer} {...told} {...does} {...more} />;

  const { duplicates, earlierMissing, earlierFound, ignored } = preview;
  const nothing = preview.toLaunch.length === 0 ? <Empty>Nada novo nesta fatura.</Empty> : null;
  const groups = (inside: { earlier: React.ReactNode; ignored: React.ReactNode }) => (
    <div className="flex flex-col">
      {earlierMissing.length + earlierFound.length > 0 ? (
        <GroupFold title="Parcelas de compras anteriores" count={earlierMissing.length + earlierFound.length} open={earlierMissing.length > 0}>
          {inside.earlier}
        </GroupFold>
      ) : null}
      {ignored.length > 0 ? (
        <GroupFold title="Ignorados" count={ignored.length}>
          {inside.ignored}
        </GroupFold>
      ) : null}
    </div>
  );

  const invoice = (
    <>
      <InvoiceCard preview={preview} today={today} going={going} out={out} why={why} changed={changed} reading={reading} onFile={onFile} />
      {preview.invoiceTotal === null ? (
        <Notice kind="info">Este arquivo não traz o total da fatura. Para ele entrar no que sai da conta, gere o CSV de novo com a skill atualizada.</Notice>
      ) : null}
      {preview.importedBefore ? (
        <Notice kind="warning">Esta fatura já foi importada antes, em {preview.importedBefore}.</Notice>
      ) : preview.others.length > 0 ? (
        <p className="text-muted">{otherInvoice(preview.bank, preview.others, preview.cards)}</p>
      ) : null}
    </>
  );
  const problem = error ? (
    <Notice kind="danger" role="alert">
      {error}
    </Notice>
  ) : null;
  const spreadLine = spread ? <DoneLine text={alsoDone(spread.lines.length)} undoing={false} undo={undo} className="w-full" /> : null;
  const importButton = (words: string, look: string) => (
    <WorkButton kind="primary" onClick={save} pending={saving} waiting="Importando…" disabled={going.count === 0 || lacks > 0 || reading} className={`min-h-field ${look}`}>
      {words}
    </WorkButton>
  );
  const row = opened ? rowOf(line) : undefined;

  return (
    <LeavePage>
      <div ref={box} data-unsaved={changed ? "" : undefined} className="flex min-w-0 grow flex-col">
        <p role="status" className="sr-only">
          {heard}
        </p>

        <div data-layout="phone" className="flex min-w-0 grow flex-col gap-section broad:hidden">
          <div className="flex flex-col gap-3">{invoice}</div>
          {unset.length > 0 ? (
            <Surface as="section" on={asking > 0 ? "warning" : "well"} className={`flex min-w-0 flex-col gap-1 ${asking > 0 ? "border-l-3 border-warning-mark" : ""}`}>
              <h2 className={`text-title-3 ${asking > 0 ? "text-warning" : ""}`}>{asking > 0 ? lackingLines(asking) : "Sem categoria"}</h2>
              <Rows>
                {unset.map((r) => (
                  <LackingLine key={r.line} r={r} on={ticked.has(r.line)} year={told.year} many={told.many} {...does} />
                ))}
              </Rows>
            </Surface>
          ) : null}
          {ready.length > 0 || nothing ? (
            <div data-ready>
              <Block title="Prontas para entrar" count={nothing ? undefined : tickedWords(ready, ticked)}>
                {nothing ?? <p className="-mt-1 text-label font-normal text-muted">Toque numa linha para mudar a categoria.</p>}
                <Rows>{phone(ready)}</Rows>
              </Block>
            </div>
          ) : null}
          {duplicates.length > 0 ? (
            <Block title="Parece já lançado" count={linesWords(duplicates.length)}>
              <Rows>{phone(duplicates)}</Rows>
            </Block>
          ) : null}
          {groups({
            earlier: (
              <Rows>
                {phone(earlierMissing, true)}
                <StillLines rows={earlierFound}>{foundWords}</StillLines>
              </Rows>
            ),
            ignored: (
              <Rows>
                <StillLines rows={ignored}>{ignoredWords}</StillLines>
              </Rows>
            ),
          })}
          <ActionStrip of="beside">
            {spreadLine}
            {problem}
            <div className="flex w-full items-center justify-between gap-3">
              <div className="flex min-w-0 flex-col">
                <span className={`font-semibold whitespace-nowrap ${stripAmount}`}>{formatMoney(going.amount)}</span>
                <span className="text-label font-normal text-muted">
                  {linesWords(going.count)}
                  {lacks > 0 ? (
                    <>
                      {" · "}
                      <button type="button" onClick={goToLacking} className="press relative rounded-tag text-left font-semibold text-warning after:absolute after:-inset-x-2 after:-top-6 after:-bottom-2.5">
                        {lacking(lacks)}
                      </button>
                    </>
                  ) : null}
                </span>
              </div>
              {importButton("Importar", "shrink-0 fit-body/5.5")}
            </div>
          </ActionStrip>
        </div>

        <div data-layout="table" className="hidden broad:block">
          <Columns
            side
            left={
              <>
                <Block title="Vão entrar" count={nothing ? undefined : tickedWords(preview.toLaunch, ticked)}>
                  {nothing ?? tableOf(table, "Vão entrar")}
                </Block>
                {duplicates.length > 0 ? (
                  <Block title="Parece já lançado" count={linesWords(duplicates.length)}>
                    {tableOf(duplicates, "Parece já lançado")}
                  </Block>
                ) : null}
                {groups({
                  earlier: tableOf(earlierMissing, "Parcelas de compras anteriores", { whole: true, still: { rows: earlierFound, says: foundWords } }),
                  ignored: tableOf([], "Ignorados", { still: { rows: ignored, says: ignoredWords } }),
                })}
              </>
            }
            right={
              <div className="flex flex-col gap-3">
                {invoice}
                {problem}
                {importButton(going.count === 0 ? "Importar" : `Importar ${linesWords(going.count)}`, "w-full")}
                {lacks > 0 ? (
                  <button type="button" onClick={goToLacking} className="press min-h-control self-center rounded-tag text-label text-warning">
                    {lackingLines(lacks)}.
                  </button>
                ) : null}
                {spreadLine}
              </div>
            }
          />
        </div>

        {row ? (
          <LineSheet
            key={row.line}
            row={row}
            choice={choices.get(row.line)!}
            rows={rows}
            choices={choices}
            categories={categories}
            today={today}
            opener={opener}
            done={(choice, others) => done(row, choice, others)}
            closed={() => {
              closed();
              after.current?.();
              after.current = null;
            }}
          />
        ) : null}
      </div>
    </LeavePage>
  );
}

/** What the invoice asks to be paid, and what of the file goes in and stays out, to compare with the paper. */
function InvoiceCard({ preview, today, going, out, why, changed, reading, onFile }: { preview: Preview; today: string; going: { count: number; amount: number }; out: number; why: { words: string; amount: number }[]; changed: boolean; reading: boolean; onFile: (file: File) => void }) {
  const { open, opener, show, closed } = useSheet();
  /** The control waits for the answer: what was changed would go with the file. */
  const [asked, setAsked] = useState<HTMLInputElement | null>(null);
  const sure = useRef(false);
  const name = useId();
  return (
    <Surface as="section" tabIndex={-1} data-start aria-labelledby={name} className="flex min-w-0 flex-col gap-2">
      <div className="flex flex-wrap items-start justify-between gap-x-3">
        <div className="min-w-0 flex-1 basis-40">
          <h2 id={name} className="text-title-3">
            {invoiceName(preview.bank, preview.cards)}
          </h2>
          <p className="text-label font-normal text-muted">{invoiceDays(preview.invoiceClosedOn, preview.invoiceDueOn, today)}</p>
        </div>
        <FileInput
          busy={reading}
          onFile={onFile}
          hold={(input) => {
            const ask = changed && !sure.current;
            sure.current = false;
            if (ask) setAsked(input);
            return ask;
          }}
          className={`${button.text} -mt-2.5 desk:-mt-1.5`}
        >
          {reading ? <Spinner size={16} /> : null}
          {reading ? "Lendo…" : "Trocar arquivo"}
        </FileInput>
      </div>
      {preview.invoiceTotal === null ? null : (
        <div>
          <p className="sr-only">Total da fatura</p>
          <Figure as="words" value={formatMoney(Number(preview.invoiceTotal))} />
        </div>
      )}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,7rem),1fr))] gap-x-4 gap-y-2 border-t border-line pt-3">
        <Figure as="words" size="m" label="Vão entrar" value={formatMoney(going.amount)} note={linesWords(going.count)} />
        <div className="flex flex-col items-start">
          <Figure as="words" size="m" label="Ficam de fora" value={linesWords(out)} className="w-full" />
          {out > 0 ? (
            <button ref={opener} type="button" aria-haspopup="dialog" aria-label="Ver por que ficam de fora" onClick={(e) => show(e.currentTarget)} className={`${button.text} -my-2.5 text-meta! desk:-my-1.5`}>
              ver por quê
            </button>
          ) : null}
        </div>
      </div>
      {open ? (
        <Sheet title="Ficam de fora" size={FIT} closed={closed} opener={opener}>
          <div className={sheetBody}>
            <Rows>
              {why.map(({ words, amount }) => (
                <Row key={words} title={words} trail={<span className="font-semibold whitespace-nowrap">{formatMoney(amount)}</span>} />
              ))}
            </Rows>
            <p className="text-meta text-muted">O arquivo tem {linesWords(preview.rowCount)}.</p>
          </div>
        </Sheet>
      ) : null}
      {asked ? (
        <Discard
          answer={(discard) => {
            setAsked(null);
            if (!discard) return;
            sure.current = true;
            asked.click();
          }}
        />
      ) : null}
    </Surface>
  );
}
