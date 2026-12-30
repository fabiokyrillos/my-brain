"use server";

import { refresh } from "next/cache";
import type { AlbumProblem } from "@/lib/album";
import type { Changed } from "@/lib/covers";
import { requireSession } from "@/lib/session";
import { isId } from "@/lib/text";
import { addAlbumPhoto, captionAlbumPhoto, coverFromAlbum, deleteAlbumPhoto } from "@/lib/trip-album";

// The album of a trip. The browser asks for the page again when it is done, so that the links are not made anew after each photo.

/** One photo with its small copy; null when it was saved. */
export async function sendAlbumPhoto(form: FormData): Promise<AlbumProblem | null> {
  const { supabase } = await requireSession();
  const [trip, photo, thumb] = [String(form.get("trip_id")), form.get("photo"), form.get("thumb")];
  if (!isId(trip) || !(photo instanceof Blob) || !(thumb instanceof Blob)) return "failed";
  return addAlbumPhoto(supabase, trip, { photo, thumb });
}

/** False when it was not saved. */
export async function writeAlbumCaption(id: string, caption: string): Promise<boolean> {
  const { supabase } = await requireSession();
  return isId(String(id)) && captionAlbumPhoto(supabase, String(id), String(caption));
}

export async function removeAlbumPhoto(id: string): Promise<boolean> {
  const { supabase } = await requireSession();
  return isId(String(id)) && deleteAlbumPhoto(supabase, String(id));
}

/** Makes a copy of it the photo of its trip; the page is read again with the answer, so that its head has it. */
export async function coverOfAlbum(id: string): Promise<{ trip: string; changed: Changed } | string> {
  const { supabase } = await requireSession();
  const answer = isId(String(id)) ? await coverFromAlbum(supabase, String(id)) : "Essa foto não existe mais.";
  refresh();
  return answer;
}
