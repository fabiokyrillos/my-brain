import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseEnv } from "@/lib/supabase/env";

/** Refreshes the Supabase session and sends anyone without one to /login. */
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
  const onLogin = request.nextUrl.pathname === "/login";

  const destination = !signedIn && !onLogin ? "/login" : signedIn && onLogin ? "/" : null;
  if (destination) {
    const target = request.nextUrl.clone();
    target.pathname = destination;
    target.search = "";
    const redirect = NextResponse.redirect(target);
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    return redirect;
  }

  return response;
}

export const config = {
  // Everything except static assets, Casa (rewritten to Netlify, with its own sign-in flow)
  // and the WhatsApp door (n8n calls it with a shared secret, not a session).
  matcher: ["/((?!_next/static|_next/image|favicon\\.ico|casa$|casa/|api/whatsapp/).*)"],
};
