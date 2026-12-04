import type { Metadata, Viewport } from "next";
import { Crimson_Pro, Host_Grotesk } from "next/font/google";
import Script from "next/script";
import type { ReactNode } from "react";
import { Toaster } from "@/componentes/ui/sonner.tsx";
import { TooltipProvider } from "@/componentes/ui/tooltip.tsx";
import "./globals.css";

// Crimson Pro só desenha o h1 de cada página; o resto é Host Grotesk.
const crimson = Crimson_Pro({ subsets: ["latin"], weight: ["500"], variable: "--font-crimson-pro", display: "swap" });
const host = Host_Grotesk({ subsets: ["latin"], variable: "--font-host-grotesk", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Painel tone", template: "%s · Painel tone" },
  description: "Painel da Loja na tone: resultados, Tons recomendados, aparência e instalação.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#f3f3f2" };

// A entrada única da tela de entrar (`.hero[data-enter]` em globals.css): a classe vai no <html> antes da
// pintura, só em /entrar; sem script, nada fica escondido.
const ENTRADA =
  "if(location.pathname==='/entrar'){var h=document.documentElement;h.classList.add('m-enter');setTimeout(function(){h.classList.add('m-enter-done')},700)}";

export default function Raiz({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" className={`${crimson.variable} ${host.variable}`} suppressHydrationWarning>
      <body className="min-h-dvh">
        <Script id="entrada" strategy="beforeInteractive">
          {ENTRADA}
        </Script>
        <TooltipProvider delayDuration={200}>{children}</TooltipProvider>
        <Toaster position="bottom-right" closeButton />
      </body>
    </html>
  );
}
