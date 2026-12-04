import type { NextConfig } from "next";

const config: NextConfig = {
  // Pacotes do monorepo vêm em TypeScript. `@tone/catalog` tira a cor do swatch na Curadoria de cor
  // (#32), com o sharp, que o Next deixa fora do bundle do servidor.
  transpilePackages: ["@tone/catalog", "@tone/contracts", "@tone/engine"],
  poweredByHeader: false,
  // Sem o selo do Next no canto em desenvolvimento: ele cobre a conta no rodapé da barra lateral.
  devIndicators: false,
  typedRoutes: true,
  // Para o Sentry (`lib/observabilidade.ts`) saber onde e em qual versão está, no servidor e no navegador.
  env: {
    NEXT_PUBLIC_AMBIENTE: process.env.VERCEL_ENV ?? "development",
    NEXT_PUBLIC_VERSAO: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) ?? "dev",
  },
};

export default config;
