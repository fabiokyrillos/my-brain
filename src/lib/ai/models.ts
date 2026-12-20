/** Every OpenAI model id the app uses, in one place. */

/** The chat model behind the agent loop (tools plus a structured final answer). */
export const CHAT_MODEL = "gpt-5.6-terra";

/** Embeddings for entries and queries. The column is vector(1536): do not change one without the other. */
export const EMBEDDING_MODEL = "text-embedding-3-small";
export const EMBEDDING_DIMENSIONS = 1536;
