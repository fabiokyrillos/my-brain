"use client";

import { BackLink } from "@/components/back-link";
import { type Failure, PageFailed } from "@/components/page-failed";

export default function Failed(failure: Failure) {
  return <PageFailed {...failure} title="Novidades" back={<BackLink href="/mais" className="lg:hidden">Conta e mais</BackLink>} what="as novidades" />;
}
