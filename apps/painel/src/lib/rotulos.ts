// Rótulos de valores da API para a tela.
import type { PlataformaDaLoja, StatusLoja } from "@tone/contracts";

export const ROTULO_STATUS: Record<StatusLoja, string> = {
  onboarding: "Em Onboarding",
  ativa: "Ativa",
  pausada: "Pausada",
  encerrada: "Encerrada",
};

/** A plataforma da Loja: na instalação (Aparência e instalação) e no select da Configuração. */
export const ROTULO_PLATAFORMA: Record<PlataformaDaLoja, string> = {
  shopify: "Shopify",
  vtex: "VTEX",
  woocommerce: "WooCommerce",
  outra: "Outra plataforma",
};
