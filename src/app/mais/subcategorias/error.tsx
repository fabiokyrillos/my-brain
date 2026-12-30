"use client";

import { BackLink } from "@/components/back-link";
import { type Failure, PageFailed } from "@/components/page-failed";

export default function Failed(failure: Failure) {
  return <PageFailed {...failure} title="Subcategorias" back={<BackLink origin href="/financas">Finanças</BackLink>} what="Não consegui ler as subcategorias." safe="Elas estão guardadas." />;
}
