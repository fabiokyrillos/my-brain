import type { Metadata, Viewport } from "next";
import { BACK } from "@/lib/sign-in";
import { SignIn } from "./sign-in";

export const metadata: Metadata = { title: "Entrar · My Brain" };
/** The top of the phone goes on with the night of the picture. */
export const viewport: Viewport = { themeColor: "#221b36" };

/** Whoever comes with a page to go back to has a session that the proxy could not renew: it lets nobody else through with one. */
export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <SignIn away={BACK in (await searchParams)} demo={process.env.NEXT_PUBLIC_DEMO === "1"} />;
}
