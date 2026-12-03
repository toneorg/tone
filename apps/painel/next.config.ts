import type { NextConfig } from "next";

const config: NextConfig = {
  // Contratos do monorepo vêm em TypeScript (packages/contracts).
  transpilePackages: ["@tone/contracts", "@tone/engine"],
  poweredByHeader: false,
  typedRoutes: true,
};

export default config;
