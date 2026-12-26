"use client";

import { type Failure, PageFailed } from "@/components/page-failed";
import { ToSummary } from "../../views";

export default function Failed(failure: Failure) {
  return <PageFailed {...failure} title="Compromissos" back={<ToSummary />} what="Não consegui ler o que já está comprometido." safe="Suas parcelas e recorrências estão guardadas." />;
}
