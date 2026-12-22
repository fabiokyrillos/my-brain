import { handleMessage } from "@/lib/ai/agent";
import { readEarlier, readTalk } from "@/lib/conversation";
import { requireSession } from "@/lib/session";
import { MESSAGE_MAX } from "@/lib/talk";

/**
 * The conversation, for the panel that every page has. It is a route handler and not a server action because an answer
 * takes long: actions run one at a time in the browser, so it would hold every "Feito" of the page until it came.
 */

// The agent may call the model several times for one message.
export const maxDuration = 60;

const answer = (body: object, status = 200) => Response.json(body, { status, headers: { "cache-control": "private, no-store" } });

/** The current conversation; with `antes`, some of the earlier ones (empty: the latest of them). */
export async function GET(request: Request) {
  const session = await requireSession();
  const before = new URL(request.url).searchParams.get("antes");
  if (before && Number.isNaN(Date.parse(before))) return answer({ error: "Não encontrei essas conversas." }, 400);
  try {
    return answer(before === null ? { talk: await readTalk() } : await readEarlier(session, before || null));
  } catch (error) {
    console.error("conversation read failed", error);
    return answer({ error: "Não consegui carregar a conversa. Tente de novo." }, 500);
  }
}

/** One message from the person; answers with the conversation, the assistant's reply in it. */
export async function POST(request: Request) {
  // A form of another site cannot send this type.
  if (!request.headers.get("content-type")?.startsWith("application/json")) return answer({ error: "Pedido inválido." }, 415);
  const session = await requireSession();
  const body = (await request.json().catch(() => null)) as { text?: unknown } | null;
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  if (!text) return answer({ error: "Escreva a mensagem." }, 400);
  if (text.length > MESSAGE_MAX) return answer({ error: `Mensagem longa demais (até ${MESSAGE_MAX.toLocaleString("pt-BR")} caracteres).` }, 400);
  try {
    await handleMessage(session, text);
    return answer({ talk: await readTalk() });
  } catch (error) {
    console.error("sending a message failed", error);
    return answer({ error: "Não consegui guardar a mensagem. Verifique a conexão e tente de novo." }, 500);
  }
}
