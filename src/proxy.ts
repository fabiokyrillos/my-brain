import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { movedTo } from "@/lib/money-views";
import { BACK, STILL_IN, backTo } from "@/lib/sign-in";
import { authAnswers, whoIs } from "@/lib/supabase/auth-answers";
import { supabaseEnv } from "@/lib/supabase/env";

/** Beside the way to "Entrar", for a few seconds: this was just asked, with no answer, and that page does not wait for it a second time. */
const JUST_ASKED = "login-sem-resposta";

/** The address of the old Casa app, saved on phones: it leads to the house's page. */
const OLD_CASA = /^\/casa(\/|$)/;

/**
 * Refreshes the Supabase session, sends anyone without one to /login, and an address that has moved to where it leads now.
 * Who has a session that could not be renewed keeps it: "Entrar" says so, with the way back to the page they asked for.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const { url, key } = supabaseEnv();

  const answers = authAnswers();
  const supabase = createServerClient(url, key, {
    global: { fetch: answers.fetch },
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });

  const { pathname, search, searchParams } = request.nextUrl;
  const onLogin = pathname === "/login";
  const who = onLogin && request.cookies.has(JUST_ASKED) ? "silent" : await whoIs(supabase.auth, answers);

  if (who === "silent") {
    if (onLogin) {
      // Its page asks nobody again who it is, and the browser keeps its cookies.
      for (const { name } of request.cookies.getAll()) if (name.startsWith("sb-")) request.cookies.delete(name);
      return NextResponse.next({ request });
    }
    // What a page asks for by itself gets a failure, never another page in its place.
    const mode = request.headers.get("sec-fetch-mode");
    if (pathname.startsWith("/api/")) return NextResponse.json({ error: STILL_IN }, { status: 503 });
    if (request.method !== "GET" || (mode && mode !== "navigate")) return new NextResponse(STILL_IN, { status: 503 });
  }

  const back = searchParams.get(BACK);
  const destination =
    who === "silent" ? `/login?${new URLSearchParams({ [BACK]: pathname + search })}`
    : !who ? (onLogin && back === null ? null : "/login")
    : onLogin ? backTo(back)
    : OLD_CASA.test(pathname) ? "/lar"
    : movedTo(pathname, searchParams);
  if (destination) {
    const target = request.nextUrl.clone();
    const at = destination.indexOf("?");
    [target.pathname, target.search] = at < 0 ? [destination, ""] : [destination.slice(0, at), destination.slice(at)];
    const redirect = NextResponse.redirect(target);
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    if (who === "silent") redirect.cookies.set(JUST_ASKED, "1", { path: "/login", maxAge: 5, httpOnly: true, sameSite: "lax" });
    return redirect;
  }

  return response;
}

export const config = {
  // Everything except static assets (among them the file that retires the old Casa's service worker, see
  // public/casa/sw.js), what a phone reads to keep the app on its home screen (the manifest and the icons) and the
  // WhatsApp door (n8n calls it with a shared secret, not a session), the calendar of a secret link (a phone reads it with
  // no session, and a wrong address there is a 404, never the way to "/login"), and the outlines of countries and states.
  matcher: ["/((?!_next/static|_next/image|favicon\\.ico|manifest\\.webmanifest$|icon/\\d+$|apple-icon$|casa/sw\\.js$|formas/|api/whatsapp/|api/calendar(?:/|$)).*)"],
};
