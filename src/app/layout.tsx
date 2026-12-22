import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, DM_Sans } from "next/font/google";
import { Suspense } from "react";
import { FocusRing } from "@/components/focus-ring";
import { Nav } from "@/components/nav";
import { memberName } from "@/lib/session";
import "./globals.css";

const display = Bricolage_Grotesque({ subsets: ["latin"], weight: ["700", "800"], variable: "--font-bricolage" });
const text = DM_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-dm-sans" });

export const metadata: Metadata = {
  title: "My Brain",
  description: "O segundo cérebro da casa.",
};

// `cover`: the bar paints the safe area under it. `resizes-content`: the composer stays above the keyboard. The colour is
// the page's own, so that the top of the phone goes on with it.
export const viewport: Viewport = { viewportFit: "cover", interactiveWidget: "resizes-content", themeColor: "#ffffff" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR" className={`${display.variable} ${text.variable}`}>
      <body className="min-h-dvh antialiased">
        <Nav
          member={
            <Suspense>
              <Member />
            </Suspense>
          }
        />
        {children}
        <FocusRing />
      </body>
    </html>
  );
}

async function Member() {
  const name = await memberName();
  return name ? <p className="text-meta text-muted">{name}</p> : null;
}
