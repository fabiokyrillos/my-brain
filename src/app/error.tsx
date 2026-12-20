"use client";

import { useEffect } from "react";
import { ReloadNotice } from "@/components/reload-notice";

/** Errors in any page, including a send whose answer never reached the phone. */
export default function ErrorPage({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => console.error(error), [error]);
  return <ReloadNotice />;
}
