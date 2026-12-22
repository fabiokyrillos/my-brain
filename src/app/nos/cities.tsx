import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { PHOTOS_PER_TIP, readOldPhotos, readTipPhotos } from "@/lib/tip-photos";
import { type CityRow, type Tip, cityLabel, distinct, inCategory, photosText, readCityRows, readTip, readTipCategories, readTips, tipFigures, tipHas } from "@/lib/tips";
import { type City, type Country, readCities, readCountries, readStop } from "@/lib/trips";
import { houseToday } from "@/lib/house";
import { counted, isId } from "@/lib/text";
import { shortDay, shortMonth } from "@/lib/time";
import { dayWords, linkOf } from "@/lib/us";
import { BRAZIL_STATES, TIP_COSTS } from "@/lib/vocab";
import { BackLink } from "@/components/back-link";
import { Badge } from "@/components/badge";
import { Block, Empty, Row, Rows } from "@/components/block";
import { Columns, PageHead } from "@/components/page";
import { button, pill } from "@/components/button";
import { ClearLink } from "@/components/clear-link";
import { EditDialog } from "@/components/edit-dialog";
import { CheckField, Field, Select, inputClass, pairClass } from "@/components/fields";
import { LiveForm, LiveSearch, Results, SearchBar } from "@/components/live-form";
import { NoticeForm } from "@/components/notice-form";
import { SubmitButton } from "@/components/submit-button";
import { Segments } from "@/components/tabs";
import { TipTick, Tick } from "@/components/tick";
import { OldPhotos } from "./old-photos";
import { deleteCity, deleteTip, writeTip } from "./tip-actions";
import { TipPhotos } from "./tip-photos";
import { writeCity } from "./trip-actions";
import { CityFields } from "./trip-fields";

/** "Cidades", under Viagens: the cities, the tips of one, and one tip with its photos. */

