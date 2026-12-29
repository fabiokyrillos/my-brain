import { BackLink } from "@/components/back-link";
import { Badge } from "@/components/badge";
import { Block, Empty } from "@/components/block";
import { button } from "@/components/button";
import { Placed } from "@/components/columns";
import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { houseToday, rows } from "@/lib/house";
import { type PhotoRow, filesOf, isOldPhoto, photoLinks, placePhotos, thumbOf, withoutThumb } from "@/lib/photos";
import { longAway, offeredPlaces } from "@/lib/places";
import { isId } from "@/lib/text";
import { inMonth, lastTime } from "@/lib/time";
import { PLACE_KINDS, PLACE_KIND_KEYS, oneOf } from "@/lib/vocab";
import { type Place, dayWords, formatRating, linkOf, placeKind, readPlaces, searchDishes, usualCity, visitsText } from "@/lib/us";
import { ClearLink } from "@/components/clear-link";
import { CoverPhoto } from "@/components/cover-photo";
import { EditDialog } from "@/components/edit-dialog";
import { Icon } from "@/components/icons";
import { LiveForm, LiveSearch, SearchBar } from "@/components/live-form";
import { LinkPending } from "@/components/link-pending";
import { Notice } from "@/components/notice";
import { NoticeForm } from "@/components/notice-form";
import { PhotoHead } from "@/components/photo-head";
import { placeStand } from "@/components/stand";
import { SubmitButton } from "@/components/submit-button";
import { Field, Select, inputClass } from "@/components/fields";
import { PageHead } from "@/components/page-head";
import { Opener } from "@/components/sheet";
import { addWish, deletePlace, deleteVisit, editPlace, editVisit } from "./actions";
import { Credit } from "./credit";
import { Photos } from "./photos";
import { PlaceFields } from "./place-fields";
import { type Line, PlaceLists } from "./place-lists";
import { Thumbnails } from "./thumbnails";
import { NewVisit, type SavedVisit, VisitFields } from "./visit-form";
import { WantToGo } from "./want-to-go";

