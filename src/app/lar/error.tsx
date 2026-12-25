"use client";

import { useSearchParams } from "next/navigation";
import { type Failure, PageFailed } from "@/components/page-failed";
import { HouseTabs } from "../views";

const WHAT: Record<string, string> = { compras: "a lista de compras", datas: "as datas" };

export default function Failed(failure: Failure) {
  return <PageFailed {...failure} root title="Casa" tabs={<HouseTabs />} what={WHAT[useSearchParams().get("ver") ?? ""] ?? "as tarefas da casa"} />;
}
