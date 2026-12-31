"use client";

import { BackLink } from "@/components/back-link";
import { type Failure, PageFailed } from "@/components/page-failed";

export default function Failed(failure: Failure) {
  return <PageFailed {...failure} title="Trabalho" back={<BackLink phone href="/mais">Conta</BackLink>} what="Não consegui ler o trabalho." safe="As reuniões e as demandas estão guardadas." />;
}
