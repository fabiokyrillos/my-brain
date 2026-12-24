import { type Door, handleMessage } from "@/lib/ai/agent";
import { transcribe } from "@/lib/ai/openai";
import type { SentPdf } from "@/lib/ai/turn";
import { whatsappConversation } from "@/lib/conversation";
import { PDF_TYPE, pdfProblem, sentName, startsAsPdf } from "@/lib/files";
import { copiesOf, isWhole } from "@/lib/image";
import { photoName } from "@/lib/inbox";
import { parseInbound } from "@/lib/inbound";
import { handlePdf, handlePhoto } from "@/lib/photo-message";
import { findMemberByPhone, openMemberSession } from "@/lib/supabase/system";
import { boldForWhatsapp } from "@/lib/talk";
import { NOT_A_PHOTO, photoProblem, pictureKind } from "@/lib/waiting";
import { answer, authorized } from "@/lib/whatsapp";

// The agent may call the model several times for one message, after a transcription.
export const maxDuration = 60;

const NOT_UNDERSTOOD = "Não consegui entender o áudio. Pode mandar de novo ou escrever?";
const ONLY_TEXT = "Por enquanto eu entendo texto, mensagens de voz, fotos e PDF; a fatura do cartão se importa no app, em Finanças.";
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
  if (!text && !inbound.photo && !inbound.file) return reply(ONLY_TEXT);
  if (text && text.length > 4000) return reply(TOO_LONG);

  // What cannot be kept stops here, its caption too: the person sends both again. A file is what its bytes say it is.
  const externalId = `wa:${inbound.id}`;
  let photo: Door["photo"];
  let pdf: SentPdf | undefined;
  const bytes = Buffer.from((inbound.file ?? inbound.photo)?.base64 ?? "", "base64");
  const picture = pictureKind(bytes);
  if (inbound.file && (startsAsPdf(bytes) || !(inbound.photo || picture))) {
    const name = sentName(inbound.file.name);
    const problem = pdfProblem(bytes, { name, type: inbound.file.type });
    if (problem) return reply(problem);
    pdf = { called: photoName(externalId), name, file: new Blob([bytes], { type: PDF_TYPE }) };
  } else if (inbound.photo || picture) {
    const problem = photoProblem(bytes, Boolean(inbound.file));
    if (problem) return reply(problem);
    if (!(await isWhole(bytes))) return reply(NOT_A_PHOTO);
    photo = { name: photoName(externalId), file: new Blob([bytes], { type: `image/${picture}` }) };
  }

  let session: Awaited<ReturnType<typeof openMemberSession>> | null = null;
  try {
    session = await openMemberSession(member);
    const conversation = await whatsappConversation(session);
    const door: Door = {
      channel: "whatsapp",
      externalId,
      data: {
        ...(inbound.audio ? { audio: true, seconds: inbound.audio.seconds } : {}),
        ...(inbound.quoted ? { quoted: inbound.quoted } : {}),
        ...(photo ? { photo: true } : {}),
        ...(pdf ? { pdf: true } : {}),
      },
      photo,
      pdf,
      copiesOf,
    };
    const said =
      !text && photo ? await handlePhoto(session, conversation, door, photo)
      : !text && pdf ? await handlePdf(session, conversation, door, pdf)
      : await handleMessage(session, text ?? "", conversation, door);
    return said === null ? answer() : reply(boldForWhatsapp(said)); // null: this message id was already handled
  } catch (error) {
    console.error("whatsapp inbound failed", error instanceof Error ? error.message : error);
    return reply(FAILED);
  } finally {
    await session?.close();
  }
}
