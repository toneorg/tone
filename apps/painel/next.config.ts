import type { NextConfig } from "next";

const config: NextConfig = {
  // Pacotes do monorepo vêm em TypeScript. `@tone/catalog` tira a cor do swatch na Curadoria de cor
  // (#32), com o sharp, que o Next deixa fora do bundle do servidor.
  transpilePackages: ["@tone/catalog", "@tone/contracts", "@tone/engine"],
  poweredByHeader: false,
  typedRoutes: true,
};

export default config;
