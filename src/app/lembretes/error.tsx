"use client";

import { BackLink } from "@/components/back-link";
import { type Failure, PageFailed } from "@/components/page-failed";

export default function Failed(failure: Failure) {
  return <PageFailed {...failure} title="Lembretes" back={<BackLink phone href="/mais">Conta e mais</BackLink>} what="Não consegui ler os lembretes." safe="Eles estão guardados." />;
}
