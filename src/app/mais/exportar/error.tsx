"use client";

import { BackLink } from "@/components/back-link";
import { type Failure, PageFailed } from "@/components/page-failed";

export default function Failed(failure: Failure) {
  return <PageFailed {...failure} title="Exportar meus dados" back={<BackLink href="/mais">Conta e mais</BackLink>} what="Não consegui abrir esta página." safe="Seus dados estão guardados." />;
}
