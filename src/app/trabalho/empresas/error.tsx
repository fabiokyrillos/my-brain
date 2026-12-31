"use client";

import { BackLink } from "@/components/back-link";
import { type Failure, PageFailed } from "@/components/page-failed";
import { WORK } from "@/lib/work";

export default function Failed(failure: Failure) {
  return <PageFailed {...failure} title="Empresas" back={<BackLink href={WORK}>Trabalho</BackLink>} what="Não consegui ler as empresas." safe="Elas estão guardadas, com as suas pessoas." />;
}
