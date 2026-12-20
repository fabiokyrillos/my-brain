"use client";

import "./globals.css";
import { useEffect } from "react";
import { ReloadNotice } from "@/components/reload-notice";

/** Errors in the root layout itself; it replaces the layout, so it brings its own <html> and <body>. */
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => console.error(error), [error]);
  return (
    <html lang="pt-BR">
      <body className="min-h-dvh bg-white text-neutral-900 antialiased">
        <title>Erro · My Brain</title>
        <ReloadNotice />
      </body>
    </html>
  );
}
