import { handleMessage } from "@/lib/ai/agent";
import { deleteTalk, dropIfEmpty, readAbout, readTalkPage, readTalks, renameTalk, startTalk, touchTalk } from "@/lib/conversation";
import { requireSession } from "@/lib/session";
import { MESSAGE_MAX, NOT_YET, titleProblem, writtenTitle } from "@/lib/talk";
import { readWhere } from "@/lib/talk-about";
import { isId } from "@/lib/text";
import { answer, notOurs, readBody } from "./answer";

/**
 * The conversations of the app, for the panel that every page has. It is a route handler and not a server action because
 * an answer takes long: actions run one at a time in the browser, so it would hold every "Feito" of the page until it came.
 */

// The agent may call the model several times for one message.
export const maxDuration = 60;

const NO_SUCH = "Não encontrei essa conversa. Comece uma nova.";
/** The same, for one to be renamed or deleted. */
const GONE = "Não encontrei essa conversa.";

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
  const body = await readBody<{ text: unknown; conversation: unknown; where: unknown }>(request);
  if (!body) return notOurs();
  const session = await requireSession();
  const text = typeof body.text === "string" ? body.text.trim() : "";
  const given = body.conversation ?? null;
  if (!text) return answer({ error: "Escreva a mensagem." }, 400);
  if (text.length > MESSAGE_MAX) return answer({ error: `Mensagem longa demais (até ${MESSAGE_MAX.toLocaleString("pt-BR")} caracteres).` }, 400);
  if (given !== null && !(typeof given === "string" && isId(given))) return answer({ error: NO_SUCH }, 404);
  try {
    if (given && !(await touchTalk(session, given))) return answer({ error: NO_SUCH }, 404);
    const id = given ?? (await startTalk(session, text));
    try {
      // What the page is, said by the server: of what the browser sends, only which page and which ids are read.
      const about = await readAbout(session, readWhere(body.where));
      await handleMessage(session, text, id, undefined, about?.words);
    } catch (error) {
      if (!given) await dropIfEmpty(session, id);
      throw error;
    }
    // It is stored by now: were it called unsaved because this read failed, the person would send it twice.
    return await readTalks(session, id).then(answer, (error) => {
      console.error("conversation read after a message failed", error);
      return answer({ error: "A mensagem foi guardada, mas não consegui ler a conversa.", stored: true }, 500);
    });
  } catch (error) {
    console.error("sending a message failed", error);
    return answer({ error: "Não consegui guardar a mensagem. Verifique a conexão e tente de novo." }, 500);
  }
}

/** The title a person writes for one of their conversations; answers with it as it is shown, and with the one used last. */
export async function PATCH(request: Request) {
  const body = await readBody<{ conversation: unknown; title: unknown }>(request);
  if (!body) return notOurs();
  const session = await requireSession();
  if (typeof body.title !== "string") return answer({ error: "Pedido inválido." }, 400);
  const problem = titleProblem(body.title);
  if (problem) return answer({ error: problem }, 400);
  if (typeof body.conversation !== "string" || !isId(body.conversation)) return answer({ error: GONE }, 404);
  try {
    const title = await renameTalk(session, body.conversation, writtenTitle(body.title));
    return title === null ? answer({ error: GONE }, 404) : answer({ ...(await readTalks(session, null)), title });
  } catch (error) {
    console.error("renaming a conversation failed", error);
    return answer({ error: "Não consegui salvar o título. Tente de novo." }, 500);
  }
}

/** Deletes one of the person's conversations, and nothing that it saved; answers with the one that is now the last. */
export async function DELETE(request: Request) {
  const body = await readBody<{ conversation: unknown }>(request);
  if (!body) return notOurs();
  const session = await requireSession();
  if (typeof body.conversation !== "string" || !isId(body.conversation)) return answer({ error: GONE }, 404);
  try {
    const done = await deleteTalk(session, body.conversation);
    if (done === "gone") return answer({ error: GONE }, 404);
    if (done === "waiting") return answer({ error: NOT_YET }, 409);
    return answer(await readTalks(session, null));
  } catch (error) {
    console.error("deleting a conversation failed", error);
    return answer({ error: "Não consegui excluir a conversa. Tente de novo." }, 500);
  }
}
