import Link from "next/link";
import { stillWords } from "@/lib/chores";
import { Icon } from "./icons";
import { LinkPending } from "./link-pending";

/** The chores that stand still for too long, only counted, in one quiet line that leads to "Pendências", at the end of what is late. Nothing without any. */
export function StillRow({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <Link href="/pendencias" className="press relative flex min-h-row flex-wrap items-center gap-x-3 rounded-field text-muted">
      <span className="-ml-2 grid w-11 shrink-0 place-items-center desk:w-9">
        <Icon name="bell" size={20} />
      </span>
      <span className="min-w-0 flex-1 basis-32 wrap-anywhere">
        {stillWords(count)}
      </span>
      <span className="ml-auto flex shrink-0 items-center gap-1 font-semibold text-ink">
        Rever
        <Icon name="right" size={18} />
      </span>
      <LinkPending />
    </Link>
  );
}
