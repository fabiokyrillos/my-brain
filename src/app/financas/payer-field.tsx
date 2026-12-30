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

/** "De quem", of an income: who paid it. `names`: the ones to suggest, when the page has no `PayerNames` of its own. `focus`: it was just asked for. `changed`: only from the browser, as the editing draws this on the server, which can give no function. */
export function PayerField({ value, names, focus, changed }: { value: string; names?: string[]; focus?: boolean; changed?: (value: string) => void }) {
  return (
    <>
      <Field label="De quem (opcional)">
        <input name="counterparty" defaultValue={value} autoFocus={focus} onChange={changed && ((e) => changed(e.target.value))} list={PAYERS} maxLength={120} autoComplete="off" className={inputClass} />
      </Field>
      {names ? <PayerNames names={names} /> : null}
    </>
  );
}
