import { counted } from "./text.ts";

// The album of a trip: how many photos it holds, which of them "Resumo" shows, and what is said of those that go. No
// secrets, so the browser has it too; tested in album.test.ts.

export const PHOTOS_PER_TRIP = 30;

/** What became of one photo that was sent, when it was not saved: `lost`, there was no answer, and nobody knows. */
export type AlbumProblem = "failed" | "full" | "gone" | "lost";
export const isProblem = (answer: string): answer is AlbumProblem => ["failed", "full", "gone", "lost"].includes(answer);

/** What is said of the `n` photos of one send that ended the same way. */
export function albumProblem(problem: AlbumProblem, n: number): string {
  const some = counted(n, "foto", "fotos");
  if (problem === "full") return overAlbum(n);
  if (problem === "gone") return "Essa viagem não existe mais.";
  if (problem === "lost") return `Fiquei sem resposta de ${some}. Confira a conexão e veja aqui ${n === 1 ? "se ela chegou" : "quais chegaram"} antes de enviar de novo.`;
  return `${some} ${n === 1 ? "não foi enviada" : "não foram enviadas"}. Adicione de novo aqui.`;
}

/** Of those beyond the room that there is, which are not sent. */
export const overAlbum = (left: number) => `São no máximo ${PHOTOS_PER_TRIP} fotos por viagem: ${left === 1 ? "1 ficou" : `${left} ficaram`} de fora.`;

/** The room that is left, said before more are chosen. */
export function roomWords(photos: number): string {
  const room = PHOTOS_PER_TRIP - photos;
  return room <= 0 ? `São ${PHOTOS_PER_TRIP}, o máximo de uma viagem.` : room === 1 ? "Cabe mais 1." : `Cabem mais ${room}.`;
}

/** "14 de 30". */
export const howMany = (photos: number) => `${photos} de ${PHOTOS_PER_TRIP}`;

/** What one square of "Resumo" is: a photo, the way to all of them with how many are not in sight, or nothing. */
export type Square = "photo" | { more: number } | null;
const squareOf = (place: number, photos: number, squares: number): Square =>
  place >= Math.min(photos, squares) ? null : place === squares - 1 && photos > squares ? { more: photos - squares + 1 } : "photo";

/** The squares, in their order: six on a phone, eight on a computer; the last one counts itself among those that it stands for. */
export const squaresOf = (photos: number) =>
  Array.from({ length: Math.min(photos, 8) }, (_, place) => ({ phone: squareOf(place, photos, 6), desk: squareOf(place, photos, 8) }));
