import { cookies } from "next/headers";
import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { PHOTOS_PER_TIP } from "@/lib/tip-form";
import { readOldPhotos, readTipPhotos } from "@/lib/tip-photos";
import { type CityRow, type Tip, cityLabel, distinct, inCategory, photosText, readCategoriesByUse, readCityRows, readTip, readTips, tipHas, tipsLeft } from "@/lib/tips";
import { type City, type Country, readCities, readCountries, readStop, readStops, readTrips, tripsBeginning } from "@/lib/trips";
import { aheadOf, plainRange } from "@/lib/trip-days";
import { OTHERS_SHOWN, PHOTOS_OFF, SEARCHED_FROM, cityHas, cityLine, cityState, partsOfCities, regionOf, roundOrder, withoutPhoto } from "@/lib/cities";
import { isMember } from "@/lib/session";
import { houseToday } from "@/lib/house";
import { firstTipPhotos, readCovers } from "@/lib/covers";
import { photoLinks } from "@/lib/photos";
import { counted, isId } from "@/lib/text";
import { dayWords, linkOf } from "@/lib/us";
import { BRAZIL_STATES, TIP_COSTS } from "@/lib/vocab";
import { BackLink } from "@/components/back-link";
import { Block, Empty, Row, Rows } from "@/components/block";
import { Tile, Tiles } from "@/components/card";
import { CoverPhoto, PhotoCredit } from "@/components/cover-photo";
import { DockedLink } from "@/components/acts";
import { Badge } from "@/components/badge";
import { Icon, type IconName } from "@/components/icons";
import { LinkPending } from "@/components/link-pending";
import { MoreRows } from "@/components/more-rows";
import { PageHead } from "@/components/page";
import { PhotoCard } from "@/components/photo-card";
import { PhotoHead } from "@/components/photo-head";
import { Picture } from "@/components/picture";
import { PHOTO_STAND, cityStand } from "@/components/stand";
import { button, pill } from "@/components/button";
import { ClearLink } from "@/components/clear-link";
import { Columns, type Part, Placed } from "@/components/columns";
import { EditDialog } from "@/components/edit-dialog";
import { CheckField, Field, Select, inputClass, pairClass } from "@/components/fields";
import { LiveForm, LiveSearch, Results, SearchBar, SearchField } from "@/components/live-form";
import { NoticeForm } from "@/components/notice-form";
import { SubmitButton } from "@/components/submit-button";
import { Opener } from "@/components/sheet";
import { Surface } from "@/components/surface";
import { Segments } from "@/components/tabs";
import { DoneButton, StayTick, Tick } from "@/components/tick";
import { CategoryChoice } from "./category-choice";
import { ChooseCover } from "./choose-cover";
import { cityOnGround } from "./cover";
import { NewTip, PhotoChoice } from "./new-tip";
import { OldPhotos } from "./old-photos";
import { PhotosOff } from "./photos-off";
import { Round } from "./round";
import { deleteCity, deleteTip, writeTip } from "./tip-actions";
import { FirstPhotos, TipHeadPhoto, TipPhotos } from "./tip-photos";
import { writeCity } from "./trip-actions";
import { CityFields } from "./trip-fields";
import { Notes, join } from "./trip-forms";

/** "Cidades", under Viagens: the cities, the tips of one, and one tip with its photos. */

const visitOf = (c: CityRow) =>
  c.next_visit_on ? `próxima visita: ${dayWords(c.next_visit_on)}` : c.last_visit_on ? `última visita: ${dayWords(c.last_visit_on)}` : "em nenhuma viagem";
const CITIES = "/nos?ver=viagens&lista=cidades";
const cityPage = (id: string) => `/nos?ver=viagens&cidade=${id}`;
const toCities = <BackLink href={CITIES}>Todas as cidades</BackLink>;
const megabytes = (bytes: number) => new Intl.NumberFormat("pt-BR", { style: "unit", unit: "megabyte", maximumFractionDigits: bytes < 10e6 ? 1 : 0 }).format(bytes / 1e6);

/** The trip ahead and its stops; null when there is none. */
async function tripAhead(db: SupabaseClient) {
  const { next } = aheadOf(await readTrips(db));
  return next && { ongoing: next.status === "ongoing", stops: await readStops(db, next.trip_id) };
}

