import type { NextConfig } from "next";

/** Casa is a separate Vite app on Netlify, served under this origin at /casa. */
const CASA_ORIGIN = "https://casa-amor-fluxo.netlify.app";

const nextConfig: NextConfig = {
  // A photo of a visit is sent already shrunk (src/app/nos/photos.tsx), well under Vercel's 4.5 MB for a request.
  experimental: { serverActions: { bodySizeLimit: "2mb" } },
  // Bundled, its error classes lose their names, and the log of a failed call would say "r".
  serverExternalPackages: ["openai"],
  async rewrites() {
    return [
      // Both forms: without the bare one, /casa would hit this app's auth proxy redirect target.
      { source: "/casa", destination: `${CASA_ORIGIN}/casa/` },
      { source: "/casa/:path*", destination: `${CASA_ORIGIN}/casa/:path*` },
    ];
  },
};

export default nextConfig;
