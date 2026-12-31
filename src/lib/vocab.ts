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
  meeting: "Reunião",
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

/** The orders of a list of transactions, as `finance_list` names them; the first is the one it starts on. */
export const ORDERS = { newest: "Mais recentes", oldest: "Mais antigos", largest: "Maior valor", smallest: "Menor valor" } as const;
export type Order = keyof typeof ORDERS;
export const ORDER_KEYS = Object.keys(ORDERS) as Order[];
/** The others of `finance_list`, which only the heads of the table of a computer give: the list "Ordem" of a phone and the assistant have the four above. */
const HEAD_ORDERS = {
  name_up: "Descrição de A a Z",
  name_down: "Descrição de Z a A",
  category_up: "Categoria de A a Z",
  category_down: "Categoria de Z a A",
  method_up: "Forma de A a Z",
  method_down: "Forma de Z a A",
} as const;
export const LIST_ORDERS = { ...ORDERS, ...HEAD_ORDERS };
export type ListOrder = keyof typeof LIST_ORDERS;
/** Whether an order is one of the four that a phone offers. */
export const isPhoneOrder = (order: ListOrder): order is Order => order in ORDERS;
export const LIST_ORDER_KEYS = Object.keys(LIST_ORDERS) as ListOrder[];

export type Kind = keyof typeof KINDS;
export type Area = keyof typeof AREAS;
export type Recurrence = keyof typeof RECURRENCES;
export type Visibility = keyof typeof VISIBILITIES;

export const KIND_KEYS = Object.keys(KINDS) as Kind[];
/** What a record may be made: a meeting is made only by its own form and by its own tool. */
export const ENTRY_KINDS = KIND_KEYS.filter((k) => k !== "meeting");
export const AREA_KEYS = Object.keys(AREAS) as Area[];
export const RECURRENCE_KEYS = Object.keys(RECURRENCES) as Recurrence[];

export function oneOf<T extends string>(keys: readonly T[], value: unknown): T | null {
  return typeof value === "string" && (keys as readonly string[]).includes(value) ? (value as T) : null;
}

export function visibilityOf(value: unknown): Visibility {
  return value === "household" ? "household" : "private";
}

/** Never a reminder to pay a card instalment or a card bill (product rule), checked in code as well as in the prompt. */
export function isCardInstalment(text: string) {
  const t = text.toLowerCase();
  return /cart[aã]o/.test(t) && /(parcela|presta[cç][aã]o|fatura)/.test(t);
}

/** Something to pay by instalments or by invoice, of a card or not: never a reminder that nobody asked for. */
export const isBill = (text: string) => /(parcela|presta[cç][aã]o|fatura|boleto)/i.test(text);

/** What was asked of the person, or what they promised: the only kinds that can be due, or done. */
export const isDemand = (kind: string) => kind === "request" || kind === "commitment";

/** Groups and roles that are not people: `people` holds proper names of individuals only. */
const NOT_PEOPLE = new Set(
  (
    "time equipe pessoal galera turma gente todos cliente clientes chefe chefia diretoria gerente colega colegas " +
    "empresa família familia dentista médico médica medico medica esposa marido mulher " +
    "filho filha filhos mãe mae pai pais vizinho vizinha vizinhos"
  ).split(" "),
);

/** False for a group or a role ("o time", "minha esposa", "o dentista"); true for anything else, such as a name. */
export function isNamedPerson(name: string) {
  const words = name
    .trim()
    .toLowerCase()
    .replace(/^(o|a|os|as|meu|minha|meus|minhas|nosso|nossa|nossos|nossas|do|da|dos|das)\s+/, "")
    .split(/\s+/);
  return words[0] !== "" && !NOT_PEOPLE.has(words[0]);
}

/** Payment methods of `transactions` and `recurring_costs` (migration 20261221021939_phase3_finance.sql). */
export const PAYMENT_METHODS = {
  credit_card: "Cartão",
  pix: "PIX",
  cash: "Espécie",
  boleto_debit: "Boleto/Débito",
} as const;

export type PaymentMethod = keyof typeof PAYMENT_METHODS;
export const PAYMENT_METHOD_KEYS = Object.keys(PAYMENT_METHODS) as PaymentMethod[];

export const MONEY_KINDS = { expense: "Despesa", income: "Receita" } as const;
export type MoneyKind = keyof typeof MONEY_KINDS;
export const MONEY_KIND_KEYS = Object.keys(MONEY_KINDS) as MoneyKind[];

/** The card banks offered for a card expense; a statement may bring another name, kept as it came. */
export const BANKS = ["Santander", "BB", "Itaú", "Bradesco"] as const;

/** Kinds of `important_dates` (migration 20261221153034_phase4a_house.sql). */
export const DATE_KINDS = { birthday: "Aniversário", anniversary: "Data comemorativa", other: "Outra data" } as const;
export type DateKind = keyof typeof DATE_KINDS;
export const DATE_KIND_KEYS = Object.keys(DATE_KINDS) as DateKind[];

/** Kinds of `places` (migration 20261221172317_phase4b_us.sql). */
export const PLACE_KINDS = { restaurant: "Restaurante", cafe: "Café", bar: "Bar", outing: "Passeio", other: "Outro" } as const;
export type PlaceKind = keyof typeof PLACE_KINDS;
export const PLACE_KIND_KEYS = Object.keys(PLACE_KINDS) as PlaceKind[];

/** Kinds of `trip_bookings` (migration 20261221203703_phase5a_trips.sql). */
export const BOOKING_KINDS = { flight: "Voo", lodging: "Hospedagem", car: "Carro", ticket: "Ingresso", other: "Outra reserva" } as const;
export type BookingKind = keyof typeof BOOKING_KINDS;
export const BOOKING_KIND_KEYS = Object.keys(BOOKING_KINDS) as BookingKind[];

/** What a tip costs (`city_tips.cost`). */
export const TIP_COSTS = { cheap: "Barato", medium: "Preço médio", expensive: "Caro" } as const;
export type TipCost = keyof typeof TIP_COSTS;
export const TIP_COST_KEYS = Object.keys(TIP_COSTS) as TipCost[];

/** Brazil's states, by the code that `cities` and `visited_marks` keep. */
export const BRAZIL_STATES: Record<string, string> = {
  AC: "Acre", AL: "Alagoas", AP: "Amapá", AM: "Amazonas", BA: "Bahia", CE: "Ceará", DF: "Distrito Federal", ES: "Espírito Santo",
  GO: "Goiás", MA: "Maranhão", MT: "Mato Grosso", MS: "Mato Grosso do Sul", MG: "Minas Gerais", PA: "Pará", PB: "Paraíba", PR: "Paraná",
  PE: "Pernambuco", PI: "Piauí", RJ: "Rio de Janeiro", RN: "Rio Grande do Norte", RS: "Rio Grande do Sul", RO: "Rondônia", RR: "Roraima",
  SC: "Santa Catarina", SP: "São Paulo", SE: "Sergipe", TO: "Tocantins",
};
