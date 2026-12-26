import type { Metadata } from "next";
import { requireSession } from "@/lib/session";
import { houseToday } from "@/lib/house";
import { TRIP_TABS, COST_ORDER_KEYS, TRIP_VIEW_KEYS } from "@/lib/trip-views";
import { isInside } from "@/lib/areas";
import { oneOf } from "@/lib/vocab";
import { readYear, readYearPart } from "@/lib/year-review";
import { Page, PageHead } from "@/components/page";
import { UsTabs } from "../views";
import { CityView, TIP_FILTERS, TipView } from "./cities";
import { LISTS, PlaceView, PlacesView } from "./places";
import { TRIP_LISTS, TripView, TripsView } from "./trips";
import { YearView } from "./year";
import { YearInFigures } from "./year-figures";

export const metadata: Metadata = { title: "Nós · My Brain" };

// "Buscar dados" waits for a web search, which may take most of a minute.
export const maxDuration = 60;

const VIEWS = ["viagens", "lugares", "retrospectiva"] as const;

export default async function UsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const session = await requireSession();
  const sp = await searchParams;
  const param = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string).trim() : "");
  const view = oneOf(VIEWS, param("ver")) ?? "viagens";
  const year = readYear(param("ano"), houseToday());
  const part = readYearPart(param("parte"));
  const tripsView = () => {
    const db = session.supabase;
    const from = { stop: param("parada"), tab: param("aba") };
    if (param("viagem")) return <TripView db={db} id={param("viagem")} tab={oneOf(TRIP_TABS, param("aba")) ?? "geral"} subcategory={param("subcategoria")} />;
    if (param("dica")) return <TipView db={db} id={param("dica")} from={from} />;
    if (param("cidade")) {
      const filter = { status: oneOf(TIP_FILTERS, param("mostrar")) ?? "fazer", category: param("cat"), mustSee: param("imperdiveis") === "1", query: param("q") };
      return <CityView db={db} id={param("cidade")} f={filter} from={from} />;
    }
    return <TripsView db={db} list={oneOf(TRIP_LISTS, param("lista")) ?? "viagens"} query={param("q")} map={param("mapa") === "brasil" ? "state" : "country"} view={oneOf(TRIP_VIEW_KEYS, param("visao"))} order={oneOf(COST_ORDER_KEYS, param("ordem")) ?? "cara"} />;
  };


  return (
    <Page>
      {/* One place, trip, city or tip, and "Onde já estivemos", have their own head in the place of these. */}
      {isInside("/nos", param) ? null : (
        <>
          <PageHead title="Nós" root />
          <UsTabs />
        </>
      )}

      {view === "retrospectiva" && part === "momentos" ? <YearView session={session} year={year} /> : null}
      {view === "retrospectiva" && part === "numeros" ? <YearInFigures session={session} year={year} /> : null}
      {view === "lugares" && param("lugar") ? <PlaceView db={session.supabase} id={param("lugar")} notice={param("aviso")} editing={param("editar") === "1"} registering={param("registrar") === "1"} /> : null}
      {view === "lugares" && !param("lugar") ? (
        <PlacesView db={session.supabase} query={param("q")} kind={param("tipo")} list={oneOf(LISTS, param("lista")) ?? "visitados"} focus={param("foco")} />
      ) : null}
      {view === "viagens" ? tripsView() : null}
    </Page>
  );
}
