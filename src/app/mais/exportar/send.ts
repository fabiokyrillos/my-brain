import "server-only";
import { redirect } from "next/navigation";

type Coded = { code?: unknown; cause?: { code?: unknown } };
const codeOf = (error: unknown) => (error as Coded).code ?? (error as Coded).cause?.code;

/** Only what looks like a code: a message may say what was read. */
export const logFailure = (error: unknown) => {
  const code = String((typeof error === "object" && error ? codeOf(error) : error) ?? "");
  console.error("export failed", /^\w{1,40}$/.test(code) ? code : "unknown");
};

/**
 * Sends a ZIP to the browser that asked for it while it is made. Until its first two pieces are there nothing is sent, and a
 * failure leads back to the page, at `failed`; after that it ends the download as failed, never as a smaller file that looks whole.
 */
export async function sendZip(request: Request, file: AsyncGenerator<Uint8Array>, { name, failed }: { name: string; failed: string }) {
  const next = async () => {
    try {
      return await file.next();
    } catch (error) {
      if (!request.signal.aborted) logFailure(error);
      return null;
    }
  };
  const begun = [await next(), await next()];
  if (begun.includes(null)) redirect(failed);

  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      const piece = begun.shift() ?? (await next());
      // Without the error itself, which may quote what was being read. The browser sees a download that failed.
      if (!piece) controller.error(new Error("export failed"));
      else if (piece.done) controller.close();
      else controller.enqueue(piece.value);
    },
    async cancel() {
      await file.return(undefined).catch(() => {});
    },
  });
  return new Response(body, {
    headers: {
      "content-type": "application/zip",
      "content-disposition": `attachment; filename="${name}"`,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });
}
