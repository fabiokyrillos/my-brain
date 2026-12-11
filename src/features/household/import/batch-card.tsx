"use client";

import { useActionState, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/lib/preferences";

import type { HouseholdDecisionState } from "../actions";
import type { HouseholdProposalOutcome } from "../proposal";
import { formatImportMoney, selectionTotals, type ImportBatchLine, type ImportBatchProposal } from "./batch";
import { householdImportCopy } from "./copy";

/**
 * A batch read from a CSV file, under the message that offers it (ADR-209).
 *
 * The figures at the top are the database's (`casa.brain_import_preview`).
 * While the batch waits, the owner ticks lines, picks a category for a line
 * that has none, and picks the origin (or account) for lines that name none;
 * the line under the buttons adds up what is ticked, in cents, so he sees what
 * the click would write. Lines Casa already has start unticked; lines with no
 * category start unticked and wait for his choice.
 *
 * What the form sends is the selection only. Dates, descriptions and amounts
 * are read on the server from the stored proposal (`decideHouseholdProposal`).
 * Once decided, what is drawn comes from `casa.brain_write_status`.
 */
const REJECTED_SHOWN = 50;

export function HouseholdImportBatchCard({
  action,
  locale,
  messageId,
  outcome,
  proposal,
}: {
  action: (state: HouseholdDecisionState, formData: FormData) => Promise<HouseholdDecisionState>;
  locale: Locale;
  messageId: string;
  outcome: HouseholdProposalOutcome;
  proposal: ImportBatchProposal;
}) {
  const copy = householdImportCopy[locale].card;
  const money = (amount: number) => formatImportMoney(amount, locale);
  const [state, submit, pending] = useActionState(action, { status: "idle" } as HouseholdDecisionState);

  const [include, setInclude] = useState<ReadonlySet<number>>(
    () => new Set(proposal.lines.filter((line) => line.duplicate === null && line.category !== null).map((line) => line.i)),
  );
  const [categories, setCategories] = useState<Readonly<Record<number, string>>>({});
  const isExpense = proposal.file.kind === "expense";
  const [defaultOrigin, setDefaultOrigin] = useState(proposal.vocabulary.origins[0] ?? "");
  const [defaultAccount, setDefaultAccount] = useState(proposal.vocabulary.accounts[0] ?? "");

  const groups = useMemo(() => {
    const duplicates: ImportBatchLine[] = [];
    const uncategorized: ImportBatchLine[] = [];
    const ready: ImportBatchLine[] = [];
    for (const line of proposal.lines) {
      if (line.duplicate !== null) duplicates.push(line);
      else if (line.category === null) uncategorized.push(line);
      else ready.push(line);
    }
    return { duplicates, uncategorized, ready };
  }, [proposal.lines]);

  const includeList = useMemo(() => [...include].sort((a, b) => a - b), [include]);
  const totals = useMemo(() => selectionTotals(proposal, includeList, categories), [proposal, includeList, categories]);
  const needsDefault = proposal.lines.some((line) => include.has(line.i) && (isExpense ? line.origin === null : line.account === null));

  const toggle = (i: number, on: boolean) =>
    setInclude((current) => {
      const next = new Set(current);
      if (on) next.add(i);
      else next.delete(i);
      return next;
    });
  const choose = (i: number, category: string) => {
    setCategories((current) => {
      const next = { ...current };
      if (category) next[i] = category;
      else delete next[i];
      return next;
    });
    if (category) toggle(i, true);
  };

  const title = isExpense ? copy.titleExpense : copy.titleIncome;
  const summaryRows: [string, string][] = [
    [copy.file, proposal.file.name],
    [copy.read, copy.lines(proposal.summary.lines)],
    [copy.ready, `${copy.lines(proposal.summary.count)} · ${money(proposal.summary.total)}`],
    ...(proposal.summary.duplicates.count > 0
      ? ([[copy.duplicates, `${copy.lines(proposal.summary.duplicates.count)} · ${money(proposal.summary.duplicates.total)}`]] as [string, string][])
      : []),
    ...(proposal.summary.uncategorized > 0 ? ([[copy.uncategorized, copy.lines(proposal.summary.uncategorized)]] as [string, string][]) : []),
    ...(proposal.rejectedCount > 0 ? ([[copy.rejected, copy.lines(proposal.rejectedCount)]] as [string, string][]) : []),
  ];

  const lineLabel = (line: ImportBatchLine) =>
    `${formatDay(line.date, locale)} · ${line.description} · ${money(line.amount)}`;

  const categorySelect = (line: ImportBatchLine) => (
    <select
      aria-label={`${copy.category}: ${line.description}`}
      onChange={(event) => choose(line.i, event.currentTarget.value)}
      value={categories[line.i] ?? ""}
    >
      <option value="">{copy.chooseCategory}</option>
      {proposal.vocabulary.categories.map((category) => (
        <option key={category} value={category}>
          {category}
        </option>
      ))}
    </select>
  );

  const lineRow = (line: ImportBatchLine, extra: React.ReactNode) => (
    <li key={line.i}>
      <label>
        <input checked={include.has(line.i)} onChange={(event) => toggle(line.i, event.currentTarget.checked)} type="checkbox" />
        <span>{lineLabel(line)}</span>
      </label>
      {extra}
    </li>
  );

  return (
    <section aria-label={title} className="household-proposal household-import-batch" data-state={outcome.state}>
      <h3>{title}</h3>
      <dl>
        {summaryRows.map(([term, value]) => (
          <div key={term}>
            <dt>{term}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {proposal.already ? <p className="household-import-note">{copy.already(formatInstantDay(proposal.already.at, locale))}</p> : null}

      {outcome.state === "applied" ? (
        <>
          <p className="household-proposal-outcome" role="status">
            {outcome.batch ? copy.applied(outcome.batch.count, money(outcome.batch.total)) : copy.applied(0, money(0))}
            {outcome.batch && outcome.batch.skipped > 0 ? ` ${copy.skipped(outcome.batch.skipped)}` : ""}
          </p>
          {outcome.undoable ? (
            <form action={submit} className="household-proposal-actions">
              <input name="locale" type="hidden" value={locale} />
              <input name="messageId" type="hidden" value={messageId} />
              <Button disabled={pending} loading={pending} name="decision" size="sm" type="submit" value="undo" variant="ghost">
                {pending ? copy.undoing : copy.undo}
              </Button>
              {state.status === "failed" ? <p role="alert">{copy.failed}</p> : null}
              {state.status === "refused" ? <p role="alert">{copy.undoRefused}</p> : null}
            </form>
          ) : null}
        </>
      ) : null}
      {outcome.state === "undone" ? <p className="household-proposal-outcome" role="status">{copy.undone}</p> : null}
      {outcome.state === "removed" ? <p className="household-proposal-outcome" role="status">{copy.removed}</p> : null}
      {outcome.state === "cancelled" ? <p className="household-proposal-outcome" role="status">{copy.cancelled}</p> : null}

      {outcome.state === "pending" ? (
        <form action={submit} className="household-import-review">
          <input name="locale" type="hidden" value={locale} />
          <input name="messageId" type="hidden" value={messageId} />
          <input name="include" type="hidden" value={includeList.join(",")} />
          {Object.entries(categories).map(([i, category]) => (
            <input key={i} name={`category-${i}`} type="hidden" value={category} />
          ))}

          {groups.uncategorized.length > 0 ? (
            <fieldset>
              <legend>{copy.sectionUncategorized(groups.uncategorized.length)}</legend>
              <ul>
                {groups.uncategorized.map((line) =>
                  lineRow(
                    line,
                    <span className="household-import-choice">
                      {categorySelect(line)}
                      {line.fileCategory ? <small>{`${copy.fileSaid}: ${line.fileCategory}`}</small> : null}
                      {line.suggestion ? <small>{`${copy.suggestion}: ${line.suggestion}`}</small> : null}
                    </span>,
                  ),
                )}
              </ul>
            </fieldset>
          ) : null}

          {groups.duplicates.length > 0 ? (
            <details>
              <summary>{copy.sectionDuplicates(groups.duplicates.length)}</summary>
              <ul>
                {groups.duplicates.map((line) =>
                  lineRow(
                    line,
                    <span className="household-import-choice">
                      <small>
                        {`${copy.sameAs}: ${formatDay(line.duplicate!.date, locale)} · ${line.duplicate!.description} · ${money(line.duplicate!.amount)}`}
                      </small>
                      {line.category === null && include.has(line.i) ? categorySelect(line) : null}
                    </span>,
                  ),
                )}
              </ul>
            </details>
          ) : null}

          {groups.ready.length > 0 ? (
            <details>
              <summary>{copy.sectionReady(groups.ready.length)}</summary>
              <ul>{groups.ready.map((line) => lineRow(line, <small>{line.category}</small>))}</ul>
            </details>
          ) : null}

          {proposal.rejectedCount > 0 ? (
            <details>
              <summary>{copy.sectionRejected(proposal.rejectedCount)}</summary>
              <ul>
                {proposal.rejected.slice(0, REJECTED_SHOWN).map((rejected) => (
                  <li key={rejected.row}>{`${copy.row(rejected.row)}: ${copy.reasons[rejected.reason]}`}</li>
                ))}
                {proposal.rejectedCount > REJECTED_SHOWN ? <li>{copy.more(proposal.rejectedCount - REJECTED_SHOWN)}</li> : null}
              </ul>
            </details>
          ) : null}

          {needsDefault && isExpense && proposal.vocabulary.origins.length > 0 ? (
            <label className="household-import-default">
              <span>{copy.defaultOrigin}</span>
              <select name="defaultOrigin" onChange={(event) => setDefaultOrigin(event.currentTarget.value)} value={defaultOrigin}>
                {proposal.vocabulary.origins.map((origin) => (
                  <option key={origin} value={origin}>
                    {origin || "—"}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          {needsDefault && !isExpense && proposal.vocabulary.accounts.length > 0 ? (
            <label className="household-import-default">
              <span>{copy.defaultAccount}</span>
              <select name="defaultAccount" onChange={(event) => setDefaultAccount(event.currentTarget.value)} value={defaultAccount}>
                {proposal.vocabulary.accounts.map((account) => (
                  <option key={account} value={account}>
                    {account}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          <p className="household-import-selected" aria-live="polite">
            {copy.selected(totals.count, money(totals.total))}
            {totals.uncategorized > 0 ? ` ${copy.needsCategory(totals.uncategorized)}` : ""}
          </p>
          {totals.byCategory.length > 0 ? (
            <ul className="household-import-by-category">
              {totals.byCategory.map((group) => (
                <li key={group.category}>
                  <span>{group.category}</span>
                  <span>{`${group.count} · ${money(group.total)}`}</span>
                </li>
              ))}
            </ul>
          ) : null}

          <div className="household-proposal-actions">
            <Button
              disabled={pending || totals.count === 0 || totals.uncategorized > 0}
              loading={pending}
              name="decision"
              size="sm"
              type="submit"
              value="confirm"
              variant="secondary"
            >
              {pending ? copy.working : copy.confirm}
            </Button>
            <Button disabled={pending} name="decision" size="sm" type="submit" value="cancel" variant="ghost">
              {copy.cancel}
            </Button>
            {state.status === "failed" ? <p role="alert">{copy.failed}</p> : null}
            {state.status === "refused" ? <p role="alert">{copy.refused}</p> : null}
            {state.status === "incomplete" ? <p role="alert">{copy.incomplete}</p> : null}
            {state.status === "unavailable" ? <p role="alert">{copy.unavailable}</p> : null}
          </div>
        </form>
      ) : null}
    </section>
  );
}

/** A calendar date with no time in it: formatted in UTC so no zone can move it. */
function formatDay(isoDate: string, locale: Locale): string {
  return new Intl.DateTimeFormat(locale, { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${isoDate}T00:00:00Z`),
  );
}

function formatInstantDay(instant: string, locale: Locale): string {
  const date = new Date(instant);
  if (Number.isNaN(date.getTime())) return instant;
  return new Intl.DateTimeFormat(locale, { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Sao_Paulo" }).format(date);
}
