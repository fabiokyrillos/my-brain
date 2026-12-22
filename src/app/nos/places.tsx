import { BackLink } from "@/components/back-link";
import { Block, Empty, Row, Rows } from "@/components/block";
import { Columns } from "@/components/page";
import { button } from "@/components/button";
import { Tabs } from "@/components/tabs";
import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { houseToday } from "@/lib/house";
import { type PhotoRow, isOldPhoto, photoLinks } from "@/lib/photos";
import { PLACE_KINDS, PLACE_KIND_KEYS, oneOf } from "@/lib/vocab";
import { type Item, type Place, dayWords, formatRating, linkOf, placeKind, placeLabel, readPlaces, searchDishes, usualCity, visitsText } from "@/lib/us";
import { ClearLink } from "@/components/clear-link";
import { DeleteForm } from "@/components/delete-form";
import { Fold } from "@/components/disclosure";
import { Icon } from "@/components/icons";
import { LiveForm, LiveSearch, Results, SearchField } from "@/components/live-form";
import { Notice } from "@/components/notice";
import { NoticeForm } from "@/components/notice-form";
import { SubmitButton } from "@/components/submit-button";
import { Field, Select, inputClass, pairClass } from "@/components/fields";
import { addVisit, addWish, deletePlace, deleteVisit, editPlace, editVisit } from "./actions";
import { Photos } from "./photos";
import { PlaceFields } from "./place-fields";
import { Credit, PlacesMap } from "./places-map";
import { DishFields, PlaceChoice } from "./visit-fields";

