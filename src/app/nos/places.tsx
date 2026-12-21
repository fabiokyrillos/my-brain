import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { houseToday } from "@/lib/house";
import { PLACE_KINDS, PLACE_KIND_KEYS, oneOf } from "@/lib/vocab";
import { type Item, type Place, dayWords, formatRating, linkOf, placeKind, placeLabel, readPlaces, searchDishes, visitsText } from "@/lib/us";
import { ClearLink } from "@/components/clear-link";
import { ConfirmButton } from "@/components/confirm-button";
import { NoticeForm } from "@/components/notice-form";
import { SubmitButton } from "@/components/submit-button";
import { Field, Select, inputClass, pairClass } from "@/components/fields";
import { addVisit, addWish, deletePlace, deleteVisit, editPlace, editVisit } from "./actions";
import { card, save, summary, tab } from "./styles";
import { DishFields, PlaceChoice } from "./visit-fields";

const join = (...parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(" · ");
const facts = (p: Place) => join(placeKind(p.kind), p.cuisines.join(", "), p.neighborhood);
const figures = (p: Place) =>
  join(visitsText(p.visits), p.last_visited_on && `última: ${dayWords(p.last_visited_on)}`, p.average_rating !== null && `média ${formatRating(p.average_rating)}`);
const search = "flex flex-wrap items-end gap-2";
const go = "rounded-md bg-neutral-900 px-4 py-2 text-sm text-white";

export async function PlacesView({ db, ...f }: { db: SupabaseClient; query: string; kind: string; wishlist: boolean; dish: string }) {
  const kind = oneOf(PLACE_KIND_KEYS, f.kind);
  const all = await readPlaces(db);
  const found = f.query || kind ? await readPlaces(db, { query: f.query, kind }) : all;
  // A place both visited and wanted again is in the two lists; one with neither closes the first, so none is hidden.
  const places = found.filter((p) => (f.wishlist ? p.wants_to_go : p.visits > 0 || !p.wants_to_go));
  const dishes = f.dish ? await searchDishes(db, f.dish) : [];
  const list = (wanted: boolean) => {
    const q = new URLSearchParams({ ver: "lugares", ...(wanted ? { lista: "quero" } : {}), ...(f.query ? { q: f.query } : {}), ...(kind ? { tipo: kind } : {}) });
    return `/nos?${q}`;
  };
  const home = f.wishlist ? "/nos?ver=lugares&lista=quero" : "/nos?ver=lugares";

  return (
    <>
      <details className={card}>
        <summary className={summary}>Nova visita</summary>
        <VisitForm places={[...all].sort((a, b) => a.name.localeCompare(b.name, "pt-BR")).map((p) => ({ id: p.place_id, label: placeLabel(p) }))} />
      </details>
      <details className={card}>
        <summary className={summary}>Adicionar a &quot;Quero ir&quot;</summary>
        <NoticeForm action={addWish} keep className="flex flex-col gap-2 px-3 pb-3">
          <PlaceBasics />
          <Field label="Notas (opcional)">
            <textarea name="notes" rows={2} maxLength={2000} className={inputClass} />
          </Field>
          <SubmitButton className={save}>Adicionar</SubmitButton>
        </NoticeForm>
      </details>
      <details className={card} open={Boolean(f.dish)}>
        <summary className={summary}>Buscar prato</summary>
        <div className="flex flex-col gap-2 px-3 pb-3">
          <form key={f.dish} className={search}>
            <input type="hidden" name="ver" value="lugares" />
            <input name="prato" defaultValue={f.dish} required placeholder="Prato" aria-label="Buscar prato" className={`${inputClass} flex-1 basis-40`} />
            <button type="submit" className={go}>
              Buscar
            </button>
            {f.dish ? <ClearLink href="/nos?ver=lugares" /> : null}
          </form>
          {f.dish && dishes.length === 0 ? <p className="text-neutral-500">Nenhum prato encontrado.</p> : null}
          <ul className="flex flex-col gap-2 text-sm">
            {dishes.map((d) => (
              <li key={d.item_id} className={card}>
                <Link href={`/nos?ver=lugares&lugar=${d.place_id}`} className="flex flex-col px-3 py-2">
                  <span className="break-words">{join(d.item, d.item_rating !== null && formatRating(d.item_rating))}</span>
                  <span className="text-xs text-neutral-500">{join(d.place, dayWords(d.visited_on))}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </details>

      <div className="flex gap-4 text-sm">
        <Link href={list(false)} aria-current={f.wishlist ? undefined : "page"} className={tab(!f.wishlist)}>
          Visitados
        </Link>
        <Link href={list(true)} aria-current={f.wishlist ? "page" : undefined} className={tab(f.wishlist)}>
          Quero ir
        </Link>
      </div>
      <form key={`${f.query}|${kind}|${f.wishlist}`} className={search}>
        <input type="hidden" name="ver" value="lugares" />
        {f.wishlist ? <input type="hidden" name="lista" value="quero" /> : null}
        <input name="q" defaultValue={f.query} placeholder="Nome, bairro ou cozinha" aria-label="Buscar lugar" className={`${inputClass} flex-1 basis-44`} />
        <select name="tipo" defaultValue={kind ?? ""} aria-label="Tipo" className={`${inputClass} flex-1 basis-36`}>
          <option value="">Todos os tipos</option>
          {Object.entries(PLACE_KINDS).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
        <button type="submit" className={go}>
          Buscar
        </button>
        {f.query || kind ? <ClearLink href={home} /> : null}
      </form>

      {places.length === 0 ? <p className="text-neutral-500">{f.query || kind ? "Nada encontrado." : "Nenhum lugar ainda."}</p> : null}
      <ul className="flex flex-col gap-2">
        {places.map((p) => (
          <li key={p.place_id} className={card}>
            <Link href={`/nos?ver=lugares&lugar=${p.place_id}`} className="flex flex-col px-3 py-2">
              <span className="break-words">{p.name}</span>
              <span className="text-xs break-words text-neutral-500">{facts(p)}</span>
              <span className="text-xs text-neutral-500">{figures(p)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

type Row = { city: string | null; address: string | null; instagram_url: string | null; maps_url: string | null; notes: string | null };
type Visit = { id: string; visited_on: string; rating: number | null; notes: string | null; companions: string | null; visit_items: (Item & { id: string })[] };

/** One place: its data, its links, and its visits with what was ordered. */
export async function PlaceView({ db, id }: { db: SupabaseClient; id: string }) {
  const [places, { data }] = await Promise.all([
    readPlaces(db),
    db
      .from("places")
      .select("city, address, instagram_url, maps_url, notes, place_visits(id, visited_on, rating, notes, companions, visit_items(id, name, rating, notes))")
      .eq("id", id)
      .order("visited_on", { referencedTable: "place_visits", ascending: false })
      .order("created_at", { referencedTable: "place_visits", ascending: false })
      .order("rating", { referencedTable: "place_visits.visit_items", ascending: false, nullsFirst: false })
      .order("name", { referencedTable: "place_visits.visit_items" })
      .maybeSingle(),
  ]);
  const p = places.find((x) => x.place_id === id);
  const back = (
    <Link href="/nos?ver=lugares" className="self-start text-sm underline">
      ‹ Todos os lugares
    </Link>
  );
  if (!p || !data) {
    return (
      <>
        {back}
        <p className="text-neutral-500">Esse lugar não existe mais.</p>
      </>
    );
  }
  const row = data as unknown as Row & { place_visits: Visit[] };
  const links = [
    ["Instagram", linkOf(row.instagram_url, true)],
    ["Mapa", linkOf(row.maps_url)],
  ].filter((l): l is [string, string] => Boolean(l[1]));

  return (
    <>
      {back}
      <section className="flex flex-col gap-1">
        <h2 className="text-lg font-medium break-words">{p.name}</h2>
        <p className="text-sm text-neutral-600">{facts(p)}</p>
        <p className="text-sm text-neutral-600">{figures(p)}</p>
        {p.wants_to_go ? <p className="text-sm font-medium">Quero ir</p> : null}
        {row.address || row.city ? <p className="text-sm break-words">{join(row.address, row.city)}</p> : null}
        {row.notes ? <p className="text-sm whitespace-pre-wrap break-words">{row.notes}</p> : null}
        {links.length > 0 ? (
          <p className="flex gap-4 text-sm">
            {links.map(([label, href]) => (
              <a key={label} href={href} target="_blank" rel="noopener noreferrer" className="text-blue-700 underline">
                {label}
              </a>
            ))}
          </p>
        ) : null}
      </section>

      <details className={card}>
        <summary className={summary}>Nova visita</summary>
        <VisitForm placeId={id} />
      </details>

      <ul className="flex flex-col gap-2">
        {row.place_visits.map((v) => (
          <li key={v.id} className={card}>
            <div className="flex flex-col gap-1 px-3 py-2 text-sm">
              <span className="text-base">{join(dayWords(v.visited_on), v.rating !== null && formatRating(v.rating))}</span>
              {v.companions ? <span className="break-words text-neutral-600">Com {v.companions}</span> : null}
              {v.notes ? <p className="whitespace-pre-wrap break-words">{v.notes}</p> : null}
              {v.visit_items.map((i) => (
                <span key={i.id} className="break-words text-neutral-600">
                  – {join(i.name, i.rating !== null && formatRating(i.rating), i.notes)}
                </span>
              ))}
            </div>
            <details className="border-t border-neutral-200">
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

      <details className={card}>
        <summary className={summary}>Editar o lugar</summary>
        <NoticeForm key={JSON.stringify([p, row.city, row.address, row.instagram_url, row.maps_url, row.notes])} action={editPlace} keep className="flex flex-col gap-2 px-3 pb-3">
          <input type="hidden" name="id" value={id} />
          <PlaceBasics p={p} />
          <div className={pairClass}>
            <Field label="Cidade">
              <input name="city" defaultValue={row.city ?? ""} maxLength={80} className={inputClass} />
            </Field>
            <Field label="Endereço">
              <input name="address" defaultValue={row.address ?? ""} maxLength={200} className={inputClass} />
            </Field>
            <Field label="Instagram (endereço ou @nome)">
              <input name="instagram_url" defaultValue={row.instagram_url ?? ""} maxLength={500} autoCapitalize="none" className={inputClass} />
            </Field>
            <Field label="Mapa (endereço da internet)">
              <input name="maps_url" defaultValue={row.maps_url ?? ""} maxLength={2000} autoCapitalize="none" className={inputClass} />
            </Field>
            <Field label="Quero ir">
              <Select name="wants_to_go" options={{ "1": "Sim", "0": "Não" }} value={p.wants_to_go ? "1" : "0"} />
            </Field>
          </div>
          <Field label="Notas">
            <textarea name="notes" defaultValue={row.notes ?? ""} rows={3} maxLength={2000} className={inputClass} />
          </Field>
          <SubmitButton className={save}>Salvar</SubmitButton>
        </NoticeForm>
        <form action={deletePlace} className="px-3 pb-3">
          <input type="hidden" name="id" value={id} />
          <ConfirmButton label="Excluir o lugar" confirmLabel="Toque de novo: apaga o lugar e as visitas dele" />
        </form>
      </details>
    </>
  );
}

function PlaceBasics({ p }: { p?: Place }) {
  return (
    <div className={pairClass}>
      <Field label="Nome">
        <input name="name" defaultValue={p?.name} required maxLength={120} className={inputClass} />
      </Field>
      <Field label="Bairro">
        <input name="neighborhood" defaultValue={p?.neighborhood ?? ""} maxLength={80} className={inputClass} />
      </Field>
      <Field label="Tipo">
        <Select name="kind" options={PLACE_KINDS} value={p?.kind ?? "restaurant"} />
      </Field>
      <Field label="Cozinhas, separadas por vírgula">
        <input name="cuisines" defaultValue={p?.cuisines.join(", ")} maxLength={400} className={inputClass} />
      </Field>
    </div>
  );
}

const typedRating = (n: number | null) => (n === null ? "" : String(n).replace(".", ","));

/** A new visit to a place of the list or a new one (`places`), or to the place on screen (`placeId`), or a saved one (`v`). */
function VisitForm({ places, placeId, v }: { places?: { id: string; label: string }[]; placeId?: string; v?: Visit }) {
  return (
    <NoticeForm action={v ? editVisit : addVisit} keep className="flex flex-col gap-2 px-3 pb-3">
      {places ? <PlaceChoice places={places} /> : null}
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
      <SubmitButton className={save}>{v ? "Salvar" : "Registrar"}</SubmitButton>
    </NoticeForm>
  );
}
