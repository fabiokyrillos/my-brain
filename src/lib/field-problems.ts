// Which field of a form a refusal is about, and the words for what a field itself refuses. The answers of the actions stay
// plain sentences, which the conversation tells too: the form that gets one finds its field here. No imports.

/** What a field says of itself: its kind, its limits, and what the browser found wrong with it. */
export type Checked = {
  type: string;
  min?: string;
  max?: string;
  /** The words of the browser, or those that the page gave the field. */
  validationMessage: string;
  validity: Pick<ValidityState, "valueMissing" | "typeMismatch" | "badInput" | "rangeUnderflow" | "rangeOverflow" | "customError">;
};

/** "2026-12-25" as it is typed in a date field. */
const typedDay = (date: string) => date.split("-").reverse().join("/");

/** What is wrong with a field, in words of the app: those of the browser follow its own language. */
export function fieldProblem({ type, min, max, validationMessage, validity: v }: Checked) {
  if (v.customError) return validationMessage;
  // A day that is not in the calendar, and letters where a number goes, are empty for the browser too.
  if (v.badInput) return type === "date" ? "Confira a data: ela está incompleta ou não existe." : "Escreva um número.";
  if (v.valueMissing) return type === "date" ? "Escolha a data." : type === "file" ? "Escolha um arquivo." : type.startsWith("select") ? "Escolha uma opção." : "Preencha este campo.";
  if (v.typeMismatch && type === "email") return "Escreva o e-mail completo, como nome@exemplo.com.";
  if (v.rangeUnderflow || v.rangeOverflow) {
    if (type === "date") return v.rangeOverflow ? `Escolha uma data até ${typedDay(max ?? "")}.` : `Escolha uma data a partir de ${typedDay(min ?? "")}.`;
    return min && max ? `Use um número de ${min} a ${max}.` : v.rangeOverflow ? `Use no máximo ${max}.` : `Use no mínimo ${min}.`;
  }
  return validationMessage;
}

/** What stands above the button when the form was not sent: the fields to look at, by their names. */
export function summaryOf(names: string[]) {
  const said = names.filter(Boolean).map((n) => `“${n}”`);
  if (said.length < names.length || said.length === 0) return names.length > 1 ? "Confira os campos marcados." : "Confira o campo marcado.";
  return said.length === 1 ? `Confira o campo ${said[0]}.` : `Confira os campos ${said.slice(0, -1).join(", ")} e ${said.at(-1)}.`;
}

/** From 1 to 5, with one decimal at most, as `parseRating` reads it; an empty one is no rating. */
const noRating = (text: string) => text.trim() !== "" && !/^0*([1-4]([.,]\d0*)?|5([.,]0+)?)$/.test(text.trim());

type Place = { fields: string[]; wrong?: (value: string) => boolean };
const at = (...fields: string[]): Place => ({ fields });