const ROUND = `${CITIES}&fotos=1`;

/** "Cidades": the one of the next trip, those with something to tell of them, and the others, one line each. */
export async function CitiesView({ db, query }: { db: SupabaseClient; query: string }) {
  const today = houseToday();
  const [cities, old, countries, covers, ahead, member, kept] = await Promise.all([readCityRows(db), readOldPhotos(db), readCountries(db), readCovers(db), tripAhead(db), isMember(), cookies()]);
  const weight = [old.bytes > 0 && megabytes(old.bytes), old.unknown > 0 && `${old.unknown} sem tamanho conhecido`].filter(Boolean).join(", mais ");
  // Where the trip is, or where it begins.
  const next = ahead?.stops.find((s) => s.ends_on >= today);
  const { first, some, others } = partsOfCities(cities, next?.city_id ?? null);
  const searched = cities.length >= SEARCHED_FROM || query !== "";
  const found = query ? cities.filter((c) => cityHas(c, query)).sort((a, b) => a.name.localeCompare(b.name, "pt-BR")) : [];
  const link = await photoLinks(db, cities.flatMap((c) => covers.get(c.city_id)?.thumb ?? []));
  const picture = (c: CityRow, className: string, eager = false) => {
    const cover = covers.get(c.city_id);
    return <Picture src={cover ? link(cover.thumb) : null} stand={cityOnGround(c)} eager={eager} className={className} />;
  };
  const line = (c: CityRow) => (
    <Row key={c.city_id} alike href={cityPage(c.city_id)} picture={picture(c, "size-12 rounded-field desk:size-10")} title={<span className="font-semibold">{c.name}</span>} meta={cityLine(c, today)} />
  );

  const bare = member ? cities.filter((c) => !covers.has(c.city_id)).length : 0;
  const off = bare <= Number(kept.get(PHOTOS_OFF)?.value ?? 0);
  const opens = {
    label: "Nova cidade",
    form: (
      <NoticeForm action={writeCity} submit={<SubmitButton className="self-end">Guardar</SubmitButton>}>
        <CityForm countries={countries} />
      </NoticeForm>
    ),
  };
  if (cities.length === 0) {
    return (
      <Block title="Cidades">
        <Empty title="Nenhuma cidade ainda." opens={{ ...opens, look: "main" }}>
          Cada cidade guarda as dicas de vocês. Elas também entram com as paradas de uma viagem.
        </Empty>
      </Block>
    );
  }
  const parts: Part[] = [
    {
      key: "photos",
      is:
        bare > 0 && !off ? (
          <Surface as="section" aria-label="Cidades sem foto" room="py-3 px-4" className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <Icon name="photo" size={22} />
            <div className="flex min-w-0 flex-1 basis-36 flex-col items-start wrap-anywhere">
              <h2 className="text-title-3">{withoutPhoto(bare)}</h2>
              <p className="text-label font-normal text-muted">Escolha em um toque cada</p>
            </div>
            <div className="ml-auto flex flex-wrap items-center gap-2">
              <PhotosOff cities={bare} />
              <Link href={ROUND} prefetch={false} className={`relative ${button.primary}`}>
                Escolher
                <LinkPending />
              </Link>
            </div>
          </Surface>
        ) : null,
    },
    {
      key: "cities",
      tall: 1,
      is: (
        <>
          {searched ? (
            <LiveForm path="/nos">
              <input type="hidden" name="ver" value="viagens" />
              <input type="hidden" name="lista" value="cidades" />
              <SearchField round name="q" value={query} label="Buscar cidade" placeholder="Cidade, estado ou país" />
            </LiveForm>
          ) : null}
          <Results className="flex flex-col gap-section">
            {query ? (
              found.length > 0 ? (
                <Block title="Cidades" count={found.length}>
                  <Rows label="Cidades">{found.map(line)}</Rows>
                </Block>
              ) : (
                <Empty>Nenhuma cidade com esse nome.</Empty>
              )
            ) : (
              <>
                {first && next ? (
                  <PhotoCard
                    href={cityPage(first.city_id)}
                    picture={picture(first, "size-full", true)}
                    state={<Badge look="sun">{ahead?.ongoing ? "agora" : "próxima viagem"}</Badge>}
                    title={first.name}
                    line={join(plainRange(next.starts_on, next.ends_on), first.tips_want > 0 && tipsLeft(first.tips_want))}
                  />
                ) : null}
                {some.length > 0 ? (
                  <Block cards title="Com dicas ou viagem marcada" count={some.length}>
                    <Tiles most={3}>
                      {some.map((c, i) => (
                        <Tile key={c.city_id} href={cityPage(c.city_id)} picture={picture(c, "aspect-[8/5] w-full rounded-card", i < 4)} title={c.name} lines={[cityState(c, today) ?? ""].filter(Boolean)} />
                      ))}
                    </Tiles>
                  </Block>
                ) : null}
              </>
            )}
          </Results>
        </>
      ),
    },
    {
      key: "others",
      is:
        !query && others.length > 0 ? (
          <Block title={first || some.length > 0 ? "Outras cidades" : "Cidades"} count={others.length}>
            <MoreRows id="cidades" label="Outras cidades" first={others.slice(0, OTHERS_SHOWN).map(line)} rest={others.slice(OTHERS_SHOWN).map(line)} more={others.length - OTHERS_SHOWN === 1 ? "Ver a outra" : `Ver as outras ${others.length - OTHERS_SHOWN}`} />
          </Block>
        ) : null,
    },
  ];
  return (
    <>
      <OldPhotos ids={old.ids} weight={weight} />
      <Opener dock="main" label={opens.label}>
        {opens.form}
      </Opener>
      {bare > 0 && off ? <DockedLink label="Fotos das cidades" href={ROUND} /> : null}
      <LiveSearch>
        <Placed parts={parts} />
      </LiveSearch>
    </>
  );
}

