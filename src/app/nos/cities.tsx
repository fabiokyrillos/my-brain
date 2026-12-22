import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { PHOTOS_PER_TIP, readOldPhotos, readTipPhotos } from "@/lib/tip-photos";
import { type CityRow, type Tip, cityLabel, distinct, inCategory, photosText, readCityRows, readTip, readTipCategories, readTips, tipFigures, tipHas } from "@/lib/tips";
import { type City, type Country, readCities, readCountries } from "@/lib/trips";
import { dayWords, linkOf } from "@/lib/us";
import { BRAZIL_STATES, TIP_COSTS } from "@/lib/vocab";
import { ClearLink } from "@/components/clear-link";
import { ConfirmButton } from "@/components/confirm-button";
import { Field, Select, inputClass, pairClass } from "@/components/fields";
import { NoticeForm } from "@/components/notice-form";
import { SubmitButton } from "@/components/submit-button";
import { OldPhotos } from "./old-photos";
import { card, quiet, save, summary, tab } from "./styles";
import { deleteCity, deleteTip, setTipStatus, writeTip } from "./tip-actions";
import { TipPhotos } from "./tip-photos";
import { writeCity } from "./trip-actions";
import { CityFields } from "./trip-fields";

/** "Cidades", under Viagens: the cities, the tips of one, and one tip with its photos. */

