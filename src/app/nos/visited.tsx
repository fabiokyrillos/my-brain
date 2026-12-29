import type { SupabaseClient } from "@supabase/supabase-js";
import { houseToday } from "@/lib/house";
import { monthLabel } from "@/lib/finance";
import type { RegionKind } from "@/lib/regions";
import { readCountries, readMarks, readVisited, regionName, tripsOfRegions, visitedPage } from "@/lib/trips";
import { partOfTrips } from "@/lib/trip-address";
import { BRAZIL_STATES } from "@/lib/vocab";
import { BackLink } from "@/components/back-link";
import { PageHead } from "@/components/page";
import { Segments } from "@/components/tabs";
import { type Region, Regions } from "./regions";

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, "pt-BR");

/** "Onde já estivemos": what `visited_overview` says, on one map at a time and in its list. */
export async function VisitedView({ db, kind }: { db: SupabaseClient; kind: RegionKind }) {
  const [visited, countries, marks, trips] = await Promise.all([readVisited(db), readCountries(db), readMarks(db), tripsOfRegions(db)]);
  const regions = visited
    .filter((v) => v.kind === kind)
    .map((v): Region => {
      const mark = v.marked ? marks.find((m) => m.kind === kind && m.code === v.code) : undefined;
      return {
        code: v.code,
        name: regionName(v),
        flag: v.flag,
        since: v.first_on && `desde ${monthLabel(v.first_on.slice(0, 7))}`,
        trips: v.by_trip ? (trips.get(`${kind}:${v.code}`) ?? []) : [],
        mark: mark ? { date: mark.visited_on, notes: mark.notes } : null,
      };
    })
    .sort(byName);
  const options = kind === "country" ? countries : Object.entries(BRAZIL_STATES).map(([code, name]) => ({ code, name, flag: null }));
  options.sort(byName);

  return (
    <>
      <PageHead title="Onde já estivemos" back={<BackLink href={partOfTrips("mapa")}>Viagens</BackLink>} />
      <Segments
        label="Mapa"
        tabs={[
          { href: visitedPage("country"), label: "Países", active: kind === "country" },
          { href: visitedPage("state"), label: "Brasil", active: kind === "state" },
        ]}
      />
      <Regions key={kind} kind={kind} page={visitedPage(kind)} visited={regions} options={options} today={houseToday()} />
    </>
  );
}
