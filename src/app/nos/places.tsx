import { BackLink } from "@/components/back-link";
import { Badge } from "@/components/badge";
import { Block, Empty, Row, Rows } from "@/components/block";
import { Columns } from "@/components/page";
import { button } from "@/components/button";
import { Segments } from "@/components/tabs";
import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { houseToday } from "@/lib/house";
import { type PhotoRow, filesOf, isOldPhoto, photoLinks, placePictures, withoutThumb } from "@/lib/photos";
import { counted } from "@/lib/text";
import { lastTime } from "@/lib/time";
import { PLACE_KINDS, PLACE_KIND_KEYS, oneOf } from "@/lib/vocab";
import { type Item, type Place, dayWords, formatRating, linkOf, placeKind, placeLabel, readPlaces, searchDishes, usualCity, visitsText } from "@/lib/us";
import { ClearLink } from "@/components/clear-link";
import { EditDialog } from "@/components/edit-dialog";
import { Icon } from "@/components/icons";
import { LiveForm, LiveSearch, Results, SearchBar } from "@/components/live-form";
import { Notice } from "@/components/notice";
import { NoticeForm } from "@/components/notice-form";
import { Picture } from "@/components/picture";
import { placeStand } from "@/components/stand";
import { SubmitButton } from "@/components/submit-button";
import { Field, Select, inputClass, pairClass } from "@/components/fields";
import { addVisit, addWish, deletePlace, deleteVisit, editPlace, editVisit } from "./actions";
import { Photos } from "./photos";
import { PlaceFields } from "./place-fields";
import { Credit, PlacesMap } from "./places-map";
import { Thumbnails } from "./thumbnails";
import { DishFields, PlaceChoice } from "./visit-fields";

