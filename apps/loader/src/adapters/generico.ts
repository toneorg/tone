// Adapter genérico por seletores (qualquer plataforma sem adapter próprio). O produto vem de um
// elemento da página (`seletores.produto`, padrão `[data-tone-produto]`). Carrinho por plataforma
// fica para os adapters de cada uma (RF-306: "outras plataformas por adaptador"): aqui o Widget
// recebe `falha` e mostra a mensagem dele.
import type { SeletoresDaLoja } from "@tone/contracts/loader";
import { consultar } from "../dom.ts";
import type { Adapter } from "./tipos.ts";

const SELETOR_PADRAO = "[data-tone-produto]";

export function generico(seletores: SeletoresDaLoja): Adapter {
  return {
    produto() {
      const el = consultar(seletores.produto ?? SELETOR_PADRAO);
      if (!el) return null;
      const id = (
        el.getAttribute("data-tone-produto") ??
        el.getAttribute("content") ??
        (el as HTMLInputElement).value ??
        el.textContent ??
        ""
      ).trim();
      return id ? { id } : null;
    },
    cliente: () => undefined,
    idDoCarrinho: () => "",
    ancoraPadrao: undefined,
    adicionar: async () => ({ ok: false, erro: "falha" }),
    marcarVisitante: async () => {},
  };
}
