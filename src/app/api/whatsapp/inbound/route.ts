import { type Door, handleMessage } from "@/lib/ai/agent";
import { transcribe } from "@/lib/ai/openai";
import { whatsappConversation } from "@/lib/conversation";
import { readPhoto, thumbOf } from "@/lib/image";
import { photoName } from "@/lib/inbox";
import { parseInbound } from "@/lib/inbound";
import { handlePhoto } from "@/lib/photo-message";
import { findMemberByPhone, openMemberSession } from "@/lib/supabase/system";
import { boldForWhatsapp } from "@/lib/talk";
import { NOT_A_PHOTO, photoProblem } from "@/lib/waiting";
import { answer, authorized } from "@/lib/whatsapp";

// The agent may call the model several times for one message, after a transcription.
export const maxDuration = 60;

const NOT_UNDERSTOOD = "Não consegui entender o áudio. Pode mandar de novo ou escrever?";
const ONLY_TEXT = "Por enquanto eu entendo texto, mensagens de voz e fotos de visitas; a fatura do cartão se importa no app, em Finanças.";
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

  let member: Awaited<ReturnType<typeof findMemberByPhone>>;
  try {
    member = await findMemberByPhone(inbound.phone);
  } catch (error) {
    // An error status on purpose: n8n shows the execution as failed (a wrong secret key is found this way).
    console.error("whatsapp inbound: member lookup failed", error instanceof Error ? error.message : error);
    return new Response(null, { status: 503 });
  }
  if (!member) {
    // Only the two members' numbers may use the door. Never log the number, the name or the text.
    console.warn(
      `whatsapp inbound: sender is not a member (${inbound.phone.length} digits, device suffix: ${inbound.device ? "yes" : "no"})`,
    );
    return answer();
  }
  const reply = (text: string) => answer([{ to: member.phone, text }]);

  let text = inbound.text;
  if (!text && inbound.audio) {
    text = inbound.audio.base64 ? await transcribe(inbound.audio.base64, inbound.audio.mimetype) : null;
    if (!text) return reply(NOT_UNDERSTOOD);
  }
  text = text?.trim() ?? null;
  if (inbound.file && !inbound.photo) return reply(ONLY_TEXT);
  if (!text && !inbound.photo) return reply(ONLY_TEXT);
  if (text && text.length > 4000) return reply(TOO_LONG);

  // A photo that cannot be kept stops here, its caption too: the person sends both again.
  let file: Blob | null = null;
  if (inbound.photo) {
    const bytes = Buffer.from(inbound.photo.base64 ?? "", "base64");
    const problem = photoProblem(bytes, inbound.photo.document);
    if (problem) return reply(problem);
    file = await readPhoto(bytes);
    if (!file) return reply(NOT_A_PHOTO);
  }

  let session: Awaited<ReturnType<typeof openMemberSession>> | null = null;
  try {
    session = await openMemberSession(member);
    const conversation = await whatsappConversation(session);
    const externalId = `wa:${inbound.id}`;
    const photo = file ? { name: photoName(externalId), file } : undefined;
    const door: Door = {
      channel: "whatsapp",
      externalId,
      data: {
        ...(inbound.audio ? { audio: true, seconds: inbound.audio.seconds } : {}),
        ...(inbound.quoted ? { quoted: inbound.quoted } : {}),
        ...(photo ? { photo: true } : {}),
      },
      photo,
      thumbOf,
    };
    const said = text || !photo ? await handleMessage(session, text ?? "", conversation, door) : await handlePhoto(session, conversation, door, photo);
    return said === null ? answer() : reply(boldForWhatsapp(said)); // null: this message id was already handled
  } catch (error) {
    console.error("whatsapp inbound failed", error instanceof Error ? error.message : error);
    return reply(FAILED);
  } finally {
    await session?.close();
  }
}
