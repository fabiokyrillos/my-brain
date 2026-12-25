import { searchTalks } from "@/lib/conversation";
import { requireSession } from "@/lib/session";
import { searches } from "@/lib/talk";
import { answer, notOurs, readBody } from "../answer";

/** The conversations that have the words. A POST, so that what is searched for is in no address, and in no log of one. */
export async function POST(request: Request) {
  const body = await readBody<{ words: unknown }>(request);
  if (!body) return notOurs();
  const session = await requireSession();
  const words = typeof body.words === "string" ? body.words : "";
  if (!searches(words)) return answer({ talks: [], count: 0 });
  try {
    return answer(await searchTalks(session, words));
  } catch (error) {
    console.error("conversation search failed", error);
    return answer({ error: "Não consegui buscar. Tente de novo." }, 500);
  }
}
