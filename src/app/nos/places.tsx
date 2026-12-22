import { button } from "@/components/button";
import { Tabs } from "@/components/tabs";
import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { houseToday } from "@/lib/house";
import { type PhotoRow, isOldPhoto, photoLinks } from "@/lib/photos";
import { PLACE_KINDS, PLACE_KIND_KEYS, oneOf } from "@/lib/vocab";
import { type Item, type Place, dayWords, formatRating, linkOf, placeKind, placeLabel, readPlaces, searchDishes, usualCity, visitsText } from "@/lib/us";
import { ClearLink } from "@/components/clear-link";
import { ConfirmButton } from "@/components/confirm-button";
import { NoticeForm } from "@/components/notice-form";
import { SubmitButton } from "@/components/submit-button";
import { Field, Select, inputClass, pairClass } from "@/components/fields";
import { addVisit, addWish, deletePlace, deleteVisit, editPlace, editVisit } from "./actions";
import { Photos } from "./photos";
import { PlaceFields } from "./place-fields";
import { Credit, PlacesMap } from "./places-map";
import { card, summary } from "./styles";
import { DishFields, PlaceChoice } from "./visit-fields";

const join = (...parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(" · ");
const facts = (p: Place) => join(placeKind(p.kind), p.cuisines.join(", "), p.neighborhood);
const figures = (p: Place) =>
  join(visitsText(p.visits), p.last_visited_on && `última: ${dayWords(p.last_visited_on)}`, p.average_rating !== null && `média ${formatRating(p.average_rating)}`);
export const LISTS = ["visitados", "quero", "mapa"] as const;
export type List = (typeof LISTS)[number];
const LIST_LABELS: Record<List, string> = { visitados: "Visitados", quero: "Quero ir", mapa: "Mapa" };
const search = "flex flex-wrap items-end gap-2";

export async function PlacesView({ db, ...f }: { db: SupabaseClient; query: string; kind: string; list: List; dish: string; focus: string }) {
  const kind = oneOf(PLACE_KIND_KEYS, f.kind);
  const all = await readPlaces(db);
  const found = f.query || kind ? await readPlaces(db, { query: f.query, kind }) : all;
  // A place both visited and wanted again is in the two lists; one with neither closes the first, so none is hidden.
  const places = found.filter((p) => f.list === "mapa" || (f.list === "quero" ? p.wants_to_go : p.visits > 0 || !p.wants_to_go));
  const dishes = f.dish ? await searchDishes(db, f.dish) : [];
  const city = usualCity(all);
  const href = (list: List) => {
    const q = new URLSearchParams({ ver: "lugares", ...(list === "visitados" ? {} : { lista: list }), ...(f.query ? { q: f.query } : {}), ...(kind ? { tipo: kind } : {}) });
    return `/nos?${q}`;
  };
  const home = f.list === "visitados" ? "/nos?ver=lugares" : `/nos?ver=lugares&lista=${f.list}`;

  return (
    <>
      <details className={card}>
        <summary className={summary}>Nova visita</summary>
        <VisitForm usualCity={city} places={[...all].sort((a, b) => a.name.localeCompare(b.name, "pt-BR")).map((p) => ({ id: p.place_id, label: placeLabel(p) }))} />
      </details>
      <details className={card}>
        <summary className={summary}>Adicionar a &quot;Quero ir&quot;</summary>
        <NoticeForm action={addWish} keep className="flex flex-col gap-2 px-3 pb-3">
          <PlaceFields usualCity={city} />
          <Field label="Notas (opcional)">
            <textarea name="notes" rows={2} maxLength={2000} className={inputClass} />
          </Field>
          <SubmitButton className="self-end">Adicionar</SubmitButton>
        </NoticeForm>
      </details>
      <details className={card} open={Boolean(f.dish)}>
        <summary className={summary}>Buscar prato</summary>
        <div className="flex flex-col gap-2 px-3 pb-3">
          <form key={f.dish} className={search}>
            <input type="hidden" name="ver" value="lugares" />
            <input name="prato" defaultValue={f.dish} required placeholder="Prato" aria-label="Buscar prato" className={`${inputClass} flex-1 basis-40`} />
            <button type="submit" className={button.secondary}>
              Buscar
            </button>
            {f.dish ? <ClearLink href="/nos?ver=lugares" /> : null}
          </form>
          {f.dish && dishes.length === 0 ? <p className="text-muted">Nenhum prato encontrado.</p> : null}
          <ul className="flex flex-col gap-2 text-meta">
            {dishes.map((d) => (
              <li key={d.item_id} className={card}>
                <Link href={`/nos?ver=lugares&lugar=${d.place_id}`} className="flex flex-col px-3 py-2">
                  <span className="break-words">{join(d.item, d.item_rating !== null && formatRating(d.item_rating))}</span>
                  <span className="text-meta text-muted">{join(d.place, dayWords(d.visited_on))}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </details>

      <Tabs label="Listas de lugares" tabs={LISTS.map((l) => ({ href: href(l), label: LIST_LABELS[l], active: f.list === l }))} />
      <form key={`${f.query}|${kind}|${f.list}`} className={search}>
        <input type="hidden" name="ver" value="lugares" />
        {f.list === "visitados" ? null : <input type="hidden" name="lista" value={f.list} />}
        <input name="q" defaultValue={f.query} placeholder="Nome, bairro ou cozinha" aria-label="Buscar lugar" className={`${inputClass} flex-1 basis-44`} />
        <select name="tipo" defaultValue={kind ?? ""} aria-label="Tipo" className={`${inputClass} flex-1 basis-36`}>
          <option value="">Todos os tipos</option>
          {Object.entries(PLACE_KINDS).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
        <button type="submit" className={button.secondary}>
          Buscar
        </button>
        {f.query || kind ? <ClearLink href={home} /> : null}
      </form>

      {places.length === 0 ? <p className="text-muted">{f.query || kind ? "Nada encontrado." : "Nenhum lugar ainda."}</p> : null}
      {f.list === "mapa" ? <PlacesMap db={db} places={places} focus={f.focus} /> : null}
      {f.list === "mapa" ? null : (
        <ul className="flex flex-col gap-2">
          {places.map((p) => (
            <li key={p.place_id} className={card}>
              <Link href={`/nos?ver=lugares&lugar=${p.place_id}`} className="flex flex-col px-3 py-2">
                <span className="break-words">{p.name}</span>
                <span className="text-meta break-words text-muted">{facts(p)}</span>
                <span className="text-meta text-muted">{figures(p)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

type Row = { city: string | null; address: string | null; instagram_url: string | null; maps_url: string | null; notes: string | null };
type Visit = { id: string; visited_on: string; rating: number | null; notes: string | null; companions: string | null; visit_items: (Item & { id: string })[] };

/** What the person reads after saving a place, by the `aviso` of the address. */
const NOTICES: Record<string, string> = {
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
  const back = (
    <Link href="/nos?ver=lugares" className="self-start text-meta underline">
      ‹ Todos os lugares
    </Link>
  );
  if (!p || !data) {
    return (
      <>
        {back}
        <p className="text-muted">Esse lugar não existe mais.</p>
      </>
    );
  }
  const row = data as unknown as Row & { place_visits: (Visit & { visit_photos: PhotoRow[] })[] };
  const link = await photoLinks(db, row.place_visits.flatMap((v) => v.visit_photos));
  const links = [
    ["Instagram", linkOf(row.instagram_url, true)],
    ["Mapa", linkOf(row.maps_url)],
  ].filter((l): l is [string, string] => Boolean(l[1]));

  return (
    <>
      {back}
      {Object.hasOwn(NOTICES, notice) ? (
        <p role="status" className="rounded-field bg-surface px-3 py-2 text-meta">
          {NOTICES[notice]}
        </p>
      ) : null}
      <section className="flex flex-col gap-1">
        <h2>{p.name}</h2>
        <p className="text-meta text-muted">{facts(p)}</p>
        <p className="text-meta text-muted">{figures(p)}</p>
        {p.wants_to_go ? <p className="text-meta font-bold">Quero ir</p> : null}
        {row.address || row.city ? <p className="text-meta break-words">{join(row.address, row.city)}</p> : null}
        {row.notes ? <p className="text-meta whitespace-pre-wrap break-words">{row.notes}</p> : null}
        {links.length > 0 ? (
          <p className="flex gap-4 text-meta">
            {links.map(([label, href]) => (
              <a key={label} href={href} target="_blank" rel="noopener noreferrer" className="text-ink underline">
                {label}
              </a>
            ))}
          </p>
        ) : null}
        {p.has_pin ? (
          <p className="flex flex-wrap items-baseline gap-x-4 text-meta">
            <Link href={`/nos?ver=lugares&lista=mapa&foco=${id}`} className="text-ink underline">
              Ver no mapa
            </Link>
            <Credit />
          </p>
        ) : (
          <p className="text-meta text-muted">Sem pino: não aparece no mapa.</p>
        )}
      </section>

      <details className={card}>
        <summary className={summary}>Nova visita</summary>
        <VisitForm placeId={id} />
      </details>

      <ul className="flex flex-col gap-2">
        {row.place_visits.map(({ visit_photos: photos, ...v }) => (
          <li key={v.id} className={card}>
            <div className="flex flex-col gap-1 px-3 py-2 text-meta">
              <span className="text-body">{join(dayWords(v.visited_on), v.rating !== null && formatRating(v.rating))}</span>
              {v.companions ? <span className="break-words text-muted">Com {v.companions}</span> : null}
              {v.notes ? <p className="whitespace-pre-wrap break-words">{v.notes}</p> : null}
              {v.visit_items.map((i) => (
                <span key={i.id} className="break-words text-muted">
                  – {join(i.name, i.rating !== null && formatRating(i.rating), i.notes)}
                </span>
              ))}
              <Photos visitId={v.id} photos={photos.map((x) => ({ id: x.id, caption: x.caption, url: link(x), old: isOldPhoto(x) }))} />
            </div>
            <details className="border-t border-line">
              <summary className={summary}>Editar</summary>
              <VisitForm key={JSON.stringify(v)} v={v} />
              <form action={deleteVisit} className="px-3 pb-3">
                <input type="hidden" name="id" value={v.id} />
                <ConfirmButton />
              </form>
            </details>
          </li>
        ))}
      </ul>

      <details id="editar" className={card} open={editing}>
        <summary className={summary}>Editar o lugar</summary>
        <NoticeForm key={JSON.stringify([p, row.city, row.address, row.instagram_url, row.maps_url, row.notes])} action={editPlace} keep className="flex flex-col gap-2 px-3 pb-3">
          <input type="hidden" name="id" value={id} />
          <PlaceFields saved={{ ...p, ...row, cuisines: p.cuisines.join(", ") }} usualCity={usualCity(places)} />
          <Field label="Quero ir">
            <Select name="wants_to_go" options={{ "1": "Sim", "0": "Não" }} value={p.wants_to_go ? "1" : "0"} />
          </Field>
          <Field label="Notas">
            <textarea name="notes" defaultValue={row.notes ?? ""} rows={3} maxLength={2000} className={inputClass} />
          </Field>
          <SubmitButton className="self-end">Salvar</SubmitButton>
        </NoticeForm>
        <form action={deletePlace} className="px-3 pb-3">
          <input type="hidden" name="id" value={id} />
          <ConfirmButton label="Excluir o lugar" confirmLabel="Toque de novo: apaga o lugar e as visitas dele" />
        </form>
      </details>
    </>
  );
}

const typedRating = (n: number | null) => (n === null ? "" : String(n).replace(".", ","));

/** A new visit to a place of the list or a new one (`places`), or to the place on screen (`placeId`), or a saved one (`v`). */
function VisitForm({ places, usualCity = null, placeId, v }: { places?: { id: string; label: string }[]; usualCity?: string | null; placeId?: string; v?: Visit }) {
  return (
    <NoticeForm action={v ? editVisit : addVisit} keep className="flex flex-col gap-2 px-3 pb-3">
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
      <SubmitButton className="self-end">{v ? "Salvar" : "Registrar"}</SubmitButton>
    </NoticeForm>
  );
}