export const join = (...parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(" · ");
const placeOf = (c: CityRow) => join(c.state_code && BRAZIL_STATES[c.state_code], [c.flag, c.country].filter(Boolean).join(" "));
const visitOf = (c: CityRow) =>
  c.next_visit_on ? `próxima visita: ${dayWords(c.next_visit_on)}` : c.last_visit_on ? `última visita: ${dayWords(c.last_visit_on)}` : "em nenhuma viagem";
const CITIES = "/nos?ver=viagens&lista=cidades";
const cityPage = (id: string) => `/nos?ver=viagens&cidade=${id}`;
const back = (href: string, label: string) => (
  <Link href={href} className="self-start text-sm underline wrap-anywhere">
    ‹ {label}
  </Link>
);
const megabytes = (bytes: number) => new Intl.NumberFormat("pt-BR", { style: "unit", unit: "megabyte", maximumFractionDigits: bytes < 10e6 ? 1 : 0 }).format(bytes / 1e6);

export async function CitiesView({ db }: { db: SupabaseClient }) {
  const [cities, old, countries] = await Promise.all([readCityRows(db), readOldPhotos(db), readCountries(db)]);
  const weight = [old.bytes > 0 && megabytes(old.bytes), old.unknown > 0 && `${old.unknown} sem tamanho conhecido`].filter(Boolean).join(", mais ");
  return (
    <>
      <OldPhotos ids={old.ids} weight={weight} />
      <details className={card}>
        <summary className={summary}>Nova cidade</summary>
        <div className="px-3 pb-3">
          <CityForm countries={countries} />
        </div>
      </details>
      {cities.length === 0 ? <p className="text-neutral-500">Nenhuma cidade ainda. Elas entram aqui ou com as paradas de uma viagem.</p> : null}
      <ul className="flex flex-col gap-2">
        {cities.map((c) => (
          <li key={c.city_id} className={card}>
            <Link href={cityPage(c.city_id)} className="flex flex-col px-3 py-2 text-sm">
              <strong className="text-base font-medium wrap-anywhere">{c.name}</strong>
              <span className="text-neutral-600">{placeOf(c)}</span>
              <span className="text-neutral-600">{visitOf(c)}</span>
              <span>{tipFigures(c)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

export const TIP_FILTERS = ["fazer", "feitas", "todas"] as const;
const FILTER_LABELS = { fazer: "A fazer", feitas: "Feitas", todas: "Todas" };
type Filter = { status: (typeof TIP_FILTERS)[number]; category: string; mustSee: boolean; query: string };

const chip = (on: boolean) => `rounded-full border px-3 py-1 text-sm wrap-anywhere ${on ? "border-neutral-900 bg-neutral-900 text-white" : "border-neutral-300"}`;

/** One city: its tips, a new one, and the city itself. */
export async function CityView({ db, id, f }: { db: SupabaseClient; id: string; f: Filter }) {
  const rows = await readCityRows(db);
  const c = rows.find((x) => x.city_id === id);
  if (!c) {
    return (
      <>
        {back(CITIES, "Todas as cidades")}
        <p className="text-neutral-500">Essa cidade não existe mais.</p>
      </>
    );
  }
  const [tips, used, cities, countries] = await Promise.all([readTips(db, id), readTipCategories(db), readCities(db), readCountries(db)]);
  const city = cities.find((x) => x.id === id);
  const here = distinct(tips.flatMap((t) => t.categories));
  const category = here.find((x) => inCategory({ categories: [x] }, f.category)) ?? "";
  const shown = tips.filter(
    (t) => (f.status === "todas" || (t.status === "done") === (f.status === "feitas")) && (!category || inCategory(t, category)) && (!f.mustSee || t.must_see) && tipHas(t, f.query),
  );
  const href = (change: Partial<Filter>) => {
    const to = { ...f, category, ...change };
    return `${cityPage(id)}&${new URLSearchParams({
      ...(to.status === "fazer" ? {} : { mostrar: to.status }),
      ...(to.category ? { cat: to.category } : {}),
      ...(to.mustSee ? { imperdiveis: "1" } : {}),
      ...(to.query ? { q: to.query } : {}),
    })}`;
  };

  return (
    <>
      {back(CITIES, "Todas as cidades")}
      <section className="flex flex-col text-sm">
        <h2 className="text-lg font-medium wrap-anywhere">{c.name}</h2>
        <p className="text-neutral-600">{placeOf(c)}</p>
        <p className="text-neutral-600">{visitOf(c)}</p>
        <p>{tipFigures(c)}</p>
        {city?.notes ? <p className="pt-1 whitespace-pre-wrap wrap-anywhere">{city.notes}</p> : null}
      </section>

      <details className={card}>
        <summary className={summary}>Nova dica</summary>
        <div className="px-3 pb-3">
          <TipForm city={id} used={used} />
        </div>
      </details>

      {tips.length > 0 ? (
        <>
          <div className="flex gap-4 text-sm">
            {TIP_FILTERS.map((s) => (
              <Link key={s} href={href({ status: s })} aria-current={s === f.status ? "page" : undefined} className={tab(s === f.status)}>
                {FILTER_LABELS[s]}
              </Link>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href={href({ mustSee: !f.mustSee })} aria-current={f.mustSee ? "true" : undefined} className={chip(f.mustSee)}>
              Só imperdíveis
            </Link>
            {here.map((x) => (
              <Link key={x} href={href({ category: x === category ? "" : x })} aria-current={x === category ? "true" : undefined} className={chip(x === category)}>
                {x}
              </Link>
            ))}
          </div>
          <form key={href({})} className="flex flex-wrap items-end gap-2">
            <input type="hidden" name="ver" value="viagens" />
            <input type="hidden" name="cidade" value={id} />
            {f.status === "fazer" ? null : <input type="hidden" name="mostrar" value={f.status} />}
            {category ? <input type="hidden" name="cat" value={category} /> : null}
            {f.mustSee ? <input type="hidden" name="imperdiveis" value="1" /> : null}
            <input name="q" defaultValue={f.query} placeholder="Título, texto ou categoria" aria-label="Buscar dica" className={`${inputClass} flex-1 basis-44`} />
            <button type="submit" className="rounded-md bg-neutral-900 px-4 py-2 text-sm text-white">
              Buscar
            </button>
            {f.query ? <ClearLink href={href({ query: "" })} /> : null}
          </form>
        </>
      ) : null}
      {shown.length === 0 ? <p className="text-neutral-500">{tips.length === 0 ? "Nenhuma dica ainda." : "Nenhuma dica com esses filtros."}</p> : null}
      <ul className="flex flex-col gap-2">
        {shown.map((t) => (
          <li key={t.tip_id} className={card}>
            <Link href={tipPage(t)} className={`flex flex-col px-3 py-2 text-sm ${t.status === "done" ? "text-neutral-500" : ""}`}>
              <span className="text-base wrap-anywhere">{t.title}</span>
              <span className="text-xs wrap-anywhere text-neutral-600">{tipFacts(t)}</span>
              {photosText(t) ? <span className="text-xs text-neutral-600">{photosText(t)}</span> : null}
            </Link>
          </li>
        ))}
      </ul>

      {city ? (
        <details className={card}>
          <summary className={summary}>Editar a cidade</summary>
          <div className="flex flex-col gap-3 px-3 pb-3">
            <CityForm city={city} countries={countries} />
            {c.stops === 0 && c.tips === 0 ? (
              <form action={deleteCity} className="self-start">
                <input type="hidden" name="id" value={id} />
                <ConfirmButton label="Excluir a cidade" />
              </form>
            ) : (
              <p className="text-sm text-neutral-500">Só dá para excluir uma cidade sem paradas e sem dicas.</p>
            )}
          </div>
        </details>
      ) : null}
    </>
  );
}

const tipPage = (t: Tip) => `/nos?ver=viagens&dica=${t.tip_id}`;
const tipFacts = (t: Tip) => join(t.must_see && "★ Imperdível", t.categories.join(", "), t.cost && TIP_COSTS[t.cost], t.status === "done" && "feita");

/** One tip: its text, its links and its photos. */
export async function TipView({ db, id }: { db: SupabaseClient; id: string }) {
  const found = await readTip(db, id);
  if (!found) {
    return (
      <>
        {back(CITIES, "Todas as cidades")}
        <p className="text-neutral-500">Essa dica não existe mais.</p>
      </>
    );
  }
  const { tip: t, city } = found;
  const [photos, cities, used] = await Promise.all([readTipPhotos(db, id), readCityRows(db), readTipCategories(db)]);
  const link = (value: string | null, label: string) => {
    const href = linkOf(value);
    return href ? (
      <a href={href} target="_blank" rel="noopener noreferrer" className="self-start text-blue-700 underline">
        {label}
      </a>
    ) : null;
  };

  return (
    <>
      {back(cityPage(city), cities.find((c) => c.city_id === city)?.name ?? "Voltar")}
      <section className="flex flex-col gap-1 text-sm">
        <h2 className="text-lg font-medium wrap-anywhere">{t.title}</h2>
        <p className="wrap-anywhere text-neutral-600">{tipFacts(t)}</p>
        {t.body ? <p className="text-base whitespace-pre-wrap wrap-anywhere">{t.body}</p> : null}
        {t.notes ? <p className="whitespace-pre-wrap wrap-anywhere text-neutral-600">Notas: {t.notes}</p> : null}
        {link(t.source_url, "De onde veio")}
        {link(t.maps_url, "Ver no mapa")}
        <form action={setTipStatus} className="pt-1">
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="status" value={t.status === "done" ? "want" : "done"} />
          <SubmitButton className={quiet}>{t.status === "done" ? "Voltar para a fazer" : "Marcar como feita"}</SubmitButton>
        </form>
      </section>

      <section className="flex flex-col gap-2">
        <h3 className="font-medium">Fotos</h3>
        {photosText(t) ? <p className="text-sm text-neutral-600">{photosText(t)}</p> : null}
        <TipPhotos tipId={id} photos={photos} max={PHOTOS_PER_TIP} />
      </section>

      <details className={card}>
        <summary className={summary}>Editar a dica</summary>
        <div className="flex flex-col gap-3 px-3 pb-3">
          <TipForm key={JSON.stringify([t, city])} city={city} cities={cities} used={used} t={t} />
          <form action={deleteTip} className="self-start">
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="city_id" value={city} />
            <ConfirmButton label="Excluir a dica" confirmLabel="Toque de novo: apaga também as fotos dela" />
          </form>
        </div>
      </details>
    </>
  );
}

function TipForm({ city, cities, used, t }: { city: string; cities?: CityRow[]; used: string[]; t?: Tip }) {
  const text = (name: "source_url" | "maps_url", label: string) => (
    <Field label={label}>
      <input name={name} defaultValue={t?.[name] ?? ""} maxLength={2000} autoCapitalize="none" className={inputClass} />
    </Field>
  );
  return (
    <NoticeForm action={writeTip} keep className="flex flex-col gap-2">
      <input type="hidden" name="id" value={t?.tip_id ?? ""} />
      {cities ? (
        <Field label="Cidade">
          <Select name="city_id" options={Object.fromEntries(cities.map((c) => [c.city_id, cityLabel(c)]))} value={city} />
        </Field>
      ) : (
        <input type="hidden" name="city_id" value={city} />
      )}
      <Field label="Título">
        <input name="title" defaultValue={t?.title} required maxLength={160} className={inputClass} />
      </Field>
      <Field label="Texto (opcional)">
        <textarea name="body" defaultValue={t?.body ?? ""} rows={3} maxLength={4000} className={inputClass} />
      </Field>
      <fieldset className="flex min-w-0 flex-col gap-2">
        <legend className="pb-1 text-sm text-neutral-600">Categorias</legend>
        {used.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {used.map((c) => (
              <label key={c} className={`${chip(false)} cursor-pointer focus-within:outline-2 has-checked:border-neutral-900 has-checked:bg-neutral-900 has-checked:text-white`}>
                <input type="checkbox" name="categories" value={c} defaultChecked={t ? inCategory(t, c) : false} className="sr-only" />
                {c}
              </label>
            ))}
          </div>
        ) : null}
        <input name="new_categories" placeholder="Outras, separadas por vírgula" aria-label="Outras categorias" maxLength={300} className={inputClass} />
      </fieldset>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="must_see" value="1" defaultChecked={t?.must_see} className="size-4" />
        Imperdível
      </label>
      <div className={pairClass}>
        <Field label="Custo">
          <Select name="cost" options={TIP_COSTS} value={t?.cost ?? ""} empty="Não sei" />
        </Field>
        {text("source_url", "Link de onde veio (opcional)")}
        {text("maps_url", "Link do mapa (opcional)")}
      </div>
      <Notes value={t?.notes} />
      <SubmitButton className={save}>{t ? "Salvar" : "Guardar"}</SubmitButton>
    </NoticeForm>
  );
}

export function Notes({ value }: { value?: string | null }) {
  return (
    <Field label="Notas (opcional)">
      <textarea name="notes" defaultValue={value ?? ""} rows={2} maxLength={2000} className={inputClass} />
    </Field>
  );
}

export function CityForm({ city, countries }: { city?: City; countries: Country[] }) {
  return (
    <NoticeForm key={JSON.stringify(city)} action={writeCity} keep className="flex flex-col gap-2">
      <input type="hidden" name="id" value={city?.id ?? ""} />
      <CityFields countries={countries} saved={city} />
      <Notes value={city?.notes} />
      <SubmitButton className={save}>{city ? "Salvar a cidade" : "Guardar"}</SubmitButton>
    </NoticeForm>
  );
}