const join = (...parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(" · ");
export const placeHref = (id: string) => `/nos?ver=lugares&lugar=${id}`;
/** "visitados", the page; "quero", the page at "Quero ir"; "mapa", the map, which a wide window has beside the lists. */
export const LISTS = ["visitados", "quero", "mapa"] as const;
export type List = (typeof LISTS)[number];

export async function PlacesView({ db, ...f }: { db: SupabaseClient; query: string; kind: string; list: List; focus: string }) {
  const kind = oneOf(PLACE_KIND_KEYS, f.kind);
  const filtered = Boolean(f.query || kind);
  const map = f.list === "mapa";
  const [all, photos, thumbless, matches, items, positions] = await Promise.all([
    readPlaces(db),
    placePhotos(db),
    withoutThumb(db),
    filtered ? readPlaces(db, { query: f.query, kind }) : null,
    [...f.query].length > 1 ? searchDishes(db, f.query) : [],
    rows<{ id: string; latitude: number; longitude: number }>(db.from("places").select("id, latitude, longitude").not("latitude", "is", null).not("longitude", "is", null), "pins"),
  ]);
  const places = matches ?? all;
  const dishes = kind ? items.filter((d) => all.some((p) => p.place_id === d.place_id && p.kind === kind)) : items;
  const today = houseToday();
  const link = await photoLinks(db, places.flatMap((p) => photos.get(p.place_id) ?? []).map(thumbOf));
  const pins = new Map(positions.map(({ id, latitude, longitude }) => [id, { latitude, longitude }]));
  const lineOf = (p: Place): Line => {
    const photo = photos.get(p.place_id);
    return {
      place_id: p.place_id,
      name: p.name,
      kind: p.kind,
      neighborhood: p.neighborhood,
      wants_to_go: p.wants_to_go,
      visits: p.visits,
      last_visited_on: p.last_visited_on,
      average_rating: p.average_rating,
      where: join(placeKind(p.kind), p.neighborhood),
      been: join(placeKind(p.kind), p.visits > 0 ? visitsText(p.visits) : p.neighborhood, p.last_visited_on && `última ${inMonth(p.last_visited_on, today)}`),
      average: p.average_rating === null ? null : formatRating(p.average_rating),
      picture: photo ? link(thumbOf(photo)) : null,
      pin: pins.get(p.place_id) ?? null,
    };
  };
  const long = filtered ? null : longAway(all, today);
  const href = (to: { map?: boolean; tipo?: string }) => {
    const { map: onMap, tipo } = { map, tipo: kind ?? "", ...to };
    return `/nos?${new URLSearchParams({ ver: "lugares", ...(onMap ? { lista: "mapa" } : {}), ...(f.query ? { q: f.query } : {}), ...(tipo ? { tipo } : {}) })}`;
  };

  return (
    <LiveSearch>
      <PlaceLists
        lines={places.map(lineOf)}
        dishes={dishes.map((d) => ({ id: d.item_id, place: d.place_id, title: d.item, meta: [d.place, lastTime(d.visited_on, today)], rating: d.item_rating === null ? null : formatRating(d.item_rating) }))}
        filtered={filtered}
        none={all.length === 0}
        wanted={f.list === "quero"}
        map={map}
        focus={f.focus}
        away={long ? { line: lineOf(long), words: join(long.last_visited_on && inMonth(long.last_visited_on, today), formatRating(long.average_rating!)) } : null}
        places={{ ...offeredPlaces(all), usualCity: usualCity(all) }}
        today={today}
        search={
          all.length === 0 ? null : (
            <div className="flex flex-wrap items-center gap-2">
              <LiveForm path="/nos" className="min-w-0 flex-1 basis-44">
                <input type="hidden" name="ver" value="lugares" />
                {map ? <input type="hidden" name="lista" value="mapa" /> : null}
                <SearchBar value={f.query} label="Buscar lugar ou prato" placeholder="Lugar ou prato" active={kind ? 1 : 0}>
                  <Select live name="tipo" label="Tipo" options={PLACE_KINDS} value={kind ?? null} empty="Todos os tipos" />
                  {kind ? <ClearLink href={href({ tipo: "" })} /> : null}
                </SearchBar>
              </LiveForm>
              <Link href={href({ map: !map })} className={`relative ${button.secondary} mapped:hidden`}>
                <Icon name={map ? "list" : "pin"} size={20} />
                {map ? "Lista" : "Mapa"}
                <LinkPending />
              </Link>
            </div>
          )
        }
        wish={
          <NoticeForm action={addWish} submit={<SubmitButton className="self-end">Adicionar</SubmitButton>}>
            <PlaceFields short usualCity={usualCity(all)}>
              <Field label="Notas (opcional)">
                <textarea name="notes" rows={2} maxLength={2000} className={inputClass} />
              </Field>
            </PlaceFields>
          </NoticeForm>
        }
        foot={thumbless.length > 0 ? <Thumbnails ids={thumbless} /> : null}
      />
    </LiveSearch>
  );
}

type Data = { city: string | null; address: string | null; instagram_url: string | null; maps_url: string | null; notes: string | null };

/** What the person reads after saving a place, by the `aviso` of the address. */
const NOTICES: Record<string, string> = {
  salvo: "Salvo.",
  ok: "Salvo. O lugar está no mapa.",
  rua: "Salvo. O número não foi encontrado, então o pino ficou na rua, num ponto aproximado. Para acertar, cole no campo do mapa o link do botão Compartilhar do Google Maps.",
  nada: "Salvo. O endereço não foi encontrado, então o lugar não vai aparecer no mapa. Para marcar, cole no campo do mapa o link do botão Compartilhar do Google Maps.",
  falhou: 'Salvo, mas não consegui marcar o lugar no mapa agora. Para tentar de novo, toque em "Buscar dados" e salve.',
  semposicao: 'Salvo, mas sem pino: o link do mapa não traz a posição do lugar. "Buscar dados" ou um endereço com cidade também marcam o lugar no mapa.',
  fechado: 'Salvo, mas sem pino: não consegui abrir o link do mapa agora. Tente salvar de novo daqui a pouco. "Buscar dados" ou um endereço com cidade também marcam o lugar no mapa.',
  mantido: 'Salvo, mas não consegui abrir o link do mapa agora, então o pino continua onde estava. Para tentar de novo, toque em "Buscar dados" e salve.',
  dados: 'A visita foi salva, mas os outros dados do lugar não. Confira em "Editar o lugar".',
};

/** One place: its latest photo, its data and links, and its visits, each with what was ordered and its photos. */
export async function PlaceView({ db, id, notice, editing, registering }: { db: SupabaseClient; id: string; notice: string; editing: boolean; registering: boolean }) {
  const [places, { data, error }] = await Promise.all([
    readPlaces(db),
    db
      .from("places")
      .select("city, address, instagram_url, maps_url, notes, place_visits(id, visited_on, rating, notes, companions, visit_items(id, name, rating, notes), visit_photos(id, bucket, path, thumb_path, caption))")
      .eq("id", id)
      .order("visited_on", { referencedTable: "place_visits", ascending: false })
      .order("created_at", { referencedTable: "place_visits", ascending: false })
      .order("rating", { referencedTable: "place_visits.visit_items", ascending: false, nullsFirst: false })
      .order("name", { referencedTable: "place_visits.visit_items" })
      .order("created_at", { referencedTable: "place_visits.visit_photos" })
      .maybeSingle(),
  ]);
  if (error && isId(id)) throw new Error(`place failed: ${error.message}`);
  const p = places.find((x) => x.place_id === id);
  const back = <BackLink href="/nos?ver=lugares">Todos os lugares</BackLink>;
  if (!p || !data) {
    return (
      <>
        <PageHead title="Lugar" back={back} />
        <Empty>Esse lugar não existe mais.</Empty>
      </>
    );
  }
  const row = data as unknown as Data & { place_visits: (SavedVisit & { visit_photos: PhotoRow[] })[] };
  const link = await photoLinks(db, row.place_visits.flatMap((v) => v.visit_photos.flatMap(filesOf)));
  const latest = row.place_visits.flatMap((v) => v.visit_photos).at(0);
  const hero = latest && link(latest);
  const today = houseToday();
  const [instagram, maps] = [linkOf(row.instagram_url, true), linkOf(row.maps_url)];

  const out = (address: string | null, name: string) =>
    address ? (
      <a href={address} target="_blank" rel="noopener noreferrer" className={button.tonal}>
        {name}
      </a>
    ) : null;

  return (
    <>
      <PhotoHead
        title={p.name}
        back={back}
        edit={
          <EditDialog
            key={id}
            look="tonal"
            dock="more"
            open={editing}
            title="Editar lugar"
            action={editPlace}
            remove={{ action: deletePlace, id, also: "Apaga também as visitas dele." }}
            fields={
              <>
                <input type="hidden" name="id" value={id} />
                <PlaceFields saved={{ ...p, ...row, cuisines: p.cuisines.join(", ") }} usualCity={usualCity(places)} />
                <Field label="Notas">
                  <textarea name="notes" defaultValue={row.notes ?? ""} rows={3} maxLength={2000} className={inputClass} />
                </Field>
              </>
            }
          >
            Editar o lugar
          </EditDialog>
        }
        photo={hero ? { src: hero, opens: <CoverPhoto src={hero} of={p.name} />, credit: null } : null}
        stand={placeStand(p.kind)}
        state={p.visits > 0 ? <Badge look="sun">{join(p.average_rating !== null && formatRating(p.average_rating), visitsText(p.visits))}</Badge> : null}
        lines={[join(placeKind(p.kind), [p.neighborhood, row.city].filter(Boolean).join(", "))]}
      />
      {Object.hasOwn(NOTICES, notice) ? (
        notice === "salvo" || notice === "ok" ? (
          <p role="status" className="flex items-center gap-2 text-label">
            <Icon name="check" size={20} stroke={3} />
            {NOTICES[notice]}
          </p>
        ) : (
          <Notice kind="warning" role="status">
            {NOTICES[notice]}
          </Notice>
        )
      ) : null}
      <Placed
        parts={[
          {
            key: "about",
            is: (
              <section aria-label="Sobre o lugar" className="flex min-w-0 flex-col gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <WantToGo id={id} on={p.wants_to_go} />
                  {p.has_pin ? (
                    <Link href={`/nos?ver=lugares&lista=mapa&foco=${id}`} className={`relative ${button.tonal}`}>
                      Mapa
                      <LinkPending />
                    </Link>
                  ) : null}
                  {out(instagram, "Instagram")}
                  {out(maps, "Maps")}
                </div>
                <div className="flex flex-col items-start gap-1 wrap-anywhere">
                  {p.cuisines.length > 0 ? <p>{p.cuisines.join(", ")}</p> : null}
                  {row.address ? <p className="text-label text-muted">{row.address}</p> : null}
                  {p.has_pin ? <Credit /> : <p className="text-meta text-muted">Sem pino: não aparece no mapa.</p>}
                </div>
                {row.notes ? <p className="whitespace-pre-wrap wrap-anywhere">{row.notes}</p> : null}
              </section>
            ),
          },
          {
            key: "visits",
            tall: 1,
            is: (
              <Block title="Visitas" count={p.visits > 0 ? p.visits : undefined}>
                {row.place_visits.length === 0 ? <Empty title="Nenhuma visita ainda.">Cada visita guarda a nota, o que vocês pediram e as fotos.</Empty> : null}
                <ul aria-label="Visitas" className="divide-y divide-line">
                  {row.place_visits.map(({ visit_photos: photos, ...v }) => (
                    <li key={v.id}>
                      <div className="answers relative flex flex-col gap-1 rounded-field py-3">
                        <div className="flex items-baseline justify-between gap-3">
                          <div className="min-w-0 wrap-anywhere">
                            <EditDialog look="line" name={`Editar a visita de ${dayWords(v.visited_on)}`} title="Editar visita" action={editVisit} fields={<VisitFields v={v} today={today} />} remove={{ action: deleteVisit, id: v.id }}>
                              <span className="inline-block font-semibold first-letter:uppercase">{dayWords(v.visited_on)}</span>
                            </EditDialog>
                            {v.companions ? <span className="text-meta text-muted"> com {v.companions}</span> : null}
                          </div>
                          {v.rating === null ? null : <span className="shrink-0 font-semibold whitespace-nowrap">{formatRating(v.rating)}</span>}
                        </div>
                        {v.notes ? <p className="wrap-anywhere whitespace-pre-wrap">{v.notes}</p> : null}
                        {v.visit_items.length > 0 ? <p className="text-meta text-muted wrap-anywhere">{v.visit_items.map((i) => [i.name, i.rating !== null && formatRating(i.rating), i.notes && `(${i.notes})`].filter(Boolean).join(" ")).join(" · ")}</p> : null}
                        <div className="relative z-over self-start pt-1">
                          <Photos visitId={v.id} of={`${p.name} · ${dayWords(v.visited_on)}`} photos={photos.map((x) => ({ id: x.id, caption: x.caption, url: link(x), thumb: x.thumb_path && link({ bucket: x.bucket, path: x.thumb_path }), old: isOldPhoto(x) }))} />
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </Block>
            ),
          },
        ]}
      />
      {/* Of the page, and not of the list, which the first visit changes while its photos are still going. */}
      <Opener label="Registrar visita" look="main" dock="main" open={registering}>
        <NewVisit place={{ id, name: p.name, neighborhood: p.neighborhood, wanted: p.wants_to_go }} today={today} />
      </Opener>
    </>
  );
}
