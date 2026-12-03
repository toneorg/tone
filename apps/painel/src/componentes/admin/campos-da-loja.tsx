// Campos da Loja nos formulários do Admin tone (#31): criação (página inicial) e Configuração.
import type { ConfigDaLoja } from "@tone/contracts";
import type { ReactNode } from "react";
import { CAMPO } from "@/componentes/estilos.ts";

const PLATAFORMAS: { valor: ConfigDaLoja["plataforma"]; nome: string }[] = [
  { valor: "shopify", nome: "Shopify" },
  { valor: "vtex", nome: "VTEX" },
  { valor: "woocommerce", nome: "WooCommerce" },
  { valor: "outra", nome: "Outra" },
];

export function Campo({
  id,
  rotulo,
  ajuda,
  children,
}: {
  id: string;
  rotulo: string;
  ajuda?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-ui">
        {rotulo}
      </label>
      {children}
      {ajuda && (
        <p id={`${id}-ajuda`} className="text-caption text-graphite">
          {ajuda}
        </p>
      )}
    </div>
  );
}

/** Nome, domínios, plataforma, Grupo de controle, Faixa e seletores; `valores` preenche a Configuração. */
export function CamposDaLoja({ valores, prefixo }: { valores?: ConfigDaLoja; prefixo: string }) {
  const id = (campo: string) => `${prefixo}-${campo}`;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Campo id={id("nome")} rotulo="Nome">
        <input id={id("nome")} name="nome" required maxLength={120} defaultValue={valores?.nome} className={CAMPO} />
      </Campo>
      <Campo id={id("plataforma")} rotulo="Plataforma">
        <select
          id={id("plataforma")}
          name="plataforma"
          defaultValue={valores?.plataforma ?? "shopify"}
          className={CAMPO}
        >
          {PLATAFORMAS.map((p) => (
            <option key={p.valor} value={p.valor}>
              {p.nome}
            </option>
          ))}
        </select>
      </Campo>
      <div className="sm:col-span-2">
        <Campo
          id={id("dominios")}
          rotulo="Domínios da loja"
          ajuda="Um por linha, só o endereço (ex.: www.suamarca.com.br). Só eles carregam o Botão e o Widget. A instalação do app Shopify soma os dela."
        >
          <textarea
            id={id("dominios")}
            name="dominios"
            rows={3}
            defaultValue={valores?.dominios.join("\n")}
            aria-describedby={`${id("dominios")}-ajuda`}
            className={`${CAMPO} py-2`}
          />
        </Campo>
      </div>
      <Campo
        id={id("controle")}
        rotulo="Grupo de controle (%)"
        ajuda="De 0 a 50. Mudar com a Loja no ar mistura grupos no Uplift: decida antes do Piloto."
      >
        <input
          id={id("controle")}
          name="controle_pct"
          type="number"
          inputMode="numeric"
          min={0}
          max={50}
          required
          defaultValue={valores?.controle_pct ?? 15}
          aria-describedby={`${id("controle")}-ajuda`}
          className={CAMPO}
        />
      </Campo>
      <div className="grid grid-cols-2 gap-4">
        <Campo id={id("faixa")} rotulo="Faixa">
          <input
            id={id("faixa")}
            name="faixa"
            required
            maxLength={40}
            defaultValue={valores?.faixa ?? "piloto"}
            className={CAMPO}
          />
        </Campo>
        <Campo id={id("teto")} rotulo="Teto por mês" ajuda="Vazio = sem teto.">
          <input
            id={id("teto")}
            name="faixa_teto"
            type="number"
            inputMode="numeric"
            min={1}
            defaultValue={valores?.faixa_teto ?? ""}
            aria-describedby={`${id("teto")}-ajuda`}
            className={CAMPO}
          />
        </Campo>
      </div>
      <details className="sm:col-span-2">
        <summary className="min-h-11 cursor-pointer content-center text-ui">Seletores do script (opcional)</summary>
        <div className="grid gap-4 pt-2 sm:grid-cols-3">
          <Campo
            id={id("botao")}
            rotulo="Botão ao lado de"
            ajuda="Seletor CSS. Vazio: o espaço do tema ou o formulário de compra."
          >
            <input
              id={id("botao")}
              name="seletor_botao"
              maxLength={200}
              defaultValue={valores?.seletores.botao}
              className={`${CAMPO} font-mono`}
            />
          </Campo>
          <Campo id={id("posicao")} rotulo="Posição">
            <select
              id={id("posicao")}
              name="seletor_posicao"
              defaultValue={valores?.seletores.posicao ?? ""}
              className={CAMPO}
            >
              <option value="">Depois (padrão)</option>
              <option value="antes">Antes</option>
              <option value="depois">Depois</option>
            </select>
          </Campo>
          <Campo id={id("produto")} rotulo="Id do produto em" ajuda="Fora da Shopify: elemento com o id do produto.">
            <input
              id={id("produto")}
              name="seletor_produto"
              maxLength={200}
              defaultValue={valores?.seletores.produto}
              className={`${CAMPO} font-mono`}
            />
          </Campo>
        </div>
      </details>
    </div>
  );
}

/** Retorno de uma ação, lido pelo leitor de tela. */
export function Retorno({ estado, inicio }: { estado: { tipo: string; mensagem?: string }; inicio?: string }) {
  const erro = estado.tipo === "erro";
  const texto = estado.tipo === "inicio" ? inicio : estado.mensagem;
  return (
    <p role={erro ? "alert" : "status"} className={`text-small ${erro ? "text-alert" : "text-graphite"}`}>
      {texto}
    </p>
  );
}