/** Each refusal that is about one field, and the names that this field has in the forms; "…" is what a sentence goes on with. A test keeps them those of the code. */
export const PLACES: Record<string, Place> = {
  // Finanças
  "O valor precisa ser um número, como 50 ou 1.234,56.": at("amount"),
  "O valor precisa ser um número maior que zero, como 50 ou 1.234,56.": at("amount"),
  "Escreva a descrição.": at("description"),
  "Escreva a descrição, com até 300 letras.": at("description"),
  "Escolha a data.": at("occurred_on", "date", "next_due_on"),
  "Escolha a categoria.": at("category_id"),
  "Escolha a subcategoria.": at("subcategory_id"),
  "Escolha a forma de pagamento.": at("payment_method"),
  "Essa subcategoria não existe mais nesta categoria. Escolha de novo.": at("subcategory_id"),
  "Já existe uma subcategoria com esse nome nesta categoria.": at("name"),
  "Escreva o nome.": at("name"),
  "Já existe uma recorrência com esse nome.": at("name"),
  "O dia do mês vai de 1 a 31. Deixe vazio para o que vem no cartão.": at("due_day"),
  "Escolha se o valor é fixo ou variável.": at("amount_kind"),
  "Escolha um mês que já acabou.": at("month"),
  "Parcelado: de 2 a 48 vezes.": at("installments"),
  "Repetir todo mês: escolha um dos doze meses depois da data.": at("repeat"),
  "Escolha um arquivo .csv.": at("file"),
  "O arquivo passa de 300 KB.": at("file"),
  "Arquivo recusado. …": at("file"),
  // Casa
  "Escreva o nome da tarefa.": at("title"),
  "O intervalo vai de 1 a 730 dias.": at("every_days"),
  "Parcela e fatura de cartão não viram tarefa.": at("title"),
  "O dia não pode ser no futuro.": at("on"),
  "Escreva o item.": at("name", "title"),
  "Escreva o nome da data.": at("title"),
  "Essa data não existe no calendário.": at("event_date"),
  "O aviso vai de 0 a 60 dias antes.": at("notify_days_before"),
  "Parcela e fatura de cartão não viram data.": at("title"),
  // Lembretes, registros, mural
  "Escreva o título do lembrete.": at("title"),
  "Escolha a data do lembrete.": at("date"),
  "Essa hora já passou. Escolha outra.": at("time"),
  "Parcela ou fatura de cartão não vira lembrete.": at("title"),
  "Escreva o que você quer guardar.": at("text", "raw_text"),
  "Texto longo demais …": at("text", "raw_text"),
  "Confira a data de “Vence em”.": at("expires_on"),
  "Escreva a nota.": at("content"),
  // Trabalho
  "Escreva o que foi.": at("summary"),
  "Escreva o nome da empresa.": at("name"),
  "O nome tem no máximo …": at("name"),
  "Você já tem uma empresa chamada …": at("name"),
  "Você já tem alguém com esse nome.": at("name"),
  // Nós
  "Escreva o título do momento.": at("title"),
  "Escolha uma data que já passou, ou hoje.": at("date"),
  "Escreva o nome do lugar.": at("name"),
  "Já existe o lugar …": at("name"),
  "Escolha o lugar ou escreva o nome dele.": at("place_id"),
  "O Instagram precisa ser um endereço ou um @nome.": at("instagram_url"),
  "O mapa precisa ser um endereço da internet.": at("maps_url"),
  "As notas vão de 1 a 5, com uma casa decimal.": { fields: ["rating", "item_rating"], wrong: noRating },
  "Escreva o título da dica.": at("title"),
  "O link de onde veio precisa ser um endereço da internet.": at("source_url"),
  "Escreva o título da viagem.": at("title"),
  "Escreva o nome da cidade.": at("city_name", "name"),
  "Já existe a cidade …": at("city_name", "name"),
  "Há mais de uma cidade chamada …": at("state"),
  "Escolha o país de …": at("country"),
  "Escolha o estado de …": at("state"),
  "Escolha o primeiro e o último dia.": { fields: ["starts_on", "ends_on"], wrong: (value) => !value },
  "O último dia não pode vir antes do primeiro.": at("ends_on"),
  "Escreva o título da reserva.": at("title"),
  "O link precisa ser um endereço da internet.": at("link"),
  "Escolha o país.": at("country", "code"),
  "Escolha o estado.": at("state", "code"),
  // Entrar
  "Informe e-mail e senha.": at("email"),
  "E-mail ou senha incorretos.": at("password"),
};

/** The field that a refusal is about, among those of the form that got it; none when it is about no field, or about one that is not there. */
export function fieldOf<F extends { name: string; value: string }>(refusal: string, fields: F[]): F | undefined {
  const place = PLACES[refusal] ?? Object.entries(PLACES).find(([said]) => said.endsWith("…") && refusal.startsWith(said.slice(0, -1)))?.[1];
  if (!place) return undefined;
  const named = place.fields.flatMap((name) => fields.filter((f) => f.name === name));
  return place.wrong ? named.find((f) => place.wrong!(f.value)) : named[0];
}
