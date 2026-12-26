import { BackLink } from "@/components/back-link";
import { Badge } from "@/components/badge";
import { Block, Empty, Feature, Row, Rows } from "@/components/block";
import { Card, Cards } from "@/components/card";
import { button } from "@/components/button";
import { Segments } from "@/components/tabs";
import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { houseToday } from "@/lib/house";
import { type PhotoRow, filesOf, isOldPhoto, photoLinks, placePhotos, thumbOf, withoutThumb } from "@/lib/photos";
import { longAway } from "@/lib/places";
import { counted, isId } from "@/lib/text";
import { inMonth, lastTime } from "@/lib/time";
import { PLACE_KINDS, PLACE_KIND_KEYS, oneOf } from "@/lib/vocab";
import { type Item, type Place, dayWords, formatRating, linkOf, placeKind, placeLabel, readPlaces, searchDishes, usualCity, visitsText } from "@/lib/us";
import { ClearLink } from "@/components/clear-link";
import { Columns } from "@/components/columns";
import { EditDialog } from "@/components/edit-dialog";
import { Icon } from "@/components/icons";
import { LiveForm, LiveSearch, Results, SearchBar } from "@/components/live-form";
import { Notice } from "@/components/notice";
import { NoticeForm } from "@/components/notice-form";
import { Picture } from "@/components/picture";
import { OutLink } from "@/components/round-link";
import { placeStand } from "@/components/stand";
import { SubmitButton } from "@/components/submit-button";
import { Field, Select, inputClass, pairClass } from "@/components/fields";
import { OneHead } from "../heads";
import { addVisit, addWish, deletePlace, deleteVisit, editPlace, editVisit } from "./actions";
import { Photos } from "./photos";
import { PlaceFields } from "./place-fields";
import { Credit, PlacesMap } from "./places-map";
import { Thumbnails } from "./thumbnails";
import { DishFields, PlaceChoice } from "./visit-fields";

