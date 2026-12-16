import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  experimental: {
    optimizePackageImports: ["lucide-react"],
  },
  transpilePackages: [
    "@privagate/api-client",
  ],
};

export default nextConfig;
