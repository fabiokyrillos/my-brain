import "server-only";
import { whyFailed } from "@/lib/place-lookup";
import { COMMONS, type Candidate, type Host, WIKIS, candidateOf, fileNamed, pageOf, pageTitled, searchFor } from "@/lib/wikimedia";

/**
 * The picture of a city at Wikipedia, for its cover. Asked only for one city, after a press of the person: "Buscar na
 * Wikipédia" in its page, or, in the round of the cities with no photo, the press that brought that one city to the screen
 * ("Escolher", "Usar esta foto", "Pular") and "Ver outra". Never for the next city, never in a loop, never in bulk, never
 * while a page is rendered. The model has no part in it, and nothing is saved here. Never log a query, an answer, an
 * address or a credit.
 */

/** As Wikimedia's policy asks: what this is, and where to read about it. */
const AGENT = "MyBrain/2.0 (+https://github.com/fabiokyrillos/my-brain)";
const WAIT = 4_000;
const MAX_ANSWER = 1024 * 1024;

/** One question to one of the three hosts: no redirect, 4 s, 1 MB. */
async function ask(host: Host, question: Record<string, string>): Promise<unknown> {
  const res = await fetch(`https://${host}/w/api.php?${new URLSearchParams(question)}`, {
    headers: { "User-Agent": AGENT, "Api-User-Agent": AGENT, Accept: "application/json" },
    redirect: "manual",
    credentials: "omit",
    cache: "no-store",
    signal: AbortSignal.timeout(WAIT),
  });
  if (res.status !== 200 || !res.body) throw Object.assign(new Error(), { status: res.status });
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
    size += chunk.length;
    if (size > MAX_ANSWER) throw Object.assign(new Error(), { code: "too_large" }); // leaving the loop cancels the download
    chunks.push(chunk);
  }
  return JSON.parse(await new Blob(chunks as BlobPart[]).text());
}

/** What the first question already said, for the second photo: the page in English that the Portuguese one names, and the file of that one. */
export type Second = { english: string | null; file: string | null };
export type Found = { photo: Candidate; more: Second | null };

/**
 * One photo that may be the cover of a city: of its page in Portuguese, or else in English. "none": there is no page, or
 * no photo that may be used; "failed": it could not be asked. `more`: there may be a second one, of the page in English,
 * which is asked for only with `after`, and then nothing that is known already is asked again.
 */
export async function findCover(name: string, where: string, after?: Second): Promise<Found | "none" | "failed"> {
  const [portuguese, english] = WIKIS;
  try {
    let known = after;
    if (!known) {
      const first = pageOf(await ask(portuguese, searchFor(name, where)), name);
      known = { english: first?.english ?? null, file: first?.file ?? null };
      const own = first?.file ? candidateOf(await ask(COMMONS, fileNamed(first.file)), first.title) : null;
      if (own) return { photo: own, more: known };
    }
    // The page in English is the one the Portuguese page names; without one, only a page with the city's very name.
    const second = pageOf(await ask(english, known.english ? pageTitled(known.english) : searchFor(name, where)), known.english ?? name);
    if (!second?.file || second.file === known.file || (!known.english && second.title.toLowerCase() !== name.toLowerCase())) return "none";
    const photo = candidateOf(await ask(COMMONS, fileNamed(second.file)), second.title);
    return photo ? { photo, more: null } : "none";
  } catch (error) {
    console.error("cover search failed", whyFailed(error));
    return "failed";
  }
}
