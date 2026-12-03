import type { EntryExtraction } from "./extraction-schema";
import type { HouseholdPlanAnswer, HouseholdVocabulary } from "./household-query-schema";
import type { TaskCommandProposal } from "./task-command-schema";
import type { AIUsageDetails } from "./usage-details";

export type ExtractionInput = {
  content: string;
  locale: "pt-BR" | "en";
  timezone: string;
  currentTime: string;
  knownContext?: string;
};

export type ExtractionResult = AIUsageDetails & {
  extraction: EntryExtraction;
  model: string;
  rawOutput: unknown;
};

export type EmbeddingResult = AIUsageDetails & {
  embedding: number[];
  model: string;
};

export type ChatSource = {
  id: string;
  /**
   * `OD-2Q-1`, signed as option A — **one vocabulary, not two.**
   *
   * `task` is here because `generateReview` retrieves tasks and used to label
   * them `memory:`. That is not cosmetic: `resolve-sources.ts` looks a `memory`
   * up in the `memories` table, so a task uuid stored under that type resolves
   * to "unavailable" for **every** task citation while every entry citation
   * passes — a feature that ships green and silently answers none of the
   * owner's actual questions. `2Q-FOUNDATION-003` executes that failure.
   *
   * The provider is generic in this field: it interpolates it into the source
   * envelope and filters returned ids against the set it was given. Widening it
   * therefore costs no prompt change and no migration.
   */
  type: "entry" | "memory" | "task" | "reminder";
  content: string;
  occurredAt: string;
  /**
   * The vector similarity, for a source the RPC ranked. `null` for a source
   * matched by text (Life Brain B.2: tasks and reminders have no vector), so no
   * caller can mistake a title match for a ranked one. Nothing downstream reads
   * it; the prompt carries id, type, date and content only.
   */
  similarity: number | null;
};

/**
 * One earlier turn of the same conversation (Life Brain B.0, `LB-B-004`).
 * The assistant's own prior answers travel back as context; the user's prior
 * questions are user content and are framed as such in the prompt.
 */
export type ChatTurn = {
  role: "user" | "assistant";
  content: string;
};

export type ChatInput = {
  question: string;
  locale: "pt-BR" | "en";
  timezone: string;
  sources: ChatSource[];
  responseDetail?: "short" | "balanced" | "detailed";
  agentStyle?: string;
  /**
   * The current instant as ISO-8601 (`LB-B-003`). Without it the model cannot
   * answer "última vez", "amanhã" or "essa semana" — the extraction prompt has
   * always sent it and the chat prompt never did.
   */
  now?: string;
  /** The most recent turns of this conversation, oldest first, bounded by the caller. */
  history?: readonly ChatTurn[];
  /**
   * Household answers (ADR-195). Figures the database computed from the
   * owner's Casa records for this question, already written out as text. The
   * model quotes them; it is told never to recompute them. Absent for every
   * question that is not about the household, and the prompt is then
   * byte-identical to what it was before this field existed.
   */
  householdFacts?: string;
};

/**
 * Household answers (ADR-195). Everything the planner is given: the question,
 * the owner's local date, and the vocabulary it may choose from. No record, no
 * amount and no id.
 */
export type HouseholdPlanInput = {
  readonly question: string;
  readonly locale: "pt-BR" | "en";
  /** The owner's local date, `YYYY-MM-DD`. */
  readonly today: string;
  readonly vocabulary: HouseholdVocabulary;
};

/** The plan as the model wrote it. The caller bounds it with `normalizeHouseholdPlan`. */
export type HouseholdPlanResult = AIUsageDetails & {
  readonly plan: HouseholdPlanAnswer;
  readonly model: string;
  readonly promptVersion: string;
  readonly strategyVersion: string;
};

export type ChatResult = AIUsageDetails & {
  answer: string;
  citedSourceIds: string[];
  model: string;
};

/**
 * Life Brain E.5 part 2 (ADR-175). What a streamed answer returns: the bill and
 * the model's complete output, **unvalidated**. `output` is the parsed JSON, or
 * `null` when the text was not JSON (a truncated stream). The caller records
 * the usage first and validates second, so a defective output still has its
 * cost in the ledger.
 */
export type StreamedChatAnswer = AIUsageDetails & {
  model: string;
  output: unknown;
};

export type ChatStreamOptions = {
  /** Called with each newly written piece of the `answer` string, decoded. */
  onAnswerDelta: (text: string) => void;
  /** Aborts the provider request, e.g. when the owner closes the page. */
  signal?: AbortSignal;
};

/**
 * Life Brain B.8 (ADR-163). The candidates for today's conversation
 * suggestions, in the caller's order. `kind` is the caller's category name and
 * `label` the row's own name; both are data for the model, never instructions.
 */
export type SuggestionPickInput = {
  readonly locale: "pt-BR" | "en";
  /** The owner's local date, `YYYY-MM-DD`. */
  readonly localDay: string;
  readonly candidates: readonly { readonly kind: string; readonly label: string }[];
};

/** Positions in `candidates`, in range and without repeats, at most three. */
export type SuggestionPickResult = AIUsageDetails & {
  readonly indexes: readonly number[];
  readonly model: string;
};

/**
 * Everything the command parser is given. Notably absent: any task, any task
 * id, any candidate list, and the operation key. The model receives the user's
 * own sentence and nothing else about their data (PRD §12.7, 2E-OWNERSHIP-005).
 */
export type TaskCommandParseInput = {
  commandText: string;
  locale: "pt-BR" | "en";
};

export type TaskCommandParseResult = AIUsageDetails & {
  proposal: TaskCommandProposal;
  model: string;
  /**
   * Carried out of the provider because `ai_usage_events` has no column for
   * either, and 2E-COMMAND-012 requires both to be recorded on the operation
   * the proposal eventually produces.
   */
  promptVersion: string;
  strategyVersion: string;
};

/**
 * `2J-VOICE-003`. What the provider is given to transcribe.
 *
 * Deliberately minimal. No entry id, no task, no user content beyond the audio
 * itself, and no prompt: the provider receives a recording and returns text.
 * Authorization, confirmation and the write all live outside it, exactly as
 * they do for every other method on this interface.
 */
export type TranscriptionInput = {
  /** The recording. Never persisted anywhere by this repository. */
  audio: Blob;
  /**
   * The container the browser produced -- `audio/webm` on Chromium,
   * `audio/mp4` on Safari. Carried explicitly rather than inferred, because a
   * pipeline that assumes one container fails on half the target devices.
   */
  mimeType: string;
  locale: "pt-BR" | "en";
};

export type TranscriptionResult = AIUsageDetails & {
  /** The transcript. A draft for the user to edit -- never an entry. */
  text: string;
  model: string;
};