const join = (...parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(" · ");
/** On one line: the star never stands alone. */
const average = (p: Place) => p.average_rating !== null && `média ${formatRating(p.average_rating)}`.replaceAll(" ", "\u00a0");
/** How good, how often and when last. Nothing is said of what a place lacks. */
const figures = (p: Place, today: string) => join(average(p), p.visits > 0 && visitsText(p.visits), p.last_visited_on && `última ${inMonth(p.last_visited_on, today)}`);
const Rating = ({ of }: { of: number | null }) => (of === null ? null : <Badge>{formatRating(of)}</Badge>);
const placeHref = (id: string) => `/nos?ver=lugares&lugar=${id}`;
export const LISTS = ["visitados", "quero", "mapa"] as const;
export type List = (typeof LISTS)[number];
const LIST_LABELS: Record<List, string> = { visitados: "Visitados", quero: "Quero ir", mapa: "Mapa" };
/** What each list says with nothing in it, and what it is for. */
const EMPTY: Record<List, [string, string]> = {
  visitados: ["Nenhum lugar ainda.", "Os lugares aonde vocês foram ficam aqui, com a nota, os pratos e as fotos."],
  quero: ["Nenhum lugar na lista.", "Guarde aqui aonde vocês querem ir."],
  mapa: ["Nenhum lugar ainda.", "Os lugares de vocês aparecem aqui, cada um com seu pino."],
};

export async function PlacesView({ db, ...f }: { db: SupabaseClient; query: string; kind: string; list: List; focus: string }) {
  const kind = oneOf(PLACE_KIND_KEYS, f.kind);
  const [all, photos, thumbless, matches, items] = await Promise.all([
    readPlaces(db),
    placePhotos(db),
    f.list === "mapa" ? [] : withoutThumb(db),
    f.query || kind ? readPlaces(db, { query: f.query, kind }) : null,
    [...f.query].length > 1 ? searchDishes(db, f.query) : [],
  ]);
  const found = matches ?? all;
  // A place both visited and wanted again is in the two lists; one with neither closes the first, so none is hidden.
  const places = found.filter((p) => f.list === "mapa" || (f.list === "quero" ? p.wants_to_go : p.visits > 0 || !p.wants_to_go));
  const dishes = kind ? items.filter((d) => all.some((p) => p.place_id === d.place_id && p.kind === kind)) : items;
  const today = houseToday();
  const away = f.list === "visitados" && !f.query && !kind ? longAway(all, today) : null;
  // Every picture of the page in one call: the small ones, and the one of "Faz tempo que não vamos", which is large.
  const large = away && photos.get(away.place_id);
  const shown = f.list === "mapa" ? [] : places.flatMap((p) => photos.get(p.place_id) ?? []);
  const link = await photoLinks(db, [...shown.map(thumbOf), ...(large ? [large] : [])]);
  const pictureOf = (p: Place) => {
    const photo = photos.get(p.place_id);
    return photo ? link(thumbOf(photo)) : null;
  };
  const cards = (
    <Cards>
      {places.map((p, i) => (
        <Card
          key={p.place_id}
          href={placeHref(p.place_id)}
          picture={<Picture src={pictureOf(p)} stand={placeStand(p.kind)} eager={i < 6 && !away} className="size-22 shrink-0 rounded-field" />}
          title={p.name}
          lines={[join(placeKind(p.kind), p.neighborhood), f.list !== "quero" && figures(p, today)]}
          badge={f.list === "quero" ? <Badge>Quero ir</Badge> : null}
        />
      ))}
    </Cards>
  );
  const href = (to: { list?: List; q?: string; tipo?: string }) => {
    const { list, q, tipo } = { list: f.list, q: f.query, tipo: kind ?? "", ...to };
    return `/nos?${new URLSearchParams({ ver: "lugares", ...(list === "visitados" ? {} : { lista: list }), ...(q ? { q } : {}), ...(tipo ? { tipo } : {}) })}`;
  };
  const wish = {
    label: "Adicionar lugar",
    form: (
      <NoticeForm action={addWish} submit={<SubmitButton className="self-end">Adicionar</SubmitButton>}>
        <PlaceFields usualCity={usualCity(all)} />
        <Field label="Notas (opcional)">
          <textarea name="notes" rows={2} maxLength={2000} className={inputClass} />
        </Field>
      </NoticeForm>
    ),
  };

  const visit = { label: "Nova visita", form: <NewVisit all={all} /> };

  return (
    <LiveSearch>
      <Segments label="Listas de lugares" tabs={LISTS.map((l) => ({ href: href({ list: l }), label: LIST_LABELS[l], active: f.list === l }))} />
      {all.length === 0 ? null : (
        <LiveForm path="/nos">
          <input type="hidden" name="ver" value="lugares" />
          {f.list === "visitados" ? null : <input type="hidden" name="lista" value={f.list} />}
          <SearchBar value={f.query} label="Buscar lugar ou prato" placeholder="Lugar, bairro, cozinha ou prato" active={kind ? 1 : 0}>
            <Select live name="tipo" label="Tipo" options={PLACE_KINDS} value={kind ?? null} empty="Todos os tipos" />
            {kind ? <ClearLink href={href({ tipo: "" })} /> : null}
          </SearchBar>
        </LiveForm>
      )}

      <Results className="flex flex-col gap-6">
        {f.list === "mapa" ? <PlacesMap db={db} places={places} photos={photos} focus={f.focus} /> : null}
        {away ? (
          <Feature
            label="Faz tempo que não vamos"
            title={away.name}
            href={placeHref(away.place_id)}
            over={Boolean(large)}
            picture={<Picture src={large ? link(large) : null} stand={placeStand(away.kind)} eager className={large ? "aspect-video w-full rounded-card wide:w-1/2" : "size-22 shrink-0 rounded-field"} />}
          >
            <p>{join(away.last_visited_on && `última vez ${inMonth(away.last_visited_on, today)}`, average(away))}</p>
          </Feature>
        ) : null}
        {f.query || kind ? (
          <>
            {places.length > 0 && f.list !== "mapa" ? (
              <Block cards title="Lugares" count={counted(places.length, "lugar", "lugares")}>
                {cards}
              </Block>
            ) : null}
            {dishes.length > 0 ? (
              <Block title="Pratos" count={counted(dishes.length, "prato", "pratos")}>
                <Rows>
                  {dishes.map((d) => (
                    <Row
                      key={d.item_id}
                      roomy
                      href={placeHref(d.place_id)}
                      title={d.item}
                      meta={[d.place, lastTime(d.visited_on, today)]}
                      trail={<Rating of={d.item_rating} />}
                    />
                  ))}
                </Rows>
              </Block>
            ) : null}
            {places.length + dishes.length === 0 ? (
              <Block>
                <Empty>Nada encontrado. Tente só uma parte do nome{kind ? " ou outro tipo" : ""}.</Empty>
              </Block>
            ) : null}
          </>
        ) : places.length === 0 ? (
          <Empty whole title={EMPTY[f.list][0]} opens={f.list === "quero" ? wish : visit}>
            {EMPTY[f.list][1]}
          </Empty>
        ) : f.list === "mapa" ? null : (
          <Block
            cards
            title={LIST_LABELS[f.list]}
            count={counted(places.length, "lugar", "lugares")}
            opens={f.list === "quero" ? wish : visit}
          >
            {cards}
          </Block>
        )}
        <Thumbnails ids={thumbless} />
      </Results>
    </LiveSearch>
  );
}

/** "Nova visita", the control of the list. */
function NewVisit({ all }: { all: Place[] }) {
  return <VisitForm usualCity={usualCity(all)} places={[...all].sort((a, b) => a.name.localeCompare(b.name, "pt-BR")).map((p) => ({ id: p.place_id, label: placeLabel(p) }))} />;
}

type Data = { city: string | null; address: string | null; instagram_url: string | null; maps_url: string | null; notes: string | null };
type Visit = { id: string; visited_on: string; rating: number | null; notes: string | null; companions: string | null; visit_items: (Item & { id: string })[] };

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
        <OneHead title="Lugar" back={back} trailing={false} />
        {back}
        <Empty>Esse lugar não existe mais.</Empty>
      </>
    );
  }
  const row = data as unknown as Data & { place_visits: (Visit & { visit_photos: PhotoRow[] })[] };
  const link = await photoLinks(db, row.place_visits.flatMap((v) => v.visit_photos.flatMap(filesOf)));
  const latest = row.place_visits.flatMap((v) => v.visit_photos).at(0);
  const hero = latest && link(latest);
  const opens = { label: "Nova visita", look: "main" as const, open: registering, form: <VisitForm placeId={id} /> };
  const [instagram, maps] = [linkOf(row.instagram_url, true), linkOf(row.maps_url)];

  return (
    <>
      <OneHead title={p.name} back={back} />
      {back}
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
      <Columns
        left={
          <section className="flex min-w-0 flex-col gap-4">
            {hero ? <Picture src={hero} stand={placeStand(p.kind)} eager className="aspect-video w-full rounded-panel" /> : null}
            <div className="flex flex-col items-start gap-1 wrap-anywhere">
              <h2 className="text-title-1 font-extrabold max-lg:hidden">{p.name}</h2>
              <p>{join(placeKind(p.kind), p.cuisines.join(", "))}</p>
              {p.neighborhood || row.city ? <p>{join(p.neighborhood, row.city)}</p> : null}
              <p className="font-semibold">{join(average(p), visitsText(p.visits))}</p>
              {p.wants_to_go ? <Badge>Quero ir</Badge> : null}
              {row.address ? <p className="text-label text-muted">{row.address}</p> : null}
              {row.notes ? <p className="whitespace-pre-wrap">{row.notes}</p> : null}
            </div>
            {instagram || maps ? (
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                {instagram ? <OutLink href={instagram} icon="instagram">Instagram</OutLink> : null}
                {maps ? <OutLink href={maps} icon="pin">Maps</OutLink> : null}
              </div>
            ) : null}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              {p.has_pin ? (
                <>
                  <Link href={`/nos?ver=lugares&lista=mapa&foco=${id}`} className={button.tonal}>
                    Ver no mapa
                  </Link>
                  <Credit />
                </>
              ) : (
                <p className="text-meta text-muted">Sem pino: não aparece no mapa.</p>
              )}
            </div>
            <div className="max-lg:contents">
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
                    <Field label="Quero ir">
                      <Select name="wants_to_go" options={{ "1": "Sim", "0": "Não" }} value={p.wants_to_go ? "1" : "0"} />
                    </Field>
                    <Field label="Notas">
                      <textarea name="notes" defaultValue={row.notes ?? ""} rows={3} maxLength={2000} className={inputClass} />
                    </Field>
                  </>
                }
              >
                Editar o lugar
              </EditDialog>
            </div>
          </section>
        }
        right={
          <Block cards title="Visitas" count={p.visits > 0 ? visitsText(p.visits) : undefined} opens={row.place_visits.length > 0 ? opens : undefined}>
            {row.place_visits.length === 0 ? (
              <Empty title="Nenhuma visita ainda." opens={opens}>
                Cada visita guarda a nota, o que vocês pediram e as fotos.
              </Empty>
            ) : null}
            <ul className="flex flex-col gap-3">
              {row.place_visits.map(({ visit_photos: photos, ...v }) => (
                <li key={v.id}>
                  <Block
                    on="card"
                    title={dayWords(v.visited_on)}
                    action={
                      <span className="flex items-center gap-1">
                        <Rating of={v.rating} />
                        <EditDialog
                          look="edit"
                          name={`Editar a visita de ${dayWords(v.visited_on)}`}
                          title="Editar visita"
                          action={editVisit}
                          fields={<VisitFields v={v} />}
                          remove={{ action: deleteVisit, id: v.id }}
                        />
                      </span>
                    }
                  >
                    {v.companions ? <p className="text-label text-muted wrap-anywhere">Com {v.companions}</p> : null}
                    {v.notes ? <p className="wrap-anywhere whitespace-pre-wrap">{v.notes}</p> : null}
                    {v.visit_items.length > 0 ? (
                      <Rows label="Pratos">
                        {v.visit_items.map((i) => (
                          <Row key={i.id} title={i.name} meta={i.notes} trail={<Rating of={i.rating} />} />
                        ))}
                      </Rows>
                    ) : null}
                    <Photos visitId={v.id} photos={photos.map((x) => ({ id: x.id, caption: x.caption, url: link(x), thumb: x.thumb_path && link({ bucket: x.bucket, path: x.thumb_path }), old: isOldPhoto(x) }))} />
                  </Block>
                </li>
              ))}
            </ul>
          </Block>
        }
      />
    </>
  );
}