const join = (...parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(" · ");
const facts = (p: Place) => join(placeKind(p.kind), p.cuisines.join(", "), p.neighborhood);
/** For a list, on two lines: what it is and where, then how often and the last time. Nothing is said of what it lacks. */
const lines = (p: Place, today: string) => [
  join(p.kind !== "restaurant" && placeKind(p.kind), p.cuisines.join(", "), p.neighborhood),
  join(p.visits > 0 && visitsText(p.visits), p.last_visited_on && `última: ${lastTime(p.last_visited_on, today)}`),
];
const Rating = ({ of }: { of: number | null }) => (of === null ? null : <Badge>{formatRating(of)}</Badge>);
const figures = (p: Place) =>
  join(visitsText(p.visits), p.last_visited_on && `última: ${dayWords(p.last_visited_on)}`, p.average_rating !== null && `média ${formatRating(p.average_rating)}`);
export const LISTS = ["visitados", "quero", "mapa"] as const;
export type List = (typeof LISTS)[number];
const LIST_LABELS: Record<List, string> = { visitados: "Visitados", quero: "Quero ir", mapa: "Mapa" };
const EMPTY: Record<List, string> = {
  visitados: "Nenhum lugar ainda. Registre o primeiro em “Nova visita”.",
  quero: "Nenhum lugar na lista. Guarde aqui aonde vocês querem ir, em “Adicionar lugar”.",
  mapa: "Nenhum lugar ainda. Registre o primeiro em “Nova visita”.",
};

export async function PlacesView({ db, ...f }: { db: SupabaseClient; query: string; kind: string; list: List; focus: string }) {
  const kind = oneOf(PLACE_KIND_KEYS, f.kind);
  const [all, pictureOf, thumbless, matches, items] = await Promise.all([
    readPlaces(db),
    f.list === "mapa" ? null : placePictures(db),
    f.list === "mapa" ? [] : withoutThumb(db),
    f.query || kind ? readPlaces(db, { query: f.query, kind }) : null,
    [...f.query].length > 1 ? searchDishes(db, f.query) : [],
  ]);
  const found = matches ?? all;
  // A place both visited and wanted again is in the two lists; one with neither closes the first, so none is hidden.
  const places = found.filter((p) => f.list === "mapa" || (f.list === "quero" ? p.wants_to_go : p.visits > 0 || !p.wants_to_go));
  const dishes = kind ? items.filter((d) => all.some((p) => p.place_id === d.place_id && p.kind === kind)) : items;
  const today = houseToday();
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
      <LiveForm path="/nos">
        <input type="hidden" name="ver" value="lugares" />
        {f.list === "visitados" ? null : <input type="hidden" name="lista" value={f.list} />}
        <SearchBar value={f.query} label="Buscar lugar ou prato" placeholder="Lugar, bairro, cozinha ou prato" active={kind ? 1 : 0}>
          <Select live name="tipo" label="Tipo" options={PLACE_KINDS} value={kind ?? null} empty="Todos os tipos" />
          {kind ? <ClearLink href={href({ tipo: "" })} /> : null}
        </SearchBar>
      </LiveForm>

      <Results className="flex flex-col gap-6">
        {f.list === "mapa" ? <PlacesMap db={db} places={places} focus={f.focus} /> : null}
        {f.query || kind ? (
          <>
            {places.length > 0 && f.list !== "mapa" ? (
              <Block title="Lugares" count={counted(places.length, "lugar", "lugares")}>
                <PlaceRows places={places} pictureOf={pictureOf} today={today} />
              </Block>
            ) : null}
            {dishes.length > 0 ? (
              <Block title="Pratos" count={counted(dishes.length, "prato", "pratos")}>
                <Rows>
                  {dishes.map((d) => (
                    <Row
                      key={d.item_id}
                      roomy
                      href={`/nos?ver=lugares&lugar=${d.place_id}`}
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
        ) : f.list === "mapa" && places.length > 0 ? null : (
          <Block
            title={f.list === "mapa" ? undefined : LIST_LABELS[f.list]}
            count={places.length > 0 ? counted(places.length, "lugar", "lugares") : undefined}
            opens={f.list === "quero" ? wish : visit}
          >
            {places.length === 0 ? <Empty>{EMPTY[f.list]}</Empty> : <PlaceRows places={places} pictureOf={pictureOf} today={today} />}
          </Block>
        )}
        <Thumbnails ids={thumbless} />
      </Results>
    </LiveSearch>
  );
}

const PlaceRows = ({ places, pictureOf, today }: { places: Place[]; pictureOf: ((place: string) => string | null) | null; today: string }) => (
  <Rows>
    {places.map((p, i) => (
      <Row
        key={p.place_id}
        roomy
        lead={<Picture src={pictureOf?.(p.place_id) ?? null} stand={placeStand(p.kind)} on="surface" eager={i < 8} className="size-11 rounded-field" />}
        href={`/nos?ver=lugares&lugar=${p.place_id}`}
        title={p.name}
        meta={lines(p, today)}
        trail={<Rating of={p.average_rating} />}
      />
    ))}
  </Rows>
);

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

/** One place: its data, its links, and its visits with what was ordered and their photos. */
export async function PlaceView({ db, id, notice, editing }: { db: SupabaseClient; id: string; notice: string; editing: boolean }) {
  const [places, { data }] = await Promise.all([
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
  const p = places.find((x) => x.place_id === id);
  const back = <BackLink href="/nos?ver=lugares">Todos os lugares</BackLink>;
  if (!p || !data) {
    return (
      <>
        {back}
        <Empty>Esse lugar não existe mais.</Empty>
      </>
    );
  }
  const row = data as unknown as Data & { place_visits: (Visit & { visit_photos: PhotoRow[] })[] };
  const link = await photoLinks(db, row.place_visits.flatMap((v) => v.visit_photos.flatMap(filesOf)));
  const links = [
    ["Instagram", linkOf(row.instagram_url, true)],
    ["Mapa", linkOf(row.maps_url)],
  ].filter((l): l is [string, string] => Boolean(l[1]));

  return (
    <>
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
          <Block title={p.name}>
            <div className="flex flex-col gap-1 wrap-anywhere">
              <p>{facts(p)}</p>
              <p className="text-muted">{join(figures(p), p.wants_to_go && "Quero ir")}</p>
              {row.address || row.city ? <p>{join(row.address, row.city)}</p> : null}
              {row.notes ? <p className="whitespace-pre-wrap">{row.notes}</p> : null}
            </div>
            <div className="flex flex-wrap items-center gap-x-5">
              {links.map(([label, href]) => (
                <a key={label} href={href} target="_blank" rel="noopener noreferrer" className={button.text}>
                  {label}
                </a>
              ))}
              {p.has_pin ? (
                <>
                  <Link href={`/nos?ver=lugares&lista=mapa&foco=${id}`} className={button.text}>
                    Ver no mapa
                  </Link>
                  <Credit />
                </>
              ) : (
                <p className="text-meta text-muted">Sem pino: não aparece no mapa.</p>
              )}
            </div>
            <div>
              <EditDialog
                key={id}
                look="link"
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
          </Block>
        }
        right={
          <Block title="Visitas" count={row.place_visits.length > 0 ? counted(row.place_visits.length, "visita", "visitas") : undefined} opens={{ label: "Nova visita", form: <VisitForm placeId={id} /> }}>
            {row.place_visits.length === 0 ? <Empty>Nenhuma visita ainda. Registre a primeira em “Nova visita”.</Empty> : null}
            <Rows>
              {row.place_visits.map(({ visit_photos: photos, ...v }) => (
                <Row
                  key={v.id}
                  roomy
                  title={dayWords(v.visited_on)}
                  trail={<Rating of={v.rating} />}
                  meta={v.companions ? `Com ${v.companions}` : null}
                  edit={{
                    name: `Editar a visita de ${dayWords(v.visited_on)}`,
                    title: "Editar visita",
                    action: editVisit,
                    fields: <VisitFields v={v} />,
                    remove: { action: deleteVisit, id: v.id },
                  }}
                >
                  {v.notes ? <p className="pt-1 whitespace-pre-wrap">{v.notes}</p> : null}
                  {v.visit_items.length > 0 ? (
                    <ul className="pt-1 text-meta text-muted">
                      {v.visit_items.map((i) => (
                        <li key={i.id}>– {join(i.name, i.rating !== null && formatRating(i.rating), i.notes)}</li>
                      ))}
                    </ul>
                  ) : null}
                  <Photos visitId={v.id} photos={photos.map((x) => ({ id: x.id, caption: x.caption, url: link(x), thumb: x.thumb_path && link({ bucket: x.bucket, path: x.thumb_path }), old: isOldPhoto(x) }))} />
                </Row>
              ))}
            </Rows>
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
  return (
    <>
      {places ? <PlaceChoice places={places} usualCity={usualCity} /> : null}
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
      <Field label="Com quem (opcional)">
        <input name="companions" defaultValue={v?.companions ?? ""} maxLength={200} className={inputClass} />
      </Field>
      <Field label="Notas (opcional)">
        <textarea name="notes" defaultValue={v?.notes ?? ""} rows={2} maxLength={2000} className={inputClass} />
      </Field>
      <DishFields saved={v?.visit_items.map((i) => ({ id: i.id, name: i.name, rating: typedRating(i.rating), notes: i.notes ?? "" }))} />
    </>
  );
}
