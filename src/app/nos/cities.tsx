import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { PHOTOS_PER_TIP } from "@/lib/tip-form";
import { readOldPhotos, readTipPhotos } from "@/lib/tip-photos";
import { type CityRow, type Tip, cityLabel, distinct, inCategory, photosText, readCategoriesByUse, readCityRows, readTip, readTips, tipFigures, tipHas, tipsLeft } from "@/lib/tips";
import { type City, type Country, rangeText, readCities, readCountries, readStop, readStops, readTrips } from "@/lib/trips";
import { houseToday } from "@/lib/house";
import { firstTipPhotos, readCovers } from "@/lib/covers";
import { photoLinks } from "@/lib/photos";
import { counted, fold, isId } from "@/lib/text";
import { inMonth } from "@/lib/time";
import { dayWords, linkOf } from "@/lib/us";
import { BRAZIL_STATES, TIP_COSTS } from "@/lib/vocab";
import { BackLink } from "@/components/back-link";
import { Block, Empty, Row, Rows } from "@/components/block";
import { MainTile, Tile, Tiles } from "@/components/card";
import { PageHead } from "@/components/page";
import { Picture } from "@/components/picture";
import { PHOTO_STAND, cityStand } from "@/components/stand";
import { button, pill } from "@/components/button";
import { ClearLink } from "@/components/clear-link";
import { Columns } from "@/components/columns";
import { EditDialog } from "@/components/edit-dialog";
import { CheckField, Field, Select, inputClass, pairClass } from "@/components/fields";
import { LiveForm, LiveSearch, Results, SearchBar, SearchField } from "@/components/live-form";
import { NoticeForm } from "@/components/notice-form";
import { SubmitButton } from "@/components/submit-button";
import { Opener } from "@/components/sheet";
import { Surface } from "@/components/surface";
import { Segments } from "@/components/tabs";
import { TipTick, Tick } from "@/components/tick";
import { CategoryChoice } from "./category-choice";
import { ChooseCover } from "./choose-cover";
import { CoverHero } from "./cover";
import { NewTip, PhotoChoice } from "./new-tip";
import { OldPhotos } from "./old-photos";
import { deleteCity, deleteTip, writeTip } from "./tip-actions";
import { TipPhotos } from "./tip-photos";
import { writeCity } from "./trip-actions";
import { OneHead } from "../heads";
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

/** Under the name: the state when it is in Brazil, else the flag and the country. */
const regionOf = (c: CityRow) => (c.state_code && BRAZIL_STATES[c.state_code]) || [c.flag, c.country].filter(Boolean).join(" ");
/** One line about it: the first of these that there is. */
const lineOf = (c: CityRow, today: string) =>
  c.next_visit_on
    ? `próxima visita ${inMonth(c.next_visit_on, today)}`
    : c.tips_want > 0
      ? tipsLeft(c.tips_want)
      : c.last_visit_on
        ? `visitada em ${c.last_visit_on.slice(0, 4)}`
        : c.tips > 0
          ? "todas as dicas já feitas"
          : "nenhuma dica ainda";
const cityHas = (c: CityRow, query: string) => {
  const text = fold([c.name, c.country, c.state_code && BRAZIL_STATES[c.state_code]].filter(Boolean).join(" "));
  return fold(query).split(/\s+/).every((word) => text.includes(word));
};

/** The stop where the next trip is, or where it begins; null when there is no trip ahead. */
async function nextStop(db: SupabaseClient, today: string) {
  const trips = await readTrips(db);
  const trip = trips.find((t) => t.status === "ongoing") ?? trips.find((t) => t.status === "upcoming");
  const stop = trip && (await readStops(db, trip.trip_id)).find((s) => s.ends_on >= today);
  return stop ? { ...stop, label: trip.status === "ongoing" ? "Agora" : "Próxima viagem" } : null;
}

