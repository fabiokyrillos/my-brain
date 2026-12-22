"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/session";
import { addTipPhoto, deleteTipPhoto, deleteTipWithFiles, deleteUnopened, fetchElsewhere, originalOf, replaceOldPhoto } from "@/lib/tip-photos";
import { markTip, saveTip } from "@/lib/tips";
import { linkOf } from "@/lib/us";
import { TIP_COST_KEYS, oneOf } from "@/lib/vocab";

/** Each action used by a NoticeForm answers with a line for the person, or null when it was saved. */
type Notice = string | null;

const get = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

/** An inner page of Cidades, with the stop it was opened from, when there was one. */
const inner = (to: Record<string, string>) => `/nos?${new URLSearchParams({ ver: "viagens", ...Object.fromEntries(["cidade", "dica", "parada", "aba"].flatMap((k) => (to[k] ? [[k, String(to[k])]] : []))) })}`;

/** A new tip opens its own page, where the photos are added. */
export async function writeTip(_: Notice, form: FormData): Promise<Notice> {
  const { supabase } = await requireSession();
  const id = get(form, "id") || undefined;
  const links = { source_url: linkOf(get(form, "source_url")), maps_url: linkOf(get(form, "maps_url")) };
  if (get(form, "source_url") && !links.source_url) return "O link de onde veio precisa ser um endereço da internet.";
  if (get(form, "maps_url") && !links.maps_url) return "O mapa precisa ser um endereço da internet.";
  const saved = await saveTip(
    supabase,
    {
      city_id: get(form, "city_id"),
      title: get(form, "title"),
      body: get(form, "body"),
      notes: get(form, "notes"),
      categories: [...form.getAll("categories").map(String), ...get(form, "new_categories").split(",")],
      must_see: get(form, "must_see") === "1",
      cost: oneOf(TIP_COST_KEYS, form.get("cost")),
      ...links,
    },
    { id },
  );
  if ("error" in saved) return saved.error;
  if (!id) redirect(inner({ dica: saved.id, parada: get(form, "parada"), aba: get(form, "aba") }));
  refresh();
  return null;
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
  redirect(inner(to));
}

/** Deletes a city that no stop and no tip uses: the table refuses the others. */
export async function deleteCity(_: Notice, form: FormData): Promise<Notice> {
  const { supabase } = await requireSession();
  const { error } = await supabase.from("cities").delete().eq("id", get(form, "id"));
  if (error) return "Não consegui excluir a cidade. Tente de novo.";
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
