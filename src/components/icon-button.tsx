import Link from "next/link";
import { Icon, type IconName } from "./icons";
import { LinkPending } from "./link-pending";

const round = "press grid shrink-0 place-items-center rounded-full aria-disabled:opacity-60 disabled:opacity-60";
// It grows with the text, until three of them would not leave room for a name.
const own = "size-[max(44px,min(2.75rem,13vw))]";

/**
 * The looks of a control that is only an icon: a circle of 44 px, or of 48 beside a field. `bare`: at the end of a row or
 * in a bar of its own; `alone`: it stands by itself on the page, with a ground; `raised`: the same over the head of a page;
 * `main` makes something, or sends it; `field` stands beside a field, and has its edge.
 */
export const iconButton = {
  bare: `${round} ${own}`,
  alone: `${round} ${own} bg-sunken`,
  raised: `${round} ${own} raised`,
  main: `${round} size-12 bg-night text-sun`,
  field: `${round} size-12 border border-control bg-card`,
  /** The same with something in use behind it. */
  fieldOn: `${round} size-12 bg-night text-on-night`,
  /** On the corner of a picture: a small disc to the eye, 44 px to the finger. Its icon is in a `CornerDisc`. */
  corner: "press absolute -top-2 -right-2 grid size-11 place-items-start justify-items-end rounded-full disabled:opacity-60",
  /** Inside a field, whose padding is of one size. */
  inField: `${round} size-[44px] text-muted`,
  /** To the one before or after what is between the two: of one size, so that the name between them keeps its room. */
  step: `${round} size-[44px] edge border-ink`,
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
