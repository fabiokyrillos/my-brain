import { Icon, type IconName } from "./icons";

const base = "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-[min(1.25rem,5.5vw)] py-2 text-center text-body leading-tight font-bold aria-disabled:opacity-60 disabled:opacity-60";

/**
 * The looks of a button, for `<button>`, `SubmitButton` and links that act as one. Primary: the main action of a page,
 * one per page at most. Secondary: every other action, a form inside a page included. Text: a link or a small action.
 */
export const button = {
  primary: `${base} bg-ink text-white`,
  secondary: `${base} border-2 border-ink bg-white text-ink`,
  text: "inline-flex min-h-11 items-center gap-1.5 text-label underline underline-offset-4 aria-disabled:opacity-60 disabled:opacity-60",
};
export type ButtonKind = keyof typeof button;

/** The accent icon inside a primary button. */
export const ButtonIcon = ({ name }: { name: IconName }) => <Icon name={name} size={20} stroke={2.6} className="text-accent" />;

/** The look of what is chosen among a few: a tab, a filter, a kind. */
export const pill = (on: boolean) =>
  `relative inline-flex min-h-11 shrink-0 items-center rounded-full border px-4 text-label ${on ? "border-ink bg-ink text-white" : "border-control bg-white"}`;
