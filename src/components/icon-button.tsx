import Link from "next/link";
import { Icon, type IconName } from "./icons";
import { LinkPending } from "./link-pending";

const round = "press grid shrink-0 place-items-center rounded-full aria-disabled:opacity-60 disabled:opacity-60";
const own = "size-icon";

/**
 * The looks of a control that is only an icon: a circle of 44 px, or of 48 beside a field; on a computer, of 28 and 36. `bare`: at the end of a row or
 * in a bar of its own; `alone`: it stands by itself on the page, with a ground; `raised`: the same over the head of a page;
 * `main` makes something, or sends it; `field` stands beside a field, and has its edge.
 */
export const iconButton = {
  bare: `${round} ${own}`,
  alone: `${round} ${own} bg-sunken`,
  raised: `${round} ${own} raised`,
  /** On night. */
  night: `${round} ${own} bg-on-night/15 text-on-night`,
  main: `${round} size-field bg-night text-sun`,
  field: `${round} size-field border border-control bg-card`,
  /** In the top bar of a phone, over the page: a disc to the eye, and all of the bar to the finger. */
  bar: `${round} ${own} isolate before:absolute before:inset-1 before:-z-1 before:rounded-full before:raised`,
  /** Over a photo, whatever it is of: a dark round of its own. */
  over: `${round} ${own} bg-night/75 text-on-night`,
  /** The same as `field` with something in use behind it. */
  fieldOn: `${round} size-field bg-night text-on-night`,
  /** On the corner of a picture: a small disc to the eye, 44 px to the finger. Its icon is in a `CornerDisc`. */
  corner: "press absolute -top-2 -right-2 grid size-line place-items-start justify-items-end rounded-full disabled:opacity-60",
  /** Inside a field, whose padding is of one size. */
  inField: `${round} size-[44px] text-muted desk:size-7`,
  /** To the one before or after what is between the two: of one size, so that the name between them keeps its room. */
  step: `${round} size-[44px] edge border-ink desk:size-8`,
};

type Look = { name: string; icon: IconName; look?: keyof typeof iconButton; size?: number; stroke?: number; className?: string; children?: React.ReactNode };
type AsButton = { href?: undefined; ref?: React.Ref<HTMLButtonElement> } & Omit<React.ComponentPropsWithoutRef<"button">, "name" | "children" | "className">;
type AsLink = { href: string } & Omit<React.ComponentPropsWithoutRef<typeof Link>, "name" | "children" | "className" | "href">;

/** A control that is only an icon. `name`: what it is called; `children`: what stands on it, a count. */
export function IconButton({ name, icon, look = "bare", size, stroke, className = "", children, ...rest }: Look & (AsButton | AsLink)) {
  const looks = `relative ${iconButton[look]} ${className}`;
  const face = (
    <>
      <Icon name={icon} size={size} stroke={stroke} />
      {children}
    </>
  );
  if (rest.href !== undefined) {
    return (
      <Link {...rest} aria-label={name} className={looks}>
        {face}
        <LinkPending />
      </Link>
    );
  }
  return (
    <button type="button" {...rest} aria-label={name} className={looks}>
      {face}
    </button>
  );
}

export const CornerDisc = ({ icon }: { icon: IconName }) => (
  <span className="grid size-7 place-items-center rounded-full border border-control bg-card">
    <Icon name={icon} size={16} />
  </span>
);
