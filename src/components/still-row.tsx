import Link from "next/link";
import { counted } from "@/lib/text";
import { Icon } from "./icons";
import { LinkPending } from "./link-pending";
import { Surface } from "./surface";

/** The chores that stand still for too long, in one row that leads to "Pendências": the last of the block that they left. Nothing without any. */
export function StillRow({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <Surface as={Link} on="well" room="px-3 py-2" href="/pendencias" className="press relative flex min-h-row flex-wrap items-center gap-x-3">
      <Icon name="bell" />
      <span className="min-w-0 flex-1 basis-32 wrap-anywhere">{counted(count, "tarefa parada", "tarefas paradas")} há mais de 15 dias</span>
      <span className="ml-auto flex shrink-0 items-center gap-1 font-semibold">
        Rever
        <Icon name="right" size={18} />
      </span>
      <LinkPending />
    </Surface>
  );
}
