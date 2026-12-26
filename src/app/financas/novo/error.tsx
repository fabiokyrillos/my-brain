"use client";

import { BackLink } from "@/components/back-link";
import { type Failure, PageFailed } from "@/components/page-failed";

export default function Failed(failure: Failure) {
  return <PageFailed {...failure} title="Novo lançamento" back={<BackLink href="/financas">Finanças</BackLink>} what="Não consegui preparar o formulário." safe="Seus lançamentos estão guardados." />;
}
