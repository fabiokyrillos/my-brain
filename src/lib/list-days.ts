import { type DayTotals, type Filters, formatMoney, signedMoney } from "./finance.ts";
import { longDay, weekdayName, addDays } from "./time.ts";

// The list of "Lançamentos" by day, as a phone has it: the days, their names and what is said of each. What a day adds up
// to is only what `finance_days` said, never the rows that are on the page. Tested in list-days.test.ts.

type Dated = { occurred_on: string };

/** The rows of a list that is in the order of its dates, one group for each day, in that order. */
export function byDay<T extends Dated>(rows: T[]): { day: string; rows: T[] }[] {
  const days: { day: string; rows: T[] }[] = [];
  for (const row of rows) {
    if (days.at(-1)?.day === row.occurred_on) days.at(-1)!.rows.push(row);
    else days.push({ day: row.occurred_on, rows: [row] });
  }
  return days;
}

/** The filters of a list, from the oldest to the newest day among its rows: what `finance_days` is asked for it. Null for no rows. */
export function spanOf(f: Filters, rows: Dated[]): (Filters & { from: string; to: string }) | null {
  const days = rows.map((r) => r.occurred_on).sort();
  return days.length > 0 ? { ...f, from: days[0], to: days[days.length - 1] } : null;
}

/** "Hoje, 27 de dezembro", "Ontem, 26 de dezembro", "Sexta, 25 de dezembro"; with the year when it is not that of today. */
export function dayWords(day: string, today: string) {
  const weekday = weekdayName(day).replace("-feira", "");
  const name = day === today ? "Hoje" : day === addDays(today, -1) ? "Ontem" : weekday[0].toUpperCase() + weekday.slice(1);
  return `${name}, ${longDay(day, today.slice(0, 4))}`;
}

/** What a day says at its right: what was spent and what was received, each only when there is any; a day whose amounts are all zero says that it spent zero. */
export function daySays({ spent, received }: Pick<DayTotals, "spent" | "received">) {
  return {
    spent: spent !== 0 || received === 0 ? formatMoney(spent) : null,
    received: received !== 0 ? signedMoney(received) : null,
  };
}
