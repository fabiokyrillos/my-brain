import { readFileSync } from "node:fs";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Written into the code when the app is built: which version it is, and what the page "Novidades" shows (src/lib/releases.ts).
  env: {
    APP_VERSION: JSON.parse(readFileSync("package.json", "utf8")).version,
    APP_CHANGELOG: readFileSync("CHANGELOG.md", "utf8"),
  },
  // A photo is sent already shrunk (src/lib/shrink.ts), well under Vercel's 4.5 MB for a request.
  experimental: { serverActions: { bodySizeLimit: "2mb" } },
  // Bundled, its error classes lose their names, and the log of a failed call would say "r".
  serverExternalPackages: ["openai"],
};

export default nextConfig;
