import type { Metadata } from "next";
import { Crimson_Pro, Host_Grotesk } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

const crimson = Crimson_Pro({ subsets: ["latin"], variable: "--font-crimson-pro", display: "swap" });
const host = Host_Grotesk({ subsets: ["latin"], variable: "--font-host-grotesk", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Painel tone", template: "%s · Painel tone" },
  robots: { index: false, follow: false },
};

export default function Raiz({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" className={`${crimson.variable} ${host.variable}`}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
