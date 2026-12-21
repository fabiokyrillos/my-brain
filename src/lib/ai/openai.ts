import "server-only";
import OpenAI, { toFile } from "openai";
import { EMBEDDING_DIMENSIONS, EMBEDDING_MODEL, TRANSCRIBE_MODEL } from "./models";

let client: OpenAI | null | undefined;

/** The OpenAI client, or null when OPENAI_API_KEY is not set. The key never leaves the server. */
export function openai(): OpenAI | null {
  if (client === undefined) {
    const apiKey = process.env.OPENAI_API_KEY;
    client = apiKey ? new OpenAI({ apiKey, maxRetries: 1, timeout: 45_000 }) : null;
  }
  return client;
}

/** Embeds each text; null when there is no key or the call fails (the caller saves without it). */
export async function embed(texts: string[]): Promise<number[][] | null> {
  const ai = openai();
  if (!ai || texts.length === 0) return null;
  try {
    const res = await ai.embeddings.create({
      model: EMBEDDING_MODEL,
      dimensions: EMBEDDING_DIMENSIONS,
      input: texts,
    });
    return res.data.sort((a, b) => a.index - b.index).map((d) => d.embedding);
  } catch (error) {
    console.error("embedding failed", error);
    return null;
  }
}

/** The text an entry's embedding is computed from. */
export function entryEmbeddingText(summary: string | null, rawText: string) {
  return summary ? `${summary}\n\n${rawText}` : rawText;
}

/** pgvector's text form, which PostgREST casts to vector. */
export function toVector(values: number[]) {
  return `[${values.join(",")}]`;
}

const AUDIO_EXTENSIONS: Record<string, string> = { ogg: "ogg", opus: "ogg", mpeg: "mp3", mp3: "mp3", mp4: "m4a", aac: "m4a", wav: "wav", webm: "webm" };

/** Transcribes a voice note (base64) in Portuguese; null when there is no key, no audio or the call fails. */
export async function transcribe(base64: string, mimetype: string): Promise<string | null> {
  const ai = openai();
  const audio = Buffer.from(base64, "base64");
  if (!ai || audio.length === 0) return null;
  const type = mimetype.split(";")[0].trim() || "audio/ogg";
  const extension = AUDIO_EXTENSIONS[type.split("/")[1] ?? ""] ?? "ogg";
  try {
    const res = await ai.audio.transcriptions.create({
      model: TRANSCRIBE_MODEL,
      language: "pt",
      file: await toFile(audio, `voice.${extension}`, { type }),
    });
    return res.text.trim() || null;
  } catch (error) {
    console.error("transcription failed", error);
    return null;
  }
}
