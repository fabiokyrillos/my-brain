import { iconButton } from "./icon-button";
import { Icon, type IconName } from "./icons";

/** A page of another site: a round button with its name beside it. */
export function OutLink({ href, icon, children }: { href: string; icon: IconName; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="press inline-flex min-h-control items-center gap-2 rounded-full pr-2 text-label">
      <span className={iconButton.alone}>
        <Icon name={icon} />
      </span>
      {children}
    </a>
  );
}
