import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // @docflow/ui is shared TypeScript source, so Next has to compile it.
  transpilePackages: ["@docflow/ui"],
  // /api/* goes to the DocFlow API.
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${process.env.API_URL ?? "http://localhost:4101"}/api/:path*` }];
  }
};

export default nextConfig;
