import { handleMessage } from "@/lib/ai/agent";
import { dropIfEmpty, readTalkPage, readTalks, startTalk, touchTalk } from "@/lib/conversation";
import { requireSession } from "@/lib/session";
import { MESSAGE_MAX } from "@/lib/talk";
import { isId } from "@/lib/text";

/**
 * The conversations of the app, for the panel that every page has. It is a route handler and not a server action because
 * an answer takes long: actions run one at a time in the browser, so it would hold every "Feito" of the page until it came.
 */

// The agent may call the model several times for one message.
export const maxDuration = 60;

const answer = (body: object, status = 200) => Response.json(body, { status, headers: { "cache-control": "private, no-store" } });
const NO_SUCH = "Não encontrei essa conversa. Comece uma nova.";

/** With `conversa`, that conversation, "ultima" for the one used last, or none; with `antes`, some of the list (empty: the latest). */
export async function GET(request: Request) {
  const session = await requireSession();
  const params = new URL(request.url).searchParams;
  const [before, which] = [params.get("antes"), params.get("conversa")];
  if (before && Number.isNaN(Date.parse(before))) return answer({ error: "Não encontrei essas conversas." }, 400);
  if (which && which !== "ultima" && !isId(which)) return answer({ error: NO_SUCH }, 404);
  try {
    if (before !== null) return answer(await readTalkPage(session, before || null));
    const read = await readTalks(session, which || null);
    return which && which !== "ultima" && !read.open ? answer({ error: NO_SUCH }, 404) : answer(read);
  } catch (error) {
    console.error("conversation read failed", error);
    return answer({ error: "Não consegui carregar a conversa. Tente de novo." }, 500);
  }
}

/** One message from the person, for the conversation it names, or for a new one; answers with it, the assistant's reply in it. */
export async function POST(request: Request) {
  // A form of another site cannot send this type.
  if (!request.headers.get("content-type")?.startsWith("application/json")) return answer({ error: "Pedido inválido." }, 415);
  const session = await requireSession();
  const body = (await request.json().catch(() => null)) as { text?: unknown; conversation?: unknown } | null;
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  const given = body?.conversation ?? null;
  if (!text) return answer({ error: "Escreva a mensagem." }, 400);
  if (text.length > MESSAGE_MAX) return answer({ error: `Mensagem longa demais (até ${MESSAGE_MAX.toLocaleString("pt-BR")} caracteres).` }, 400);
  if (given !== null && !(typeof given === "string" && isId(given))) return answer({ error: NO_SUCH }, 404);
  try {
    if (given && !(await touchTalk(session, given))) return answer({ error: NO_SUCH }, 404);
    const id = given ?? (await startTalk(session, text));
    try {
      await handleMessage(session, text, id);
    } catch (error) {
      if (!given) await dropIfEmpty(session, id);
      throw error;
    }
    return answer(await readTalks(session, id));
  } catch (error) {
    console.error("sending a message failed", error);
    return answer({ error: "Não consegui guardar a mensagem. Verifique a conexão e tente de novo." }, 500);
  }
}
