"use client";

import { BackLink } from "@/components/back-link";
import { type Failure, PageFailed } from "@/components/page-failed";

export default function Failed(failure: Failure) {
  return <PageFailed {...failure} title="Para arrumar" back={<BackLink origin href="/financas">Finanças</BackLink>} what="Não consegui ver o que há para arrumar." safe="Nada mudou nos seus lançamentos." />;
}
