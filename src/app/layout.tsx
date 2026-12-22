import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, DM_Sans } from "next/font/google";
import { cookies } from "next/headers";
import { Suspense } from "react";
import { FocusRing } from "@/components/focus-ring";
import { Nav } from "@/components/nav";
import { PendingCount } from "@/components/pending-count";
import { ShellProvider, TakeTalk } from "@/components/shell";
import { readOpenTalk } from "@/lib/conversation";
import { memberName } from "@/lib/session";
import "./globals.css";

const display = Bricolage_Grotesque({ subsets: ["latin"], weight: ["700", "800"], variable: "--font-bricolage" });
const text = DM_Sans({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--font-dm-sans" });

export const metadata: Metadata = {
  title: "My Brain",
  description: "O segundo cérebro da casa.",
};

// `cover`: the bar paints the safe area under it. `resizes-content`: what is written stays above the keyboard. The colour is
// the page's own, so that the top of the phone goes on with it.
export const viewport: Viewport = { viewportFit: "cover", interactiveWidget: "resizes-content", themeColor: "#ffffff" };

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // Whether this computer keeps the conversation open beside the page.
  const docked = (await cookies()).get("conversa")?.value === "1";
  return (
    <html lang="pt-BR" className={`${display.variable} ${text.variable}`}>
      <body className="min-h-dvh antialiased">
        <ShellProvider docked={docked}>
          <Nav
            member={
              <Suspense>
                <Member />
              </Suspense>
            }
          />
          {/* A page is laid out by the room it has, which the panel of the conversation takes from it: `wide:`, `narrow:`. */}
          <div className="@container/page">{children}</div>
          <Suspense>
            <Conversation />
          </Suspense>
          <Suspense>
            <PendingCount />
          </Suspense>
        </ShellProvider>
        <FocusRing />
      </body>
    </html>
  );
}

/** Read again with every page that is: what a save or a "Desfazer" changed shows in the open conversation too. */
async function Conversation() {
  return <TakeTalk reading={await readOpenTalk()} />;
}

async function Member() {
  const name = await memberName();
  return name ? <p className="text-meta text-muted">{name}</p> : null;
}
