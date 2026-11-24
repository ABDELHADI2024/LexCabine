import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allow calling local FastAPI during development
  async rewrites() {
    return [];
  },
};

export default nextConfig;
