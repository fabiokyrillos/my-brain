import Link from "next/link";
import { Icon } from "./icons";
import { LinkPending } from "./link-pending";

/** What stands still for too long (`words`: chores, reminders), only counted, in one quiet line that leads to "Pendências", at the end of what is late. `part`: where it is there. */
export function StillRow({ words, part }: { words: string; part?: string }) {
  return (
    <Link href={part ? `/pendencias#${part}` : "/pendencias"} className="press relative flex min-h-row flex-wrap items-center gap-x-3 rounded-field text-muted">
      <span className="-ml-2 grid w-11 shrink-0 place-items-center desk:w-9">
        <Icon name="bell" size={20} />
      </span>
      <span className="min-w-0 flex-1 basis-32 wrap-anywhere">
        {words}
      </span>
      <span className="ml-auto flex shrink-0 items-center gap-1 font-semibold text-ink">
        Rever
        <Icon name="right" size={18} />
      </span>
      <LinkPending />
    </Link>
  );
}
