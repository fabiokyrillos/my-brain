import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "My Brain",
  description: "O segundo cérebro da casa.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body className="min-h-dvh bg-white text-neutral-900 antialiased">{children}</body>
    </html>
  );
}
