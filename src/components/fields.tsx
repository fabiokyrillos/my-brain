/** Shared form fields for entries and reminders. */

/** Two columns from 640 px; one column on a phone, where a date field needs the whole row. */
export const pairClass = "grid grid-cols-1 gap-3 sm:grid-cols-2";

/** Two short fields side by side wherever both fit, a phone included; one under the other with large text. */
export const sideClass = "grid grid-cols-[repeat(auto-fit,minmax(min(100%,max(9rem,(100%-0.75rem)/2)),1fr))] gap-3";

/** A field that was refused has its edge in the colour of a failure; what is wrong is said under it (`useProblems`). */
const refused = "aria-invalid:edge aria-invalid:border-danger";
export const inputClass = `min-h-field w-full min-w-0 rounded-field border border-control bg-card px-3 py-2.5 text-body desk:py-1.5 ${refused}`;

/** The one amount of a form, as large as a figure. */
export const amountClass = `min-w-0 flex-1 basis-[4.5em] rounded-field border border-control bg-card px-[min(0.75rem,3vw)] py-1 font-display text-figure-l text-[length:inherit]! ${refused}`;
/** A file to choose, with the button of the browser drawn as one of ours. */
export const fileClass = `min-h-field w-full min-w-0 rounded-field border border-control bg-card p-1.5 text-meta file:mr-3 file:min-h-9 file:rounded-full file:bg-sunken file:px-4 file:font-semibold desk:p-1 desk:file:min-h-7 ${refused}`;

/** The same, for a select or a date: their words cannot wrap, so large text stops growing where "setembro de 2026" would be cut. */
export const lineClass = `${inputClass} text-ellipsis fit-body/5.5`;

export function Field({ label, children }: { label: React.ReactNode; children: React.ReactNode }) {
  return (
    <Checked>
      <label className="flex min-w-0 flex-col gap-1.5 text-label">
        {label}
        {children}
      </label>
    </Checked>
  );
}

/** What holds a field that is in no `Field`, and the place, under it, where its form says what is wrong with it (`useProblems`). */
export const Checked = ({ className = "flex min-w-0 flex-col gap-1.5", children }: { className?: string; children: React.ReactNode }) => (
  <div data-field className={className}>
    {children}
    <div data-problem className="w-full empty:hidden" />
  </div>
);

/** A box to check, with its words beside it; the whole line answers to the finger. */
export function CheckField({ name, value = "1", defaultChecked, children }: { name: string; value?: string; defaultChecked?: boolean; children: React.ReactNode }) {
  return (
    <label className="flex min-h-control items-center gap-3">
      <input type="checkbox" name={name} value={value} defaultChecked={defaultChecked} className="size-5 shrink-0" />
      <span className="min-w-0">{children}</span>
    </label>
  );
}

/**
 * A mounted select ignores a new `defaultValue`, and a form's reset takes it back to the option it was mounted
 * with. The key mounts it again when the saved value changes, so the next save does not send the old one back.
 */
export function Select({
  name,
  options,
  value,
  empty,
  label,
  live = false,
  className = "",
}: {
  name: string;
  options: Record<string, string>;
  value: string | null;
  empty?: string;
  /** Its name, when it stands outside a Field. */
  label?: string;
  /** In a `LiveForm`, which writes the value by itself: mounted again, it would lose the focus. */
  live?: boolean;
  className?: string;
}) {
  return (
    <select key={live ? name : (value ?? "")} name={name} aria-label={label} defaultValue={value ?? ""} className={`${lineClass} ${className}`}>
      {empty !== undefined ? <option value="">{empty}</option> : null}
      {Object.entries(options).map(([k, v]) => (
        <option key={k} value={k}>
          {v}
        </option>
      ))}
    </select>
  );
}
