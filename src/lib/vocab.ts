/** The closed lists from migration 20261220172306_core.sql, with their pt-BR labels. */

export const KINDS = {
  note: "Nota",
  decision: "Decisão",
  request: "Pedido",
  commitment: "Compromisso",
  appointment: "Consulta/agenda",
  event: "Acontecimento",
  idea: "Ideia",
  fact: "Fato",
} as const;

export const AREAS = {
  work: "Trabalho",
  health: "Saúde",
  family: "Família",
  home: "Casa",
  finance: "Finanças",
  travel: "Viagem",
  study: "Estudo",
  leisure: "Lazer",
  ideas: "Ideias",
  other: "Outros",
} as const;

export const RECURRENCES = {
  none: "Uma vez",
  daily: "Todo dia",
  weekly: "Toda semana",
  monthly: "Todo mês",
  yearly: "Todo ano",
} as const;

export const VISIBILITIES = { private: "Só meu", household: "Nosso" } as const;

export type Kind = keyof typeof KINDS;
export type Area = keyof typeof AREAS;
export type Recurrence = keyof typeof RECURRENCES;
export type Visibility = keyof typeof VISIBILITIES;

export const KIND_KEYS = Object.keys(KINDS) as Kind[];
export const AREA_KEYS = Object.keys(AREAS) as Area[];
export const RECURRENCE_KEYS = Object.keys(RECURRENCES) as Recurrence[];

export function oneOf<T extends string>(keys: readonly T[], value: unknown): T | null {
  return typeof value === "string" && (keys as readonly string[]).includes(value) ? (value as T) : null;
}

export function visibilityOf(value: unknown): Visibility {
  return value === "household" ? "household" : "private";
}

/** Never a reminder to pay a card instalment (product rule), checked in code as well as in the prompt. */
export function isCardInstalment(text: string) {
  const t = text.toLowerCase();
  return /cart[aã]o/.test(t) && /(parcela|presta[cç][aã]o)/.test(t);
}
