import "server-only";
import OpenAI from "openai";
import { EMBEDDING_DIMENSIONS, EMBEDDING_MODEL } from "./models";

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
