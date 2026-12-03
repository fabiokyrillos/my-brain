import type { Locale } from "@/lib/preferences";
import { HOUSEHOLD_HREF } from "@/features/shell/household-link";
import type { HouseholdHomeSummary } from "./home-summary";

/**
 * The household panel on Hoje (ADR-198): the month's spending, the chores that
 * are late, what is left to buy and the next trip, read from Casa Amor Fluxo.
 *
 * Presentation only. Every number arrives computed by the database
 * (`home-summary.ts`); this formats money and dates for the locale and decides
 * which rows have something to say. A row with nothing to report is not drawn:
 * "0 tarefas atrasadas" is a line the owner has to read to learn nothing.
 *
 * The amounts are in Brazilian reais in both locales. That is the currency the
 * household's records are kept in, not a display preference.
 */
export const householdPanelCopy = {
  "pt-BR": {
    title: "Casa",
    open: "Abrir a Casa",
    spent: "Gasto no mês",
    entries: (count: number) => (count === 1 ? "1 lançamento" : `${count} lançamentos`),
    overdue: "Tarefas atrasadas",
    days: (count: number) => (count === 1 ? "1 dia" : `${count} dias`),
    dueToday: "Vencem hoje",
    shopping: "Para comprar",
    items: (count: number) => (count === 1 ? "1 item" : `${count} itens`),
    nextTrip: "Próxima viagem",
    inDays: (count: number) => (count === 0 ? "hoje" : count === 1 ? "amanhã" : `em ${count} dias`),
  },
  en: {
    title: "Household",
    open: "Open Household",
    spent: "Spent this month",
    entries: (count: number) => (count === 1 ? "1 entry" : `${count} entries`),
    overdue: "Overdue chores",
    days: (count: number) => (count === 1 ? "1 day" : `${count} days`),
    dueToday: "Due today",
    shopping: "To buy",
    items: (count: number) => (count === 1 ? "1 item" : `${count} items`),
    nextTrip: "Next trip",
    inDays: (count: number) => (count === 0 ? "today" : count === 1 ? "tomorrow" : `in ${count} days`),
  },
} as const;

export function formatHouseholdMoney(amount: number, locale: Locale): string {
  return new Intl.NumberFormat(locale, { style: "currency", currency: "BRL" }).format(amount);
}

/** A calendar date with no time in it: formatted in UTC so no zone can move it. */
export function formatHouseholdDay(isoDate: string, locale: Locale): string {
  return new Intl.DateTimeFormat(locale, { day: "2-digit", month: "2-digit", timeZone: "UTC" }).format(
    new Date(`${isoDate}T00:00:00Z`),
  );
}

export function HouseholdHomePanel({ summary, locale }: { summary: HouseholdHomeSummary; locale: Locale }) {
  const copy = householdPanelCopy[locale];
  const listedOverdue = summary.choresOverdue;
  const unlisted = summary.choresOverdueCount - listedOverdue.length;

  return (
    <section className="home-section" aria-label={copy.title}>
      <header>
        <div className="home-section-title">
          <h2>{copy.title}</h2>
        </div>
        {/* A plain anchor: Casa is another deployment behind a rewrite (ADR-197). */}
        <a className="panel-view-all" href={HOUSEHOLD_HREF}>{copy.open}</a>
      </header>
      <dl className="home-household">
        <div>
          <dt>{copy.spent}</dt>
          <dd>
            <strong>{formatHouseholdMoney(summary.expenseTotal, locale)}</strong>
            <small>{copy.entries(summary.expenseCount)}</small>
          </dd>
        </div>
        {summary.choresOverdueCount > 0 ? (
          <div>
            <dt>{copy.overdue}</dt>
            <dd>
              <strong>{summary.choresOverdueCount}</strong>
              <small>
                {listedOverdue.map((chore) => `${chore.title} (${copy.days(chore.daysOverdue)})`).join(", ")}
                {unlisted > 0 ? ` +${unlisted}` : ""}
              </small>
            </dd>
          </div>
        ) : null}
        {summary.choresDueToday > 0 ? (
          <div>
            <dt>{copy.dueToday}</dt>
            <dd><strong>{summary.choresDueToday}</strong></dd>
          </div>
        ) : null}
        {summary.shoppingOpenCount > 0 ? (
          <div>
            <dt>{copy.shopping}</dt>
            <dd><strong>{copy.items(summary.shoppingOpenCount)}</strong></dd>
          </div>
        ) : null}
        {summary.nextTrip ? (
          <div>
            <dt>{copy.nextTrip}</dt>
            <dd>
              <strong>{summary.nextTrip.name}</strong>
              <small>
                {`${copy.inDays(summary.nextTrip.daysUntil)} · ${formatHouseholdDay(summary.nextTrip.startDate, locale)}`}
              </small>
            </dd>
          </div>
        ) : null}
      </dl>
    </section>
  );
}