/** The round of the photos of the cities (`Round`), in its order. */
export async function RoundView({ db }: { db: SupabaseClient }) {
  const [cities, covers, ahead, begins, member] = await Promise.all([readCityRows(db), readCovers(db), tripAhead(db), tripsBeginning(db), isMember()]);
  const bare = member ? cities.filter((c) => !covers.has(c.city_id)) : [];
  const line = roundOrder(bare, [...new Set(ahead?.stops.map((s) => s.city_id))], begins);
  return <Round home={CITIES} cities={line.map((c) => ({ id: c.city_id, name: c.name, where: regionOf(c), begins: begins.get(c.city_id) ?? 0, photos: c.photos > 0, stand: cityOnGround(c) }))} />;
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
  return <BackLink of href={from.tab === "geral" ? trip : `${trip}&aba=roteiro#parada-${from.stop}`}>{stop.trip}</BackLink>;
}

export const TIP_FILTERS = ["fazer", "feitas", "todas"] as const;
const FILTER_LABELS = { fazer: "A fazer", feitas: "Feitas", todas: "Todas" };
type Filter = { status: (typeof TIP_FILTERS)[number]; category: string; mustSee: boolean; query: string };

/** One city: its tips, a new one, and the city itself. */
export async function CityView({ db, id, f, from }: { db: SupabaseClient; id: string; f: Filter; from: From }) {
  const gone = (
    <>
      <PageHead title="Cidade" back={toCities} />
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

  const src = cover ? link(cover.photo) : null;
  const choose = <ChooseCover city={id} has={Boolean(cover)} stand={cityStand(c)} label={cover ? "Trocar a foto" : "Escolher foto"} />;
  return (
    <>
      <PhotoHead
        title={c.name}
        back={trip ?? toCities}
        edit={
          city ? (
            <Opener menu look="more" dock="more" label="Mudar a cidade ou a foto" title={c.name}>
              <div className="flex flex-wrap gap-2">
                {choose}
                <EditCity city={city} countries={countries} removable={c.stops === 0 && c.tips === 0} />
              </div>
            </Opener>
          ) : null
        }
        photo={src && cover ? { src, opens: <CoverPhoto src={src} of={c.name} credit={cover.credit} />, credit: cover.credit ? <PhotoCredit credit={cover.credit} /> : null } : null}
        stand={cityOnGround(c)}
        state={c.tips > 0 ? <Badge look="sun">{c.tips_want > 0 ? tipsLeft(c.tips_want) : counted(c.tips_done, "dica feita", "dicas feitas")}</Badge> : null}
        lines={[join(c.state_code && BRAZIL_STATES[c.state_code], c.country), visitOf(c)]}
        under={
          cover ? null : (
            <div className="flex flex-wrap items-center gap-x-3 pt-1">
              <p className="text-label text-muted">Sem foto ainda.</p>
              {choose}
            </div>
          )
        }
      />
      <Placed
        parts={[
          {
            key: "notes",
            is: city?.notes ? (
              <Block on="paper" title="Notas">
                <p className="whitespace-pre-wrap wrap-anywhere">{city.notes}</p>
              </Block>
            ) : null,
          },
          {
            key: "tips",
            tall: 1,
            is: (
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
                          lead={f.status === "fazer" ? <Tick kind="tip" id={t.tip_id} title={t.title} /> : <StayTick kind="tip" id={t.tip_id} title={t.title} done={t.status === "done"} />}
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
            ),
          },
        ]}
      />
    </>
  );
}

export const tipPage = (t: Tip, from: From) => `/nos?${new URLSearchParams({ ver: "viagens", dica: t.tip_id, ...kept(from) })}`;
export const tipFacts = (t: Tip) => join(t.must_see && "★ Imperdível", t.categories.join(", "), t.cost && TIP_COSTS[t.cost], t.status === "done" && "feita");

/** One tip: its text, its links and its photos. */
export async function TipView({ db, id, from }: { db: SupabaseClient; id: string; from: From }) {
  const gone = (
    <>
      <PageHead title="Dica" back={toCities} />
      <Empty>Essa dica não existe mais.</Empty>
    </>
  );
  if (!isId(id)) return gone;
  const [found, photos, cities, used] = await Promise.all([readTip(db, id), readTipPhotos(db, id), readCityRows(db), readCategoriesByUse(db)]);
  if (!found) return gone;
  const { tip: t, city } = found;
  const cityName = cities.find((c) => c.city_id === city)?.name;
  const link = (value: string | null, label: string, icon?: IconName) => {
    const href = linkOf(value);
    return href ? (
      <a href={href} target="_blank" rel="noopener noreferrer" className={button.tonal}>
        {icon ? <Icon name={icon} size={18} /> : null}
        {label}
      </a>
    ) : null;
  };
  const back = <BackLink of href={from.stop ? cityOfStop(city, from.stop, from.tab) : cityPage(city)}>{cityName ?? "Voltar"}</BackLink>;
  const edit = (
    <div className="contents">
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
  );
  const done = t.status === "done";
  const state = done ? <Badge look="sun">Feita</Badge> : t.must_see ? <Badge look="sun">Imperdível</Badge> : null;
  // What stands over the name is not said again under it.
  const facts = join(cityName, tipFacts({ ...t, status: "want", must_see: t.must_see && done }));
  const of = join(t.title, cityName);
  // One that is still of the old app has no link until it is opened.
  const first = photos.find((p) => p.url);
  const alone = photos.length === 0 || (photos.length === 1 && Boolean(first));

  return (
    <>
      {first?.url ? (
        <PhotoHead title={t.title} back={back} edit={edit} photo={{ src: first.url, opens: <TipHeadPhoto first={first.id} of={of} photos={photos} />, credit: null }} stand={PHOTO_STAND} state={state} lines={[facts]} />
      ) : (
        <PageHead
          title={t.title}
          back={back}
          edit={edit}
          under={
            <div className="flex flex-col gap-1">
              {state ? <div className="flex">{state}</div> : null}
              <p className="text-label wrap-anywhere text-muted first-letter:uppercase">{facts}</p>
            </div>
          }
        />
      )}
      <Columns
        left={
          <div className="flex flex-col gap-4">
            {t.body ? <p className="whitespace-pre-wrap wrap-anywhere">{t.body}</p> : null}
            {t.notes ? <p className="text-meta whitespace-pre-wrap wrap-anywhere text-muted">Notas: {t.notes}</p> : null}
            <DoneButton kind="tip" id={id} title={t.title} done={done} />
            <div className="flex flex-wrap gap-2 empty:hidden">
              {link(t.maps_url, "Ver no mapa", "pin")}
              {link(t.source_url, "De onde veio")}
            </div>
            {alone ? <FirstPhotos tipId={id} count={photos.length} max={PHOTOS_PER_TIP} /> : null}
          </div>
        }
        right={alone ? null : <TipPhotos tipId={id} of={of} photos={photos} max={PHOTOS_PER_TIP} said={photosText(t)} />}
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
