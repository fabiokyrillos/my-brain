"use client";

import { useSearchParams } from "next/navigation";
import { type Failure, PageFailed } from "@/components/page-failed";
import { HouseTabs } from "../views";

const WHAT: Record<string, { what: string; safe: string }> = {
  compras: { what: "Não consegui ler a lista de compras.", safe: "Os itens estão guardados." },
  datas: { what: "Não consegui ler as datas.", safe: "Elas estão guardadas." },
};
const CHORES = { what: "Não consegui ler as tarefas da casa.", safe: "Elas estão guardadas, com quem fez cada uma." };

export default function Failed(failure: Failure) {
  return <PageFailed {...failure} root title="Casa" tabs={<HouseTabs />} {...(WHAT[useSearchParams().get("ver") ?? ""] ?? CHORES)} />;
}
