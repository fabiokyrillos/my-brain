/** Shared form fields for entries and reminders. */

/** Two columns from 640 px; one column on a phone, where a date field needs the whole row. */
export const pairClass = "grid grid-cols-1 gap-3 sm:grid-cols-2";

export const inputClass = "min-h-12 w-full min-w-0 rounded-field border border-control bg-white px-3 py-2.5 text-body";

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5 text-label">
      {label}
      {children}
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
}: {
  name: string;
  options: Record<string, string>;
  value: string | null;
  empty?: string;
}) {
  return (
    <select key={value ?? ""} name={name} defaultValue={value ?? ""} className={inputClass}>
      {empty !== undefined ? <option value="">{empty}</option> : null}
      {Object.entries(options).map(([k, v]) => (
        <option key={k} value={k}>
          {v}
        </option>
      ))}
    </select>
  );
}