/** "Cidades": the city of the next trip, those with tips to do, then the others, each known by its cover. */
export async function CitiesView({ db, query }: { db: SupabaseClient; query: string }) {
  const today = houseToday();
  const [cities, old, countries, covers, next] = await Promise.all([readCityRows(db), readOldPhotos(db), readCountries(db), readCovers(db), nextStop(db, today)]);
  const weight = [old.bytes > 0 && megabytes(old.bytes), old.unknown > 0 && `${old.unknown} sem tamanho conhecido`].filter(Boolean).join(", mais ");
  const first = cities.find((c) => c.city_id === next?.city_id && cityHas(c, query));
  const others = cities
    .filter((c) => c !== first && cityHas(c, query))
    .sort((a, b) => Number(b.tips_want > 0) - Number(a.tips_want > 0) || a.name.localeCompare(b.name, "pt-BR"));
  const shown = first ? [first, ...others] : others;
  const link = await photoLinks(db, shown.flatMap((c) => covers.get(c.city_id)?.thumb ?? []));
  const picture = (c: CityRow, className: string, eager: boolean) => {
    const cover = covers.get(c.city_id);
    return <Picture src={cover ? link(cover.thumb) : null} stand={cityStand(c)} eager={eager} className={className} />;
  };

  const opens = {
    label: "Nova cidade",
    form: (
      <NoticeForm action={writeCity} submit={<SubmitButton className="self-end">Guardar</SubmitButton>}>
        <CityForm countries={countries} />
      </NoticeForm>
    ),
  };
  return (
    <>
      <OldPhotos ids={old.ids} weight={weight} />
      <Block
        cards
        title="Cidades"
        count={shown.length > 0 ? counted(shown.length, "cidade", "cidades") : undefined}
        opens={cities.length > 0 ? opens : undefined}
      >
        {cities.length === 0 ? (
          <Empty title="Nenhuma cidade ainda." opens={{ ...opens, look: "main" }}>
            Cada cidade guarda as dicas de vocês. Elas também entram com as paradas de uma viagem.
          </Empty>
        ) : null}
        <LiveSearch>
          {cities.length > 0 ? (
            <LiveForm path="/nos">
              <input type="hidden" name="ver" value="viagens" />
              <input type="hidden" name="lista" value="cidades" />
              <SearchField round name="q" value={query} label="Buscar cidade" placeholder="Cidade, estado ou país" />
            </LiveForm>
          ) : null}
          <Results>
            {cities.length > 0 && shown.length === 0 ? <Empty>Nenhuma cidade com esse nome.</Empty> : null}
            <Tiles>
              {first && next ? (
                <MainTile
                  href={cityPage(first.city_id)}
                  picture={picture(first, "size-30 shrink-0 rounded-field", true)}
                  label={next.label}
                  title={first.name}
                  lines={[rangeText(next.starts_on, next.ends_on), first.tips_want > 0 && tipsLeft(first.tips_want)]}
                />
              ) : null}
              {others.map((c, i) => (
                <Tile key={c.city_id} href={cityPage(c.city_id)} picture={picture(c, "aspect-4/3 w-full rounded-card", i < 4)} title={c.name} lines={[regionOf(c), lineOf(c, today)]} />
              ))}
            </Tiles>
          </Results>
        </LiveSearch>
      </Block>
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

/** What opens an inner page of Cidades: the way back, and, on a phone or inside a trip, the page's own name in the place of "Nós". */
const Top = ({ from, title, back, trailing = false }: { from: From; title: string; back: React.ReactNode; trailing?: boolean }) =>
  from.stop ? (
    <PageHead title={title} back={back} trailing={trailing} />
  ) : (
    <>
      <OneHead title={title} back={back} trailing={trailing} />
      {back}
    </>
  );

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
  const [rows, tips, used, cities, countries, covers, photos, trip] = await Promise.all([readCityRows(db), readTips(db, id), readCategoriesByUse(db), readCities(db), readCountries(db), readCovers(db), firstTipPhotos(db, id), toTrip(db, from, id)]);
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
  const opens = {
    label: "Nova dica",
    form: (
      <NewTip>
        <TipFields city={id} used={used} />
        {Object.entries(kept(from)).map(([name, value]) => (
          <input key={name} type="hidden" name={name} value={value} />
        ))}
      </NewTip>
    ),
  };
  const cover = covers.get(id);
  // The links of the page in one call: the hero, which is large, and the first small photo of each tip.
  const link = await photoLinks(db, [...(cover ? [cover.photo] : []), ...shown.flatMap((t) => photos.get(t.tip_id) ?? [])]);
  const photoOf = (t: Tip) => {
    const photo = photos.get(t.tip_id);
    return photo ? link(photo) : null;
  };
  /** Inside a trip, where "Nós" is not on the page, the city names it; on a phone its name is at the top. */
  const Name = from.stop ? "h1" : "h2";

  return (
    <>
      <OneHead title={c.name} back={trip ?? toCities} trailing={Boolean(city)} />
      {trip ?? toCities}
      <Columns
        wide="right"
        left={
          <section className="flex min-w-0 flex-col gap-4">
            <CoverHero src={cover ? link(cover.photo) : null} stand={cityStand(c)} credit={cover?.credit} />
            <div className="flex flex-col gap-1 wrap-anywhere">
              {city ? (
                <div className="flex items-start justify-between gap-2 max-lg:contents">
                  <Name className="min-w-0 flex-1 self-center text-title-1 font-extrabold max-lg:hidden">{c.name}</Name>
                  <Opener menu look="more" dock="more" label="Mudar a cidade ou a capa" title={c.name}>
                    <div className="flex flex-wrap gap-2">
                      <ChooseCover city={id} has={Boolean(cover)} stand={cityStand(c)} />
                      <EditCity city={city} countries={countries} removable={c.stops === 0 && c.tips === 0} />
                    </div>
                  </Opener>
                </div>
              ) : null}
              <p>{placeOf(c)}</p>
              <p className="text-meta text-muted">{join(visitOf(c), c.tips > 0 && tipFigures(c))}</p>
              {city?.notes ? <p className="whitespace-pre-wrap">{city.notes}</p> : null}
            </div>
          </section>
        }
        right={
          <Block
            title="Dicas"
            count={tips.length > 0 ? counted(shown.length, "dica", "dicas") : undefined}
            opens={tips.length > 0 ? opens : undefined}
          >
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
                {tips.length === 0 ? (
                  <Empty title="Nenhuma dica ainda." opens={{ ...opens, look: "main" }}>
                    O que vocês querem ver, comer e comprar na cidade fica aqui, com as fotos.
                  </Empty>
                ) : shown.length > 0 ? null : filters > 0 ? (
                  <Empty title="Nenhuma dica com esses filtros." action={<ClearLink href={href({ category: "", mustSee: false, query: "" })}>Limpar filtros</ClearLink>}>
                    Mude a busca ou os filtros.
                  </Empty>
                ) : (
                  <Empty>{f.status === "feitas" ? "Nenhuma dica feita ainda." : "Todas as dicas já foram feitas."}</Empty>
                )}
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
                      trail={t.photos > 0 ? <Picture src={photoOf(t)} stand={PHOTO_STAND} className="size-14 rounded-field" /> : null}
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
  const [found, photos, cities, used] = await Promise.all([readTip(db, id), readTipPhotos(db, id), readCityRows(db), readCategoriesByUse(db)]);
  if (!found) return gone;
  const { tip: t, city } = found;
  const cityName = cities.find((c) => c.city_id === city)?.name;
  const link = (value: string | null, label: string) => {
    const href = linkOf(value);
    return href ? (
      <a href={href} target="_blank" rel="noopener noreferrer" className={button.tonal}>
        {label}
      </a>
    ) : null;
  };

  return (
    <>
      <Top from={from} title={t.title} back={<BackLink href={from.stop ? cityOfStop(city, from.stop, from.tab) : cityPage(city)}>{cityName ?? "Voltar"}</BackLink>} trailing />
      <Columns
        left={
          <Surface as="section" className="flex flex-col gap-2">
            <div className="flex items-start gap-1">
              <div className="-ml-2">
                <TipTick id={id} title={t.title} done={t.status === "done"} />
              </div>
              <div className="min-w-0 flex-1 pt-2">
                {from.stop ? null : <h2 className="max-lg:hidden">{t.title}</h2>}
                <p className="text-meta wrap-anywhere text-muted">{tipFacts(t)}</p>
              </div>
            </div>
            {t.body ? <p className="whitespace-pre-wrap wrap-anywhere">{t.body}</p> : null}
            {t.notes ? <p className="text-meta whitespace-pre-wrap wrap-anywhere text-muted">Notas: {t.notes}</p> : null}
            <div className="flex flex-wrap gap-2">
              {link(t.source_url, "De onde veio")}
              {link(t.maps_url, "Ver no mapa")}
            </div>
            <div className="max-lg:contents">
              <EditDialog
                look="tonal"
                dock="more"
                title="Editar dica"
                action={writeTip}
                fields={<TipFields city={city} cities={cities} used={used} t={t} />}
                remove={{ action: deleteTip.bind(null, { cidade: city, ...kept(from) }), id, also: "Apaga também as fotos dela." }}
              >
                Editar a dica
              </EditDialog>
            </div>
          </Surface>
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
      <CategoryChoice used={used} value={t?.categories} />
      {t ? null : <PhotoChoice />}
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
      look="tonal"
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
