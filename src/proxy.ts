import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { movedTo } from "@/lib/money-views";
import { supabaseEnv } from "@/lib/supabase/env";

/** The address of the old Casa app, saved on phones: it leads to the house's page. */
const OLD_CASA = /^\/casa(\/|$)/;

/** Refreshes the Supabase session, sends anyone without one to /login, and an address that has moved to where it leads now. */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const { url, key } = supabaseEnv();

  const supabase = createServerClient(url, key, {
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

  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims?.sub);
  const { pathname, searchParams } = request.nextUrl;
  const onLogin = pathname === "/login";

  const destination = !signedIn ? (onLogin ? null : "/login") : onLogin ? "/" : OLD_CASA.test(pathname) ? "/lar" : movedTo(pathname, searchParams);
  if (destination) {
    const target = request.nextUrl.clone();
    [target.pathname, target.search = ""] = destination.split("?");
    const redirect = NextResponse.redirect(target);
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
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
