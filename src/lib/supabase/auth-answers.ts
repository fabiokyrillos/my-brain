/**
 * The one place that looks at what the sign-in service (`/auth/v1/`) answers, for `server.ts` and `src/proxy.ts`.
 *
 * What stands before the service can answer in its place, with a page of HTML and a status such as 403. The library takes
 * that for a refusal and, when the session was being renewed, throws the session away: a passing block signs the person
 * out. Here it becomes a 503, which the library knows as an outage, and keeps the session and its cookies.
 */

/** How long a page waits to know who is signed in. By itself the library tries an outage again for some 25 seconds. */
export const WAIT = 4_000;
/** One request to the service, never longer than this: it also covers the sign-in and "Sair". */
const ONE = 10_000;
const HEADERS = ["server", "cf-ray", "cf-mitigated", "retry-after"];

const short = (text: string) => text.replace(/\s+/g, " ").trim().slice(0, 80);
const isJson = (text: string) => {
  try {
    JSON.parse(text);
    return true;
  } catch {
    return false;
  }
};

/** What the log keeps of an answer that was none: never the search, who asked, a token, a cookie or the body. */
export function lineOf(path: string, answer: Response | null, body = "", why = "") {
  const told = HEADERS.map((name) => [name, answer?.headers.get(name)] as const).filter(([, value]) => value);
  const title = /<title[^>]*>([^<]*)/i.exec(body)?.[1];
  return ["sign-in did not answer", path, `status=${answer?.status ?? 0}`, ...told.map(([name, value]) => `${name}=${short(value!)}`), ...(title ? [`title="${short(title)}"`] : []), ...(why ? [`why=${short(why)}`] : [])].join(" ");
}

type Ask = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

/** For one client: the `fetch` it is given, and `within`, which ends what the library would go on trying. */
export function authAnswers(ask: Ask = (input, init) => fetch(input, init), log: (line: string) => void = console.error) {
  const over = new AbortController();
  let told = false;
  /** Once for each client: what is tried again fails in the same way. */
  const tell = (line: string) => {
    if (!told) log(line);
    told = true;
  };

  return {
    fetch: async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const url = new URL(input instanceof Request ? input.url : input);
      if (!url.pathname.startsWith("/auth/v1/")) return ask(input, init);
      // Once the page has stopped waiting nothing more is sent: a session renewed by then would have nowhere to be kept.
      over.signal.throwIfAborted();
      let answer: Response, body: string;
      try {
        answer = await ask(input, { ...init, signal: AbortSignal.any([over.signal, AbortSignal.timeout(ONE)]) });
        if (answer.ok) return answer;
        body = await answer.text();
      } catch (error) {
        const { name, cause } = error as Error & { cause?: { code?: string } };
        tell(lineOf(url.pathname, null, "", cause?.code ?? name));
        throw error;
      }
      // Too many renewals at once says nothing of the session either, though it is the service that says it.
      const renewing = url.searchParams.get("grant_type") === "refresh_token";
      if (isJson(body) && !(renewing && answer.status === 429)) return new Response(body, { status: answer.status, statusText: answer.statusText, headers: answer.headers });
      tell(lineOf(url.pathname, answer, body));
      return Response.json({ msg: "the sign-in did not answer" }, { status: 503 });
    },
    /** What `work` gives, or null when it took longer. */
    within: async <T>(work: Promise<T>, ms = WAIT): Promise<T | null> => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const late = new Promise<null>((done) => {
        timer = setTimeout(() => {
          over.abort();
          done(null);
        }, ms);
      });
      try {
        return await Promise.race([work, late]);
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
export type AuthAnswers = ReturnType<typeof authAnswers>;

type Claims = { sub: string; email?: unknown };
type Asked = { data: { claims: Claims } | null; error: { name: string } | null };

/** Who is signed in: what the session says, null with none, "silent" when the service did not say, which is no reason to be signed out. */
export async function whoIs(auth: { getClaims: () => Promise<Asked> }, answers: AuthAnswers): Promise<Claims | null | "silent"> {
  const asked = await answers.within(auth.getClaims());
  if (!asked || asked.error?.name === "AuthRetryableFetchError") return "silent";
  return asked.data?.claims.sub ? asked.data.claims : null;
}
