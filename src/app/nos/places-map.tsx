import type { SupabaseClient } from "@supabase/supabase-js";
import { rows } from "@/lib/house";
import type { Pictured } from "@/lib/photos";
import { type Place, placeKind } from "@/lib/us";
import { counted } from "@/lib/text";
import { Block, Empty, Row, Rows } from "@/components/block";
import { button } from "@/components/button";
import { PinMap } from "./pin-map";

/** The credit OpenStreetMap asks for wherever its data is shown. */
export function Credit() {
  return (
    <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className={button.text}>
      © colaboradores do OpenStreetMap
    </a>
  );
}

/** "Mapa": the places that have a pin, on the map; under it, the others, each with a link to its edit. */
export async function PlacesMap({ db, places, photos, focus }: { db: SupabaseClient; places: Place[]; photos: Map<string, Pictured>; focus: string }) {
  const positions = await rows<{ id: string; latitude: number; longitude: number }>(
    db.from("places").select("id, latitude, longitude").not("latitude", "is", null).not("longitude", "is", null),
    "pins",
  );
  const pins = places.flatMap((p) => {
    const at = positions.find((x) => x.id === p.place_id);
    if (!at) return [];
    const facts = [placeKind(p.kind), p.neighborhood].filter(Boolean).join(" · ");
    return [{ id: p.place_id, name: p.name, facts, kind: p.kind, wished: p.wants_to_go, visits: p.visits, pictured: photos.has(p.place_id), latitude: at.latitude, longitude: at.longitude }];
  });
  const missing = places.filter((p) => !pins.some((x) => x.id === p.place_id));

  return (
    <>
      {pins.length > 0 ? <PinMap pins={pins} focus={focus} /> : null}
      {pins.length === 0 && places.length > 0 ? <Empty>Nenhum destes lugares tem pino ainda.</Empty> : null}
      {missing.length > 0 ? (
        <Block title="Ainda sem pino" count={counted(missing.length, "lugar", "lugares")}>
          <p className="text-meta text-muted">Abra o lugar, toque em &quot;Buscar dados&quot;, confira e salve.</p>
          <Rows>
            {missing.map((p) => (
              <Row key={p.place_id} roomy href={`/nos?ver=lugares&lugar=${p.place_id}&editar=1`} title={p.name} meta={p.neighborhood} />
            ))}
          </Rows>
        </Block>
      ) : null}
    </>
  );
}
