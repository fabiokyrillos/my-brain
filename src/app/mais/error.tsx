"use client";

import { type Failure, PageFailed } from "@/components/page-failed";
import { AccountHead } from "../heads";

export default function Failed(failure: Failure) {
  return <PageFailed {...failure} head={<AccountHead unnamed="Conta e mais" />} what="a sua conta" />;
}
