import { handleMessage } from "@/lib/ai/agent";
import { transcribe } from "@/lib/ai/openai";
import { findMemberByPhone, openMemberSession } from "@/lib/supabase/system";
import { answer, authorized, parseInbound } from "@/lib/whatsapp";

// The agent may call the model several times for one message, after a transcription.
export const maxDuration = 60;

const NOT_UNDERSTOOD = "Não consegui entender o áudio. Pode mandar de novo ou escrever?";
const ONLY_TEXT = "Por enquanto eu entendo só texto e mensagens de voz.";
const TOO_LONG = "Mensagem longa demais (até 4.000 caracteres).";
const FAILED = "Algo deu errado do meu lado e a mensagem não foi guardada. Tente de novo daqui a pouco.";

/** One message from Evolution (`messages.upsert`), forwarded untouched by n8n. */
export async function POST(request: Request) {
  if (!authorized(request)) return new Response(null, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    console.warn("whatsapp inbound: body is not JSON");
    return answer();
  }
  const inbound = parseInbound(body);
  if (inbound.kind === "invalid") console.warn("whatsapp inbound: unreadable payload, keys:", inbound.keys.join(", "));
  if (inbound.kind !== "message") return answer();

  const member = await findMemberByPhone(inbound.phone);
  if (!member) return answer(); // only the two members' numbers may use the door
  const reply = (text: string) => answer([{ to: member.phone, text }]);

  let text = inbound.text;
  if (!text && inbound.audio) {
    text = inbound.audio.base64 ? await transcribe(inbound.audio.base64, inbound.audio.mimetype) : null;
    if (!text) return reply(NOT_UNDERSTOOD);
  }
  if (!text) return reply(ONLY_TEXT);
  text = text.trim();
  if (text.length > 4000) return reply(TOO_LONG);

  let session: Awaited<ReturnType<typeof openMemberSession>> | null = null;
  try {
    session = await openMemberSession(member);
    const said = await handleMessage(session, text, {
      channel: "whatsapp",
      externalId: `wa:${inbound.id}`,
      data: inbound.audio ? { audio: true, seconds: inbound.audio.seconds } : {},
    });
    return said === null ? answer() : reply(said); // null: this message id was already handled
  } catch (error) {
    console.error("whatsapp inbound failed", error instanceof Error ? error.message : error);
    return reply(FAILED);
  } finally {
    await session?.close();
  }
}
