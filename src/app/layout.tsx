import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { cookies } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { Suspense } from "react";
import { FocusRing } from "@/components/focus-ring";
import { Moves } from "@/components/moves-frame";
import { Nav } from "@/components/nav";
import { Opening } from "@/components/opening";
import { PendingCount } from "@/components/pending-count";
import { Awake } from "@/components/reread";
import { ShellProvider, TakeName, TakeTalk } from "@/components/shell";
import { readOpenTalk } from "@/lib/conversation";
import { memberName, worksAnywhere } from "@/lib/session";
import "./globals.css";

// The files are in the repository (src/app/fonts/README.md), so that a build asks nothing from outside. The letters of
// other languages ("ř", "ł") are in a file of their own, which a page asks for only when it has one.
const display = localFont({ src: "./fonts/BricolageGrotesque-latin.woff2", weight: "700 800", variable: "--font-bricolage" });
const text = localFont({ src: "./fonts/DMSans-latin.woff2", weight: "400 700", variable: "--font-dm-sans" });
const displayMore = localFont({
  src: "./fonts/BricolageGrotesque-latin-ext.woff2",
  weight: "700 800",
  variable: "--font-bricolage-more",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0100-0130, U+0132-0151, U+0154-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF" }],
});
const textMore = localFont({
  src: "./fonts/DMSans-latin-ext.woff2",
  weight: "400 700",
  variable: "--font-dm-sans-more",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0100-0130, U+0132-0151, U+0154-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF" }],
});

export const metadata: Metadata = {
  title: "My Brain",
  description: "O segundo cérebro da casa.",
  // On the Home Screen of an iPhone: a window of its own, with the clock over the colour of the page and never over its words.
  appleWebApp: { capable: true, title: "My Brain", statusBarStyle: "default" },
};

// `cover`: the bar paints the safe area under it. `resizes-content`: what is written stays above the keyboard. The colour is
// the page's own, so that the top of the phone goes on with it.
export const viewport: Viewport = { viewportFit: "cover", interactiveWidget: "resizes-content", themeColor: "#fbf7ef" };

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // Whether this computer keeps the conversation open beside the page.
  const docked = (await cookies()).get("conversa")?.value === "1";
  return (
    // What the opening writes on it, before the app is there (`Opening`).
    <html lang="pt-BR" suppressHydrationWarning className={[display, text, displayMore, textMore].map((f) => f.variable).join(" ")}>
      <body className="min-h-dvh antialiased">
        <Opening />
        <ShellProvider docked={docked}>
          <Nav
            member={
              <Suspense>
                <Member />
              </Suspense>
            }
          />
          <Moves>{children}</Moves>
          <Suspense>
            <Conversation />
          </Suspense>
          <Suspense>
            <PendingCount />
          </Suspense>
          <Awake />
        </ShellProvider>
        <FocusRing />
      </body>
    </html>
  );
}

/** Read again with every page that is: what a save or a "Desfazer" changed shows in the open conversation too. */
async function Conversation() {
  const read = await readOpenTalk().then(
    (reading) => ({ reading }),
    (error) => {
      unstable_rethrow(error);
      // The page stands without it, and the panel says that it could not be read: each failure is told apart from the one before it.
      console.error("the conversation could not be read", error);
      return { reading: null, failed: new Date().getTime() };
    },
  );
  return <TakeTalk {...read} />;
}

async function Member() {
  const [name, works] = [await memberName(), await worksAnywhere()];
  return (
    <>
      <TakeName name={name} works={works} />
      {name ? <p className="text-meta text-muted">{name}</p> : null}
    </>
  );
}
