import type { NextConfig } from "next";

/** Casa is a separate Vite app on Netlify, served under this origin at /casa. */
const CASA_ORIGIN = "https://casa-amor-fluxo.netlify.app";

const nextConfig: NextConfig = {
  async rewrites() {
    return [
      // Both forms: without the bare one, /casa would hit this app's auth proxy redirect target.
      { source: "/casa", destination: `${CASA_ORIGIN}/casa/` },
      { source: "/casa/:path*", destination: `${CASA_ORIGIN}/casa/:path*` },
    ];
  },
};

export default nextConfig;