const join = (...parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(" · ");
const facts = (p: Place) => join(placeKind(p.kind), p.cuisines.join(", "), p.neighborhood);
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
const search = "flex flex-wrap items-center gap-2";

export async function PlacesView({ db, ...f }: { db: SupabaseClient; query: string; kind: string; list: List; dish: string; focus: string }) {
  const kind = oneOf(PLACE_KIND_KEYS, f.kind);
  const [all, matches, dishes] = await Promise.all([
    readPlaces(db),
    f.query || kind ? readPlaces(db, { query: f.query, kind }) : null,
    f.dish ? searchDishes(db, f.dish) : [],
  ]);
  const found = matches ?? all;
  // A place both visited and wanted again is in the two lists; one with neither closes the first, so none is hidden.
  const places = found.filter((p) => f.list === "mapa" || (f.list === "quero" ? p.wants_to_go : p.visits > 0 || !p.wants_to_go));
  const city = usualCity(all);
  const href = (list: List) => {
    const q = new URLSearchParams({ ver: "lugares", ...(list === "visitados" ? {} : { lista: list }), ...(f.query ? { q: f.query } : {}), ...(kind ? { tipo: kind } : {}) });
    return `/nos?${q}`;
  };
  const home = f.list === "visitados" ? "/nos?ver=lugares" : `/nos?ver=lugares&lista=${f.list}`;

  return (
    <>
      <LiveSearch>
        <Tabs label="Listas de lugares" tabs={LISTS.map((l) => ({ href: href(l), label: LIST_LABELS[l], active: f.list === l && !f.dish }))} />
        <div className="flex flex-col gap-1">
          <LiveForm path="/nos" className="flex flex-col gap-1">
            <input type="hidden" name="ver" value="lugares" />
            {f.list === "visitados" ? null : <input type="hidden" name="lista" value={f.list} />}
            <SearchField name="q" value={f.query} label="Buscar lugar" placeholder="Nome, bairro ou cozinha" />
            <Fold label={kind ? "Filtrar (1)" : "Filtrar"}>
              <Select live name="tipo" label="Tipo" options={PLACE_KINDS} value={kind ?? null} empty="Todos os tipos" />
            </Fold>
            {f.query || kind ? <ClearLink href={home} /> : null}
          </LiveForm>
          <Fold label="Buscar prato" open={Boolean(f.dish)}>
            <LiveForm path="/nos" className={search}>
              <input type="hidden" name="ver" value="lugares" />
              <SearchField name="prato" value={f.dish} label="Buscar prato" placeholder="Prato" from={2} className="flex-1 basis-40" />
              {f.dish ? <ClearLink href="/nos?ver=lugares" /> : null}
            </LiveForm>
          </Fold>
        </div>

        <Results className="flex flex-col gap-6">
          {f.dish ? (
            <Block title="Pratos encontrados">
              {dishes.length === 0 ? <Empty>Nenhum prato encontrado. Tente só uma parte do nome.</Empty> : null}
              <Rows>
                {dishes.map((d) => (
                  <Row
                    key={d.item_id}
                    href={`/nos?ver=lugares&lugar=${d.place_id}`}
                    title={join(d.item, d.item_rating !== null && formatRating(d.item_rating))}
                    meta={join(d.place, dayWords(d.visited_on))}
                  />
                ))}
              </Rows>
            </Block>
          ) : (
            <>
              {f.list === "mapa" ? <PlacesMap db={db} places={places} focus={f.focus} /> : null}
              {f.list === "mapa" && places.length > 0 ? null : (
                <Block
                  title={f.list === "mapa" ? undefined : LIST_LABELS[f.list]}
                  opens={
                    f.list === "quero"
                      ? {
                          label: "Adicionar lugar",
                          form: (
                            <NoticeForm action={addWish} submit={<SubmitButton className="self-end">Adicionar</SubmitButton>}>
                              <PlaceFields usualCity={city} />
                              <Field label="Notas (opcional)">
                                <textarea name="notes" rows={2} maxLength={2000} className={inputClass} />
                              </Field>
                            </NoticeForm>
                          ),
                        }
                      : undefined
                  }
                >
                  {places.length === 0 ? <Empty>{f.query || kind ? "Nada encontrado. Tente outro nome ou limpe a busca." : EMPTY[f.list]}</Empty> : null}
                  <Rows>
                    {places.map((p) => (
                      <Row key={p.place_id} href={`/nos?ver=lugares&lugar=${p.place_id}`} title={p.name} meta={facts(p)}>
                        <span className="text-meta text-muted">{figures(p)}</span>
                      </Row>
                    ))}
                  </Rows>
                </Block>
              )}
            </>
          )}
        </Results>
      </LiveSearch>
    </>
  );
}

/** "Nova visita", at the head of the page. */
export async function NewVisit({ db }: { db: SupabaseClient }) {
  const all = await readPlaces(db);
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
      .select("city, address, instagram_url, maps_url, notes, place_visits(id, visited_on, rating, notes, companions, visit_items(id, name, rating, notes), visit_photos(id, bucket, path, caption))")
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
  const link = await photoLinks(db, row.place_visits.flatMap((v) => v.visit_photos));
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
            <Fold id="editar" label="Editar o lugar" open={editing}>
              <div className="flex flex-col gap-4">
                <NoticeForm
                  key={JSON.stringify([p, row.city, row.address, row.instagram_url, row.maps_url, row.notes])}
                  action={editPlace}
                  submit={<SubmitButton className="self-end">Salvar</SubmitButton>}
                >
                  <input type="hidden" name="id" value={id} />
                  <PlaceFields saved={{ ...p, ...row, cuisines: p.cuisines.join(", ") }} usualCity={usualCity(places)} />
                  <Field label="Quero ir">
                    <Select name="wants_to_go" options={{ "1": "Sim", "0": "Não" }} value={p.wants_to_go ? "1" : "0"} />
                  </Field>
                  <Field label="Notas">
                    <textarea name="notes" defaultValue={row.notes ?? ""} rows={3} maxLength={2000} className={inputClass} />
                  </Field>
                </NoticeForm>
                <DeleteForm action={deletePlace} id={id} label="Excluir o lugar" confirmLabel="Toque de novo: apaga o lugar e as visitas dele" />
              </div>
            </Fold>
          </Block>
        }
        right={
          <Block title="Visitas" opens={{ label: "Nova visita", form: <VisitForm placeId={id} /> }}>
            {row.place_visits.length === 0 ? <Empty>Nenhuma visita ainda. Registre a primeira em “Nova visita”.</Empty> : null}
            <Rows>
              {row.place_visits.map(({ visit_photos: photos, ...v }) => (
                <Row
                  key={v.id}
                  title={<span className="font-bold">{join(dayWords(v.visited_on), v.rating !== null && formatRating(v.rating))}</span>}
                  meta={v.companions ? `Com ${v.companions}` : null}
                  opens={{
                    look: "edit",
                    label: `Editar a visita de ${dayWords(v.visited_on)}`,
                    form: (
                      <div className="flex flex-col gap-4">
                        <VisitForm key={JSON.stringify(v)} v={v} />
                        <DeleteForm action={deleteVisit} id={v.id} />
                      </div>
                    ),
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
                  <Photos visitId={v.id} photos={photos.map((x) => ({ id: x.id, caption: x.caption, url: link(x), old: isOldPhoto(x) }))} />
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

/** A new visit to a place of the list or a new one (`places`), or to the place on screen (`placeId`), or a saved one (`v`). */
function VisitForm({ places, usualCity = null, placeId, v }: { places?: { id: string; label: string }[]; usualCity?: string | null; placeId?: string; v?: Visit }) {
  return (
    <NoticeForm action={v ? editVisit : addVisit} submit={<SubmitButton className="self-end">{v ? "Salvar" : "Registrar"}</SubmitButton>}>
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
    </NoticeForm>
  );
}
