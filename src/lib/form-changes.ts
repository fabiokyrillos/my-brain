// When a form counts as changed: what its fields say now, beside what they said when it was opened or last saved.

/** What is read of a field; those of the page have more. */
export type FormField = { tagName: string; type: string; name: string; value: string; checked?: boolean };

const BUTTONS = new Set(["button", "submit", "reset", "image"]);

/** Everything a form says, in one text: two of them are equal only when no field differs. A field with no name counts too, as what is typed there would be lost, but not while it is empty: a search that came or went says nothing. */
export function written(fields: Iterable<FormField>) {
  const all: (string | boolean)[] = [];
  for (const f of fields) {
    if (!["INPUT", "SELECT", "TEXTAREA"].includes(f.tagName) || BUTTONS.has(f.type) || (!f.name && !f.value)) continue;
    all.push(f.type === "checkbox" || f.type === "radio" ? !!f.checked : f.value);
  }
  return JSON.stringify(all);
}