const typedRating = (n: number | null) => (n === null ? "" : String(n).replace(".", ","));

type VisitOf = { places?: { id: string; label: string }[]; usualCity?: string | null; placeId?: string; v?: Visit };

function VisitForm(of: VisitOf) {
  return (
    <NoticeForm action={addVisit} submit={<SubmitButton className="self-end">Registrar</SubmitButton>}>
      <VisitFields {...of} />
    </NoticeForm>
  );
}

/** A new visit to a place of the list or a new one (`places`), or to the place on screen (`placeId`), or a saved one (`v`). */
function VisitFields({ places, usualCity = null, placeId, v }: VisitOf) {
  const visit = (
    <>
      {placeId ? <input type="hidden" name="place_id" value={placeId} /> : null}
      {placeId ? <input type="hidden" name="stay" value="1" /> : null}
      {v ? <input type="hidden" name="id" value={v.id} /> : null}
      <div className={pairClass}>
        <Field label="Data">
          <input type="date" name="date" defaultValue={v?.visited_on ?? houseToday()} max={houseToday()} required className={inputClass} />
        </Field>
        <Field label="Nota, de 1 a 5 (opcional)">
          <input name="rating" defaultValue={typedRating(v?.rating ?? null)} inputMode="decimal" maxLength={4} className={inputClass} />
        </Field>
      </div>
      <Field label="Notas (opcional)">
        <textarea name="notes" defaultValue={v?.notes ?? ""} rows={2} maxLength={2000} className={inputClass} />
      </Field>
      <DishFields saved={v?.visit_items.map((i) => ({ id: i.id, name: i.name, rating: typedRating(i.rating), notes: i.notes ?? "" }))} />
      <Field label="Com quem (opcional)">
        <input name="companions" defaultValue={v?.companions ?? ""} maxLength={200} className={inputClass} />
      </Field>
    </>
  );
  return places ? (
    <PlaceChoice places={places} usualCity={usualCity}>
      {visit}
    </PlaceChoice>
  ) : (
    visit
  );
}
