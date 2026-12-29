"use server";

import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/session";
import { type Changed, type CoverChoice, type Owner, changedOf, chooseCover, clearCover, coverChoices, deleteCityWithFiles, dropBefore, largeTipPhotos, putCoverBack, saveCover } from "@/lib/covers";
import { type Second, findCover } from "@/lib/cover-search";
import { addTipPhoto, deleteTipPhoto, deleteTipWithFiles, deleteUnopened, fetchElsewhere, originalOf, replaceOldPhoto } from "@/lib/tip-photos";
import { markTip, saveTip } from "@/lib/tips";
import { PHOTOS_OFF } from "@/lib/cities";
import { isId } from "@/lib/text";
import { linkOf } from "@/lib/us";
import { BRAZIL_STATES, TIP_COST_KEYS, oneOf } from "@/lib/vocab";
import type { Done } from "@/components/done-line";
import { keeping } from "./saving";

/** Each action used by a NoticeForm answers with a line for the person, or null when it was saved. */
type Notice = string | null;

const get = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

/** An inner page of Cidades, with the stop it was opened from, when there was one. */
const inner = (to: Record<string, string>) => `/nos?${new URLSearchParams({ ver: "viagens", ...Object.fromEntries(["cidade", "dica", "parada", "aba"].flatMap((k) => (to[k] ? [[k, String(to[k])]] : []))) })}`;

/** A new tip opens its own page (`go`), once the photos chosen in its form went to it (`NewTip`). */
export async function writeTip(_: Notice, form: FormData): Promise<Notice | { id: string; done: Done; go?: string }> {
  const { supabase } = await requireSession();
  const id = get(form, "id") || undefined;
  const links = { source_url: linkOf(get(form, "source_url")), maps_url: linkOf(get(form, "maps_url")) };
  if (get(form, "source_url") && !links.source_url) return "O link de onde veio precisa ser um endereço da internet.";
  if (get(form, "maps_url") && !links.maps_url) return "O mapa precisa ser um endereço da internet.";
  const save = () =>
    saveTip(
      supabase,
      {
        city_id: get(form, "city_id"),
        title: get(form, "title"),
        body: get(form, "body"),
        notes: get(form, "notes"),
        categories: form.getAll("categories").map(String),
        must_see: get(form, "must_see") === "1",
        cost: oneOf(TIP_COST_KEYS, form.get("cost")),
        ...links,
      },
      { id },
    );
  const from = { parada: get(form, "parada"), aba: get(form, "aba") };
  const kept = await keeping(supabase, "tip", id, save, (saved) =>
    id ? { text: "Salvo." } : { text: "Dica guardada.", go: inner({ dica: saved.id, ...from }), gone: inner({ cidade: get(form, "city_id"), ...from }) },
  );
  return "error" in kept ? kept.error : { id: kept.saved.id, done: kept.done, go: kept.go };
}

export async function setTipStatus(_: Notice, form: FormData): Promise<Notice> {
  const { supabase } = await requireSession();
  const saved = await markTip(supabase, get(form, "id"), { status: get(form, "status") === "done" ? "done" : "want" });
  refresh();
  return saved === null ? "Não consegui salvar. Tente de novo." : null;
}

/** `to`: the city's page, as `inner` takes it. */
export async function deleteTip(to: Record<string, string>, _: Notice, form: FormData): Promise<Notice> {
  const { supabase } = await requireSession();
  if ((await deleteTipWithFiles(supabase, get(form, "id"))) === null) return "Não consegui excluir a dica. Tente de novo.";
  refresh();
  redirect(inner(to));
}

/** Deletes a city that no stop and no tip uses, with the files of its cover. */
export async function deleteCity(_: Notice, form: FormData): Promise<Notice> {
  const { supabase } = await requireSession();
  if (!(await deleteCityWithFiles(supabase, get(form, "id")))) return "Não consegui excluir a cidade. Tente de novo.";
  refresh();
  redirect("/nos?ver=viagens&lista=cidades");
}

// Photos. The browser asks for the page again when it is done, so that the links are not made anew after each tap.

const copiesOf = (form: FormData) => {
  const [photo, thumb] = [form.get("photo"), form.get("thumb")];
  return photo instanceof Blob && thumb instanceof Blob ? { photo, thumb } : null;
};

export async function sendTipPhoto(form: FormData): Promise<Notice> {
  const { supabase } = await requireSession();
  const copies = copiesOf(form);
  return copies ? addTipPhoto(supabase, get(form, "tip_id"), copies) : "Escolha uma foto.";
}

/** The caption or "Comprado" of a photo. False when it was not saved. */
export async function changeTipPhoto(id: string, change: { caption: string } | { bought: boolean }): Promise<boolean> {
  const { supabase } = await requireSession();
  const row = "caption" in change ? { caption: String(change.caption).trim().slice(0, 300) || null } : { bought: change.bought === true };
  const { data } = await supabase.from("tip_photos").update(row).eq("id", String(id)).select("id").maybeSingle();
  return Boolean(data);
}

