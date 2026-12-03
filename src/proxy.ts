import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isAuthSessionContinuation } from "@/features/auth/flow";
import { negotiateEntryLocale } from "@/features/entry/locale-negotiation";
import type { Locale } from "@/lib/preferences";

/**
 * What an authenticated response may be kept in, which is nothing (UX-26).
 *
 * `no-store` is not belt-and-braces here — it is the mechanism behind "browser
 * Back must not restore usable authenticated content". Without it Chrome is free
 * to serve the previous entry from its back/forward cache, so after signing out
 * a single Back press handed the whole shell back, fully rendered, with the
 * account surface still naming the account that had just left. The first live run
 * of `e2e/account-session.spec.ts` caught exactly that.
 *
 * A `no-store` main document is what makes a page ineligible for bfcache, so the
 * entry is re-fetched, reaches this function with no `sub` claim, and is
 * redirected. `must-revalidate` and `max-age=0` cover the ordinary HTTP cache for
 * user agents that treat `no-store` more loosely.
 *
 * Applied to the redirect too: a cached redirect is a redirect that can outlive
 * the condition that produced it.
 */
const NO_STORE = "no-store, max-age=0, must-revalidate";

/**
 * SH-EXPOSURE-006 — the fail-open on missing configuration, bounded.
 *
 * Absent Supabase configuration used to mean `return response`: the request
 * passed straight through, unauthenticated, into whatever `app/` route it asked
 * for. In development that is a convenience — you can start the server before
 * filling in `.env.local` and see the shell. In production it is the whole auth
 * boundary disappearing because an environment variable was missing, which is
 * the most ordinary deployment mistake there is.
 *
 * So the behaviour now splits, and the split is explicit rather than a
 * side-effect of some other flag. Production refuses `app/` routes; everything
 * else, in every mode, still passes through — the login page, the legal pages
 * and the static shell must remain reachable, or a misconfigured deployment
 * would have no way to display that it is misconfigured.
 *
 * `NODE_ENV` is the discriminator because Next sets it to `production` in a
 * production build and `development` under `next dev`, so this cannot be
 * switched on by a request, a header or a cookie.
 */
function isProductionRuntime(): boolean {
  return process.env.NODE_ENV === "production";
}

