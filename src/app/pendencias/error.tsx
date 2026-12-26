"use client";

import { BackLink } from "@/components/back-link";
import { type Failure, PageFailed } from "@/components/page-failed";

export default function Failed(failure: Failure) {
  return <PageFailed {...failure} title="Pendências" back={<BackLink href="/">Hoje</BackLink>} what="Não consegui ler as pendências." safe="Elas continuam esperando você." />;
}
