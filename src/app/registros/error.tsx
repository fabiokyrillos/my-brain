"use client";

import { useSearchParams } from "next/navigation";
import { type Failure, PageFailed } from "@/components/page-failed";
import { EntriesHead } from "../heads";

export default function Failed(failure: Failure) {
  return <PageFailed {...failure} head={<EntriesHead unnamed="Registro" />} what={useSearchParams().get("id") ? "este registro" : "os registros"} />;
}
