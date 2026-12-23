import { Field, inputClass } from "@/components/fields";

/** The names already used, for every `PayerField` of the page: the browser's own suggestions for a text field. */
export const PAYERS = "pagadores";
export const PayerNames = ({ names }: { names: string[] }) => (
  <datalist id={PAYERS}>
    {names.map((name) => (
      <option key={name} value={name} />
    ))}
  </datalist>
);

/** "De quem", of an income: who paid it. `names`: the ones to suggest, when the page has no `PayerNames` of its own. */
export function PayerField({ value, names }: { value: string; names?: string[] }) {
  return (
    <>
      <Field label="De quem (opcional)">
        <input name="counterparty" defaultValue={value} list={PAYERS} maxLength={120} autoComplete="off" className={inputClass} />
      </Field>
      {names ? <PayerNames names={names} /> : null}
    </>
  );
}
