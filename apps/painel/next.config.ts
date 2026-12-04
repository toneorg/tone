import type { NextConfig } from "next";

const config: NextConfig = {
  // Pacotes do monorepo vêm em TypeScript. `@tone/catalog` tira a cor do swatch na Curadoria de cor
  // (#32), com o sharp, que o Next deixa fora do bundle do servidor.
  transpilePackages: ["@tone/catalog", "@tone/contracts", "@tone/engine"],
  poweredByHeader: false,
  // Sem o selo do Next no canto em desenvolvimento: ele cobre a conta no rodapé da barra lateral.
  devIndicators: false,
  typedRoutes: true,
};

export default config;
