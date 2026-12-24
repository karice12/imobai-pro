import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  distDir: process.env.IMOB_LOCAL_BUILD_DIR || ".next",
  turbopack: { root: process.cwd() },
};

export default nextConfig;
