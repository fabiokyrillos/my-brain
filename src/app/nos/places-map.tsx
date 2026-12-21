import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { rows } from "@/lib/house";
import { type Place, formatRating, placeKind, placeLabel } from "@/lib/us";
import { PinMap } from "./pin-map";
import { card } from "./styles";

/** The credit OpenStreetMap asks for wherever its data is shown. */
export function Credit() {
  return (
    <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="text-xs text-neutral-500 underline">
      © colaboradores do OpenStreetMap
    </a>
  );
}

/** "Mapa": the places that have a pin, on the map; under it, the others, each with a link to its edit. */
export async function PlacesMap({ db, places, focus }: { db: SupabaseClient; places: Place[]; focus: string }) {
  const positions = await rows<{ id: string; latitude: number; longitude: number }>(
    db.from("places").select("id, latitude, longitude").not("latitude", "is", null).not("longitude", "is", null),
    "pins",
  );
  const pins = places.flatMap((p) => {
    const at = positions.find((x) => x.id === p.place_id);
    if (!at) return [];
    const facts = [placeKind(p.kind), p.average_rating === null ? "sem nota" : `média ${formatRating(p.average_rating)}`].join(" · ");
    return [{ id: p.place_id, name: p.name, facts, wished: p.wants_to_go, latitude: at.latitude, longitude: at.longitude }];
  });
  const missing = places.filter((p) => !pins.some((x) => x.id === p.place_id));

  return (
    <>
      {pins.length > 0 ? <PinMap pins={pins} focus={focus} /> : null}
      {pins.length === 0 && places.length > 0 ? <p className="text-neutral-500">Nenhum destes lugares tem pino ainda.</p> : null}
      {missing.length > 0 ? (
        <section className="flex flex-col gap-2">
          <h2 className="font-medium">Ainda sem pino</h2>
          <p className="text-sm text-neutral-500">Abra o lugar, toque em &quot;Buscar dados&quot;, confira e salve.</p>
          <ul className="flex flex-col gap-2">
            {missing.map((p) => (
              <li key={p.place_id} className={card}>
                <Link href={`/nos?ver=lugares&lugar=${p.place_id}&editar=1#editar`} className="block px-3 py-2 break-words">
                  {placeLabel(p)}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
