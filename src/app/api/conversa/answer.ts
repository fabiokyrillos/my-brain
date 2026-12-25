/** What the routes of the conversations answer with, never kept by anyone on the way. */
export const answer = (body: object, status = 200) => Response.json(body, { status, headers: { "cache-control": "private, no-store" } });

/** The body of a request that changes something or carries what a person wrote, or null: a form of another site cannot send this type. */
export async function readBody<T>(request: Request): Promise<Partial<T> | null> {
  if (!request.headers.get("content-type")?.startsWith("application/json")) return null;
  return ((await request.json().catch(() => null)) as Partial<T> | null) ?? {};
}
export const notOurs = () => answer({ error: "Pedido inválido." }, 415);
