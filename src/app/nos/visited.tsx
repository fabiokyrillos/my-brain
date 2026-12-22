import type { SupabaseClient } from "@supabase/supabase-js";
import { dayText } from "@/lib/house";
import { type RegionKind, readCountries, readMarks, readVisited, regionName, tripsByRegion } from "@/lib/trips";
import { BRAZIL_STATES } from "@/lib/vocab";
import { type Region, Regions } from "./regions";

/** "Países e estados": what `visited_overview` says, on the two maps and in two lists. */
export async function VisitedView({ db }: { db: SupabaseClient }) {
  const [visited, countries, marks, trips] = await Promise.all([readVisited(db), readCountries(db), readMarks(db), tripsByRegion(db)]);
  const regions = (kind: RegionKind): Region[] =>
    visited
      .filter((v) => v.kind === kind)
      .map((v) => ({
        code: v.code,
        name: regionName(v),
        flag: v.flag,
        since: v.first_on && dayText(v.first_on, "long", true),
        trips: v.by_trip ? (trips.get(`${kind}:${v.code}`) ?? []) : null,
        marked: v.marked,
        notes: marks.find((m) => m.kind === kind && m.code === v.code)?.notes ?? null,
      }))
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  const [been, states] = [regions("country"), regions("state")];
  const figure = (n: number, one: string, many: string) => (
    <div className="flex flex-1 flex-col rounded-card bg-surface px-3 py-2">
      <dd className="order-first text-heading font-display font-bold">{n}</dd>
      <dt className="text-meta text-muted">{n === 1 ? one : many}</dt>
    </div>
  );

  return (
    <>
      <dl className="flex gap-2">
        {figure(been.length, "país", "países")}
        {figure(states.length, "estado do Brasil", "estados do Brasil")}
      </dl>
      <Regions kind="country" title="Mundo" visited={been} options={countries} />
      <Regions kind="state" title="Brasil" visited={states} options={Object.entries(BRAZIL_STATES).map(([code, name]) => ({ code, name, flag: null }))} />
    </>
  );
}
