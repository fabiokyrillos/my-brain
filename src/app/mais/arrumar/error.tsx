"use client";

import { BackLink } from "@/components/back-link";
import { type Failure, PageFailed } from "@/components/page-failed";

export default function Failed(failure: Failure) {
  return <PageFailed {...failure} title="Para arrumar" back={<BackLink href="/mais">Conta e mais</BackLink>} what="Não consegui ver o que há para arrumar." safe="Nada mudou nos seus lançamentos." />;
}