export async function removeTipPhoto(id: string): Promise<boolean> {
  const { supabase } = await requireSession();
  return deleteTipPhoto(supabase, String(id));
}

// The cover of a city and the photo of a trip. The page is read again with the answer, so that what shows it has the new
// one. Each change answers with what it changed, for "Desfazer", or with a line about why it did not.

const ownerOf = (owner: Owner): Owner | null => (isId(String(owner?.id)) && (owner.of === "city" || owner.of === "trip") ? { of: owner.of, id: String(owner.id) } : null);
const GONE = "Isso não existe mais.";

/** The photos of the city's tips, to choose a cover from; null when they could not be read. */
export async function coverPhotos(city: string): Promise<CoverChoice[] | null> {
  const { supabase } = await requireSession();
  return isId(String(city)) ? coverChoices(supabase, String(city)).catch(() => null) : null;
}

export async function chooseCoverPhoto(city: string, photo: string): Promise<Changed | string> {
  const { supabase } = await requireSession();
  const answer = isId(String(city)) ? await chooseCover(supabase, String(city), String(photo)) : GONE;
  refresh();
  return answer;
}

/** "Buscar na Wikipédia": one photo to confirm. Nothing is saved. `after`: what was found first, for "Ver outra". */
export async function searchCover(city: string, after?: Second) {
  const { supabase } = await requireSession();
  if (!isId(String(city))) return "failed" as const;
  const word = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 300) : null);
  const { data } = await supabase.from("cities").select("name, state_code, countries(name)").eq("id", String(city)).maybeSingle();
  const row = data as unknown as { name: string; state_code: string | null; countries: { name: string } } | null;
  return row ? findCover(row.name, (row.state_code && BRAZIL_STATES[row.state_code]) || row.countries.name, after && { english: word(after.english), file: word(after.file) }) : ("failed" as const);
}

/** The photos of the tips of a city, large, for the round of the cities; null when they could not be read. */
export async function roundPhotos(city: string) {
  const { supabase } = await requireSession();
  return isId(String(city)) ? largeTipPhotos(supabase, String(city)).catch(() => null) : null;
}

/** "Agora não" of the card of the cities with no photo: it is not there on this device until they are more than these. */
export async function putPhotosOff(cities: number): Promise<void> {
  await requireSession();
  (await cookies()).set(PHOTOS_OFF, String(Math.max(0, Math.trunc(Number(cities)) || 0)), { path: "/", maxAge: 400 * 24 * 60 * 60, httpOnly: true, sameSite: "lax" });
  refresh();
}

/** A photo made small in the browser: one that the member sent, or, with a credit and a source, the one confirmed for a city. */
export async function sendCover(form: FormData): Promise<Changed | string> {
  const { supabase } = await requireSession();
  const owner = ownerOf({ of: get(form, "of") as Owner["of"], id: get(form, "id") });
  const [copies, credit, source] = [copiesOf(form), get(form, "credit"), get(form, "source")];
  if (!copies || !owner) return "Escolha uma foto.";
  const answer = await saveCover(supabase, owner, copies, credit || source ? { credit, source } : null);
  refresh();
  return answer;
}

export async function removeCover(whose: Owner): Promise<Changed | string> {
  const { supabase } = await requireSession();
  const owner = ownerOf(whose);
  const answer = owner ? await clearCover(supabase, owner) : GONE;
  refresh();
  return answer;
}

/** "Desfazer" of any of these: a line when it could not be done. */
export async function undoCover(whose: Owner, what: Changed): Promise<Notice> {
  const { supabase } = await requireSession();
  const owner = ownerOf(whose);
  const changed = owner && changedOf(owner, what);
  const problem = owner && changed ? await putCoverBack(supabase, owner, changed) : "Não consegui desfazer. Tente de novo.";
  refresh();
  return problem;
}

/** Once that can no longer be asked for: the files that were there before go. */
export async function settleCover(whose: Owner, what: Changed): Promise<void> {
  const { supabase } = await requireSession();
  const owner = ownerOf(whose);
  const changed = owner && changedOf(owner, what);
  if (owner && changed) await dropBefore(supabase, owner, changed);
}

// Old photos: "Reduzir fotos antigas", and one opened before that.

export async function oldPhotoOriginal(id: string) {
  const { supabase } = await requireSession();
  return originalOf(supabase, String(id));
}

export async function oldPhotoBytes(id: string) {
  const { supabase } = await requireSession();
  return fetchElsewhere(supabase, String(id));
}

export async function reduceOldPhoto(form: FormData): Promise<boolean> {
  const { supabase } = await requireSession();
  const copies = copiesOf(form);
  return copies ? replaceOldPhoto(supabase, get(form, "id"), copies) : false;
}

export async function removeUnopened(ids: string[]): Promise<number | null> {
  const { supabase } = await requireSession();
  return deleteUnopened(supabase, ids.map(String).slice(0, 500));
}
