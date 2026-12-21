export const card = "rounded-lg border border-neutral-200";
export const quiet = "rounded-md border border-neutral-300 px-3 py-1 text-sm";
export const save = "self-end rounded-md bg-neutral-900 px-4 py-1.5 text-white";
export const summary = "cursor-pointer px-3 py-1.5 text-sm text-neutral-600";
export const tab = (active: boolean) =>
  `-mb-px border-b-2 pb-1.5 ${active ? "border-neutral-900 font-medium" : "border-transparent text-neutral-600"}`;
