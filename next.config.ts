import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // A photo is sent already shrunk (src/app/nos/shrink.ts), well under Vercel's 4.5 MB for a request.
  experimental: { serverActions: { bodySizeLimit: "2mb" } },
  // Bundled, its error classes lose their names, and the log of a failed call would say "r".
  serverExternalPackages: ["openai"],
};

export default nextConfig;