export async function proxy(request: NextRequest) {
  /*
   * An app path with no locale prefix, localized rather than lost.
   *
   * Where a notification tap goes is decided by the service worker, which is
   * cached on the device and updates when the device chooses to. Every push
   * delivered before `57ea2d0` carries `/app/...`, and `/app/...` matched no
   * route: `parts[1]` is `app`, so the request was neither `inApp` nor
   * `inAuth` and fell through to a 404. The product answered 404 to the
   * vocabulary it had itself emitted — confirmed on an iPhone, twice.
   *
   * The locale comes from `Accept-Language` rather than `profiles.locale`
   * because reading the profile here would be a database round trip on the
   * request edge, which is the cost `getClaims()` exists to avoid. Someone
   * whose stored locale differs from their browser's language arrives in the
   * browser's language: a divergence, not a defect, on a path whose whole job
   * is to not be a dead end.
   *
   * 307 and not 308: a permanent redirect would sit in the browser's cache and
   * pin a locale that was negotiated once.
   *
   * This runs before the provider client is built because localizing a path
   * needs no session, and the destination comes straight back through this
   * same function, where `inApp && !authenticated` still applies. The auth
   * boundary is unchanged.
   */
  const segments = request.nextUrl.pathname.split("/");
  if (segments[1] === "app") {
    const locale = negotiateEntryLocale(request.headers.get("accept-language"));
    const localized = new URL(
      `/${locale}${request.nextUrl.pathname}${request.nextUrl.search}`,
      request.url,
    );
    const redirected = NextResponse.redirect(localized);
    // The same posture as every other redirect here, with one reason more: the
    // answer varies by a request header, so a stored copy would hand the next
    // visitor a language chosen for somebody else.
    redirected.headers.set("Cache-Control", NO_STORE);
    return redirected;
  }

  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    const unconfiguredParts = request.nextUrl.pathname.split("/");
    if (isProductionRuntime() && unconfiguredParts[2] === "app") {
      // 503 and not a redirect to login: login cannot work either, and sending
      // someone to a form that cannot submit is a worse answer than saying the
      // deployment is not configured. Nothing here names a variable.
      const refused = new NextResponse("Service unavailable", {
        status: 503,
        headers: { "Cache-Control": NO_STORE, "Content-Type": "text/plain; charset=utf-8" },
      });
      return refused;
    }
    return response;
  }

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (values) => {
        values.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        values.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const authenticated = Boolean(data?.claims?.sub);
  const parts = request.nextUrl.pathname.split("/");
  const locale: Locale = parts[1] === "en" ? "en" : "pt-BR";
  const inApp = parts[2] === "app";
  const inAuth = parts[2] === "auth";

  if (inApp && !authenticated) {
    const login = new URL(`/${locale}/auth/login`, request.url);
    /*
     * `2O-ENTRY-007`. The surface that was asked for travels with the redirect,
     * so signing in returns there rather than dropping the visitor on the app's
     * home — which, for anyone who followed a link to a specific entry or task,
     * meant the link simply did not work.
     *
     * **Only the path and query**, never `request.url`. Carrying an absolute URL
     * would put an origin into a parameter that later becomes a redirect target,
     * and that is the exact shape `resolveConfiguredOrigin` exists to refuse.
     * What is written here is untrusted by the time it comes back regardless —
     * `signIn` re-validates it with `safeReturnPath` and ignores anything that is
     * not this locale's own `/app` path — so this is a convenience, not a trust
     * boundary, and it is deliberately not the place the checking happens.
     */
    login.searchParams.set("next", `${request.nextUrl.pathname}${request.nextUrl.search}`);
    const redirected = NextResponse.redirect(login);
    redirected.headers.set("Cache-Control", NO_STORE);
    return redirected;
  }

  if (
    inAuth
    && authenticated
    && !isAuthSessionContinuation(request.nextUrl.pathname, locale)
  ) {
    /*
     * Confirmed with the provider before bouncing the user back into the shell,
     * and **only on this branch**.
     *
     * `getClaims()` verifies the JWT locally, which is why the hot path is fast
     * (ADR-era decision, deliberately no network call per request). But
     * `requireUser` verifies over the network — so a token that was *revoked*
     * while still unexpired passes here and fails there. The two rules then
     * redirect at each other: the page sends the user to login, this rule sends
     * them back to the app, and the browser gives up with
     * `ERR_TOO_MANY_REDIRECTS`. The window is up to the access token's whole
     * lifetime, and for that window the product is unusable and cannot even be
     * signed out of. The first live run of `e2e/account-session.spec.ts` hit
     * exactly this.
     *
     * The check is affordable because it is scoped to the four auth routes and
     * only runs when a claim is actually present — never on an app request.
     *
     * When the provider disagrees, the cookies are **cleared** rather than just
     * ignored: `signOut()` writes through `setAll` onto a fresh `response`, so the
     * stale session stops passing local verification on the next request too, and
     * the login page below renders instead of redirecting.
     */
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      return NextResponse.redirect(new URL(`/${locale}/app`, request.url));
    }
    await supabase.auth.signOut();
    return response;
  }

  // Every authenticated response, not only the page ones: an RSC payload for a
  // protected route is the same content in a different envelope.
  if (inApp) response.headers.set("Cache-Control", NO_STORE);

  return response;
}

export const config = {
  /*
   * `casa/` and the bare `casa` are another application's paths (ADR-197),
   * rewritten to its own deployment by `next.config.ts`. This proxy has no
   * business there: it would send them to a locale that does not exist for
   * them, and that application does its own session check.
   */
  matcher: ["/((?!casa/|casa$|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
