"use client";

import { usePathname } from "next/navigation";
import { type Failure, PageFailed } from "@/components/page-failed";
import { ReloadNotice } from "@/components/reload-notice";

/** Hoje, which could not be read; and the sign-in, which has no frame. Every other page has its own. */
export default function Failed(failure: Failure) {
  return usePathname() === "/login" ? <ReloadNotice /> : <PageFailed {...failure} root title="Hoje" what="o seu dia" />;
}
