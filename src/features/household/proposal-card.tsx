"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import type { Locale } from "@/lib/preferences";
import type { HouseholdDecisionState } from "./actions";
import {
  formatProposalDay,
  formatProposalMoney,
  householdProposalCopy,
  type ChatHouseholdProposal,
  type HouseholdProposalOutcome,
} from "./proposal";

/**
 * A household proposal under the message that made it (ADR-199).
 *
 * It draws what would be written, field by field, and two buttons while the
 * proposal is pending. Once decided there are no buttons at all: the outcome
 * comes from the database (`casa.brain_write_status`), read by the page, so a
 * reload, a second tab and another device all draw the same state. The
 * action's own reply is used only for what the page cannot know: that an
 * attempt just failed.
 */
export function HouseholdProposalCard({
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
  proposal: ChatHouseholdProposal;
}) {
  const copy = householdProposalCopy[locale];
  const [state, submit, pending] = useActionState(action, { status: "idle" } as HouseholdDecisionState);
  const title =
    proposal.kind === "expense"
      ? copy.cardTitleExpense
      : proposal.kind === "income"
        ? copy.cardTitleIncome
        : proposal.kind === "shopping_item" || proposal.kind === "shopping_items"
          ? copy.cardTitleShopping
          : copy.cardTitleChore;

  const rows: [string, string][] =
    proposal.kind === "shopping_item"
      ? [[copy.fields.item, proposal.name], ...(proposal.quantity ? ([[copy.fields.quantity, proposal.quantity]] as [string, string][]) : [])]
      : proposal.kind === "shopping_items"
      ? proposal.items.map((item, index): [string, string] => [`${copy.fields.item} ${index + 1}`, item.quantity ? `${item.name} (${item.quantity})` : item.name])
      : proposal.kind === "income"
      ? [
          [copy.fields.description, proposal.description],
          [copy.fields.amount, formatProposalMoney(proposal.amount, locale)],
          [copy.fields.day, formatProposalDay(proposal.date, locale)],
          [copy.fields.category, proposal.category],
          [copy.fields.account, proposal.account],
        ]
      : proposal.kind === "expense"
      ? [
          [copy.fields.description, proposal.description],
          [copy.fields.amount, formatProposalMoney(proposal.amount, locale)],
          [copy.fields.day, formatProposalDay(proposal.date, locale)],
          [copy.fields.category, proposal.category],
        ]
      : [
          [copy.fields.chore, proposal.title],
          [copy.fields.by, proposal.by ?? copy.you],
          [copy.fields.day, formatProposalDay(proposal.date, locale)],
        ];
  if (outcome.state === "applied" && outcome.nextDue) {
    rows.push([copy.fields.nextDue, formatProposalDay(outcome.nextDue, locale)]);
  }

  return (
    <section aria-label={title} className="household-proposal" data-state={outcome.state}>
      <h3>{title}</h3>
      <dl>
        {rows.map(([term, value]) => (
          <div key={term}>
            <dt>{term}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {outcome.state === "applied" ? <p className="household-proposal-outcome" role="status">{copy.applied}</p> : null}
      {outcome.state === "undone" ? <p className="household-proposal-outcome" role="status">{copy.undone}</p> : null}
      {/*
        ADR-202. The only control on a decided card: it removes exactly what
        this proposal wrote, at most once, and the database says whether it can.
      */}
      {outcome.state === "applied" && outcome.undoable ? (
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
      {outcome.state === "removed" ? <p className="household-proposal-outcome" role="status">{copy.removed}</p> : null}
      {outcome.state === "cancelled" ? <p className="household-proposal-outcome" role="status">{copy.cancelled}</p> : null}
      {outcome.state === "pending" ? (
        <form action={submit} className="household-proposal-actions">
          <input name="locale" type="hidden" value={locale} />
          <input name="messageId" type="hidden" value={messageId} />
          <Button disabled={pending} loading={pending} name="decision" size="sm" type="submit" value="confirm" variant="secondary">
            {pending ? copy.working : copy.confirm}
          </Button>
          <Button disabled={pending} name="decision" size="sm" type="submit" value="cancel" variant="ghost">
            {copy.cancel}
          </Button>
          {state.status === "failed" ? <p role="alert">{copy.failed}</p> : null}
          {state.status === "refused" ? <p role="alert">{copy.refused}</p> : null}
          {state.status === "unavailable" ? <p role="alert">{copy.unavailable}</p> : null}
        </form>
      ) : null}
    </section>
  );
}
