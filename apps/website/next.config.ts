import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // @docflow/ui is shared TypeScript source, so Next has to compile it.
  transpilePackages: ["@docflow/ui"]
};

export default nextConfig;