export const join = (...parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(" · ");
const placeOf = (c: CityRow) => join(c.state_code && BRAZIL_STATES[c.state_code], c.country);
const visitOf = (c: CityRow) =>
  c.next_visit_on ? `próxima visita: ${dayWords(c.next_visit_on)}` : c.last_visit_on ? `última visita: ${dayWords(c.last_visit_on)}` : "em nenhuma viagem";
const CITIES = "/nos?ver=viagens&lista=cidades";
const cityPage = (id: string) => `/nos?ver=viagens&cidade=${id}`;
const toCities = <BackLink href={CITIES}>Todas as cidades</BackLink>;
const megabytes = (bytes: number) => new Intl.NumberFormat("pt-BR", { style: "unit", unit: "megabyte", maximumFractionDigits: bytes < 10e6 ? 1 : 0 }).format(bytes / 1e6);

export async function CitiesView({ db }: { db: SupabaseClient }) {
  const [cities, old, all] = await Promise.all([readCityRows(db), readOldPhotos(db), readCountries(db)]);
  /** The control of the first block. */
  const opens = {
    label: "Nova cidade",
    form: (
      <NoticeForm action={writeCity} submit={<SubmitButton className="self-end">Guardar</SubmitButton>}>
        <CityForm countries={all} />
      </NoticeForm>
    ),
  };
  const weight = [old.bytes > 0 && megabytes(old.bytes), old.unknown > 0 && `${old.unknown} sem tamanho conhecido`].filter(Boolean).join(", mais ");
  const ahead = cities.filter((c) => c.next_visit_on).sort((a, b) => a.next_visit_on!.localeCompare(b.next_visit_on!));
  const others = cities.filter((c) => !c.next_visit_on).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  const countries = [...new Set(others.map((c) => c.country))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const year = houseToday().slice(0, 4);
  const block = (title: string, list: CityRow[], when: (c: CityRow) => string, first = false) => (
    <Block key={title} title={title} count={counted(list.length, "cidade", "cidades")} opens={first ? opens : undefined}>
      <Rows>
        {list.map((c) => (
          <Row
            key={c.city_id}
            roomy
            href={cityPage(c.city_id)}
            title={c.name}
            meta={when(c)}
            trail={
              <>
                {c.tips_done > 0 ? <Badge look="quiet">{counted(c.tips_done, "feita", "feitas")}</Badge> : null}
                {c.tips_want > 0 ? <Badge>{c.tips_want} a fazer</Badge> : null}
              </>
            }
          />
        ))}
      </Rows>
    </Block>
  );
  const next = ahead.length > 0 ? block("Na próxima viagem", ahead, (c) => `Chegada: ${shortDay(c.next_visit_on!, year)}`, true) : null;
  const been = countries.map((country, i) =>
    block(
      country,
      others.filter((c) => c.country === country),
      (c) => join(c.country_code === "BR" && c.state_code, c.last_visit_on && `última visita: ${shortMonth(c.last_visit_on)}`),
      !next && i === 0,
    ),
  );
  return (
    <>
      <OldPhotos ids={old.ids} weight={weight} />
      {cities.length === 0 ? (
        <Block title="Cidades" opens={opens}>
          <Empty>Nenhuma cidade ainda. Elas entram em “Nova cidade” ou com as paradas de uma viagem.</Empty>
        </Block>
      ) : null}
      {next && been.length > 0 ? <Columns left={next} right={been} /> : (next ?? been)}
    </>
  );
}

/**
 * Where a city was opened from, kept in the address while the person is in it and in its tips: a stop of a trip
 * (`parada`), and the tab of that trip when it was not "Roteiro" (`aba`).
 */
export type From = { stop: string; tab: string };
const kept = (from: From): Record<string, string> => (from.stop ? { parada: from.stop, ...(from.tab === "geral" ? { aba: "geral" } : {}) } : {});
/** The page of a city, opened from a stop. */
export const cityOfStop = (city: string, stop: string, tab = "") => `${cityPage(city)}&${new URLSearchParams(kept({ stop, tab }))}`;

/** The way back to the trip. */
async function toTrip(db: SupabaseClient, from: From, city: string) {
  const stop = from.stop && isId(from.stop) ? await readStop(db, from.stop) : null;
  if (!stop || stop.city_id !== city) return null;
  const trip = `/nos?ver=viagens&viagem=${stop.trip_id}`;
  return <BackLink href={from.tab === "geral" ? trip : `${trip}&aba=roteiro#parada-${from.stop}`}>{stop.trip}</BackLink>;
}

/** What opens an inner page of Cidades: the way back, and, inside a trip, the page's own name in the place of "Nós". */
const Top = ({ from, title, back }: { from: From; title: string; back: React.ReactNode }) => (from.stop ? <PageHead title={title} back={back} /> : back);

export const TIP_FILTERS = ["fazer", "feitas", "todas"] as const;
const FILTER_LABELS = { fazer: "A fazer", feitas: "Feitas", todas: "Todas" };
type Filter = { status: (typeof TIP_FILTERS)[number]; category: string; mustSee: boolean; query: string };

/** One city: its tips, a new one, and the city itself. */
export async function CityView({ db, id, f, from }: { db: SupabaseClient; id: string; f: Filter; from: From }) {
  const gone = (
    <>
      <Top from={from} title="Cidade" back={toCities} />
      <Empty>Essa cidade não existe mais.</Empty>
    </>
  );
  if (!isId(id)) return gone;
  const [rows, tips, used, cities, countries, trip] = await Promise.all([readCityRows(db), readTips(db, id), readTipCategories(db), readCities(db), readCountries(db), toTrip(db, from, id)]);
  const c = rows.find((x) => x.city_id === id);
  if (!c) return gone;
  const city = cities.find((x) => x.id === id);
  const here = distinct(tips.flatMap((t) => t.categories));
  const category = here.find((x) => inCategory({ categories: [x] }, f.category)) ?? "";
  const shown = tips.filter(
    (t) => (f.status === "todas" || (t.status === "done") === (f.status === "feitas")) && (!category || inCategory(t, category)) && (!f.mustSee || t.must_see) && tipHas(t, f.query),
  );
  const href = (change: Partial<Filter>) => {
    const to = { ...f, category, ...change };
    return `${cityPage(id)}&${new URLSearchParams({
      ...kept(from),
      ...(to.status === "fazer" ? {} : { mostrar: to.status }),
      ...(to.category ? { cat: to.category } : {}),
      ...(to.mustSee ? { imperdiveis: "1" } : {}),
      ...(to.query ? { q: to.query } : {}),
    })}`;
  };

  const filters = [category, f.mustSee, f.query].filter(Boolean).length;

  return (
    <>
      <Top from={from} title={c.name} back={trip ?? toCities} />
      <Columns
        wide="right"
        left={
          <Block title={from.stop ? undefined : c.name}>
            <p>{placeOf(c)}</p>
            <p className="text-meta text-muted">{join(visitOf(c), c.tips > 0 && tipFigures(c))}</p>
            {city?.notes ? <p className="whitespace-pre-wrap wrap-anywhere">{city.notes}</p> : null}
            {city ? (
              <div>
                <EditCity city={city} countries={countries} removable={c.stops === 0 && c.tips === 0} />
              </div>
            ) : null}
          </Block>
        }
        right={
          <Block title="Dicas" count={tips.length > 0 ? counted(shown.length, "dica", "dicas") : undefined} opens={{ label: "Nova dica", form: <NewTip city={id} used={used} from={from} /> }}>
            <LiveSearch>
              {tips.length > 0 ? (
                <div className="flex flex-col gap-3 pb-2">
                  <Segments label="Dicas" tabs={TIP_FILTERS.map((s) => ({ href: href({ status: s }), label: FILTER_LABELS[s], active: s === f.status }))} />
                  <LiveForm path="/nos">
                    <input type="hidden" name="ver" value="viagens" />
                    <input type="hidden" name="cidade" value={id} />
                    {Object.entries(kept(from)).map(([name, value]) => (
                      <input key={name} type="hidden" name={name} value={value} />
                    ))}
                    {f.status === "fazer" ? null : <input type="hidden" name="mostrar" value={f.status} />}
                    {category ? <input type="hidden" name="cat" value={category} /> : null}
                    {f.mustSee ? <input type="hidden" name="imperdiveis" value="1" /> : null}
                    <SearchBar value={f.query} label="Buscar dica" placeholder="Título, texto ou categoria" active={[category, f.mustSee].filter(Boolean).length}>
                      <div className="flex flex-wrap gap-2">
                        <Link href={href({ mustSee: !f.mustSee })} aria-current={f.mustSee ? "true" : undefined} className={pill(f.mustSee)}>
                          Só imperdíveis
                        </Link>
                        {here.map((x) => (
                          <Link key={x} href={href({ category: x === category ? "" : x })} aria-current={x === category ? "true" : undefined} className={pill(x === category)}>
                            {x}
                          </Link>
                        ))}
                      </div>
                      {category || f.mustSee ? <ClearLink href={href({ category: "", mustSee: false })} /> : null}
                    </SearchBar>
                  </LiveForm>
                </div>
              ) : null}
              <Results>
                {shown.length === 0 ? (
                  <Empty>
                    {tips.length === 0
                      ? "Nenhuma dica ainda. Guarde a primeira em “Nova dica”."
                      : filters > 0
                        ? "Nenhuma dica com esses filtros. Mude ou limpe os filtros."
                        : f.status === "feitas"
                          ? "Nenhuma dica feita ainda."
                          : "Todas as dicas já foram feitas."}
                  </Empty>
                ) : null}
                <Rows>
                  {shown.map((t) => (
                    <Row
                      key={t.tip_id}
                      roomy
                      quiet={t.status === "done"}
                      lead={f.status === "fazer" ? <Tick kind="tip" id={t.tip_id} title={t.title} /> : <TipTick id={t.tip_id} title={t.title} done={t.status === "done"} />}
                      href={tipPage(t, from)}
                      title={t.title}
                      meta={[tipFacts(t), photosText(t)]}
                    />
                  ))}
                </Rows>
              </Results>
            </LiveSearch>
          </Block>
        }
      />
    </>
  );
}

const tipPage = (t: Tip, from: From) => `/nos?${new URLSearchParams({ ver: "viagens", dica: t.tip_id, ...kept(from) })}`;
const tipFacts = (t: Tip) => join(t.must_see && "★ Imperdível", t.categories.join(", "), t.cost && TIP_COSTS[t.cost], t.status === "done" && "feita");

/** One tip: its text, its links and its photos. */
export async function TipView({ db, id, from }: { db: SupabaseClient; id: string; from: From }) {
  const gone = (
    <>
      <Top from={from} title="Dica" back={toCities} />
      <Empty>Essa dica não existe mais.</Empty>
    </>
  );
  if (!isId(id)) return gone;
  const [found, photos, cities, used] = await Promise.all([readTip(db, id), readTipPhotos(db, id), readCityRows(db), readTipCategories(db)]);
  if (!found) return gone;
  const { tip: t, city } = found;
  const cityName = cities.find((c) => c.city_id === city)?.name;
  const link = (value: string | null, label: string) => {
    const href = linkOf(value);
    return href ? (
      <a href={href} target="_blank" rel="noopener noreferrer" className={button.text}>
        {label}
      </a>
    ) : null;
  };

  return (
    <>
      <Top from={from} title={t.title} back={<BackLink href={from.stop ? cityOfStop(city, from.stop, from.tab) : cityPage(city)}>{cityName ?? "Voltar"}</BackLink>} />
      <Columns
        left={
          <section className="flex flex-col gap-2 rounded-block bg-surface p-4">
            <div className="flex items-start gap-1">
              <div className="-ml-2">
                <TipTick id={id} title={t.title} done={t.status === "done"} />
              </div>
              <div className="min-w-0 flex-1 pt-2">
                {from.stop ? null : <h2>{t.title}</h2>}
                <p className="text-meta wrap-anywhere text-muted">{tipFacts(t)}</p>
              </div>
            </div>
            {t.body ? <p className="whitespace-pre-wrap wrap-anywhere">{t.body}</p> : null}
            {t.notes ? <p className="text-meta whitespace-pre-wrap wrap-anywhere text-muted">Notas: {t.notes}</p> : null}
            <div className="flex flex-wrap gap-x-5">
              {link(t.source_url, "De onde veio")}
              {link(t.maps_url, "Ver no mapa")}
            </div>
            <div>
              <EditDialog
                look="link"
                title="Editar dica"
                action={writeTip}
                fields={<TipFields city={city} cities={cities} used={used} t={t} />}
                remove={{ action: deleteTip.bind(null, { cidade: city, ...kept(from) }), id, also: "Apaga também as fotos dela." }}
              >
                Editar a dica
              </EditDialog>
            </div>
          </section>
        }
        right={
          <Block title="Fotos">
            {photosText(t) ? <p className="text-meta text-muted">{photosText(t)}</p> : null}
            <TipPhotos tipId={id} photos={photos} max={PHOTOS_PER_TIP} />
          </Block>
        }
      />
    </>
  );
}

function NewTip({ city, used, from }: { city: string; used: string[]; from: From }) {
  return (
    <NoticeForm action={writeTip} submit={<SubmitButton className="self-end">Guardar</SubmitButton>}>
      <TipFields city={city} used={used} />
      {Object.entries(kept(from)).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
    </NoticeForm>
  );
}

function TipFields({ city, cities, used, t }: { city: string; cities?: CityRow[]; used: string[]; t?: Tip }) {
  const text = (name: "source_url" | "maps_url", label: string) => (
    <Field label={label}>
      <input name={name} defaultValue={t?.[name] ?? ""} maxLength={2000} autoCapitalize="none" className={inputClass} />
    </Field>
  );
  return (
    <>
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
        <legend className="pb-1.5 text-label">Categorias</legend>
        {used.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {used.map((c) => (
              <label key={c} className={`${pill(false)} cursor-pointer has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink has-checked:border-ink has-checked:bg-ink has-checked:text-white`}>
                <input type="checkbox" name="categories" value={c} defaultChecked={t ? inCategory(t, c) : false} className="sr-only" />
                {c}
              </label>
            ))}
          </div>
        ) : null}
        <input name="new_categories" placeholder="Outras, separadas por vírgula" aria-label="Outras categorias" maxLength={300} className={inputClass} />
      </fieldset>
      <CheckField name="must_see" defaultChecked={t?.must_see}>
        Imperdível
      </CheckField>
      <div className={pairClass}>
        <Field label="Custo">
          <Select name="cost" options={TIP_COSTS} value={t?.cost ?? ""} empty="Não sei" />
        </Field>
        {text("source_url", "Link de onde veio (opcional)")}
        {text("maps_url", "Link do mapa (opcional)")}
      </div>
      <Notes value={t?.notes} />
    </>
  );
}

export function Notes({ value }: { value?: string | null }) {
  return (
    <Field label="Notas (opcional)">
      <textarea name="notes" defaultValue={value ?? ""} rows={2} maxLength={2000} className={inputClass} />
    </Field>
  );
}

/** A link that edits a city. `removable`: false says why it cannot be deleted; where it is not told, nothing is said. */
export function EditCity({ city, countries, removable }: { city: City; countries: Country[]; removable?: boolean }) {
  return (
    <EditDialog
      look="link"
      title="Editar cidade"
      action={writeCity}
      fields={<CityForm city={city} countries={countries} />}
      remove={removable ? { action: deleteCity, id: city.id } : undefined}
      note={removable === false ? <p className="text-meta text-muted">Só dá para excluir uma cidade sem paradas e sem dicas.</p> : null}
    >
      Editar a cidade
    </EditDialog>
  );
}

function CityForm({ city, countries }: { city?: City; countries: Country[] }) {
  return (
    <>
      <input type="hidden" name="id" value={city?.id ?? ""} />
      <CityFields countries={countries} saved={city} />
      <Notes value={city?.notes} />
    </>
  );
}
