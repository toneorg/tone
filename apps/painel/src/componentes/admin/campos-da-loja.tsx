"use client";
// Campos da Loja nos formulários do Admin tone (#31): criação (Lojas) e Configuração.
import type { ConfigDaLoja } from "@tone/contracts";
import { ChevronRight } from "lucide-react";
import { Campo, GrupoDeCampos } from "@/componentes/campo.tsx";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/componentes/ui/collapsible.tsx";
import { Input } from "@/componentes/ui/input.tsx";
import { NativeSelect, NativeSelectOption } from "@/componentes/ui/native-select.tsx";
import { Textarea } from "@/componentes/ui/textarea.tsx";
import { ROTULO_PLATAFORMA } from "@/lib/rotulos.ts";

/** Nome, domínios, plataforma, Grupo de controle, Faixa e seletores; `valores` preenche a Configuração. */
export function CamposDaLoja({ valores, prefixo }: { valores?: ConfigDaLoja; prefixo: string }) {
  const id = (campo: string) => `${prefixo}-${campo}`;
  return (
    <>
      <GrupoDeCampos titulo="Loja">
        <div className="grid gap-5 sm:grid-cols-2">
          <Campo id={id("nome")} rotulo="Nome">
            <Input id={id("nome")} name="nome" required maxLength={120} defaultValue={valores?.nome} />
          </Campo>
          <Campo id={id("plataforma")} rotulo="Plataforma">
            <NativeSelect id={id("plataforma")} name="plataforma" defaultValue={valores?.plataforma ?? "shopify"}>
              {Object.entries(ROTULO_PLATAFORMA).map(([valor, nome]) => (
                <NativeSelectOption key={valor} value={valor}>
                  {nome}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          </Campo>
        </div>
        <Campo
          id={id("dominios")}
          rotulo="Domínios da loja"
          ajuda="Um por linha, só o endereço (ex.: www.suamarca.com.br). Só eles carregam o Botão e o Widget. A instalação do app Shopify soma os dela."
        >
          <Textarea id={id("dominios")} name="dominios" rows={3} defaultValue={valores?.dominios.join("\n")} />
        </Campo>
      </GrupoDeCampos>

      <GrupoDeCampos titulo="Medição e Faixa">
        <div className="grid gap-5 sm:grid-cols-3">
          <Campo
            id={id("controle")}
            rotulo="Grupo de controle (%)"
            ajuda="De 0 a 50. Mudar com a Loja no ar mistura grupos no Uplift: decida antes do Piloto."
          >
            <Input
              id={id("controle")}
              name="controle_pct"
              type="number"
              inputMode="numeric"
              min={0}
              max={50}
              required
              defaultValue={valores?.controle_pct ?? 15}
            />
          </Campo>
          <Campo id={id("faixa")} rotulo="Faixa">
            <Input id={id("faixa")} name="faixa" required maxLength={40} defaultValue={valores?.faixa ?? "piloto"} />
          </Campo>
          <Campo id={id("teto")} rotulo="Teto por mês" ajuda="Vazio: sem teto.">
            <Input
              id={id("teto")}
              name="faixa_teto"
              type="number"
              inputMode="numeric"
              min={1}
              defaultValue={valores?.faixa_teto ?? ""}
            />
          </Campo>
        </div>
      </GrupoDeCampos>

      <Collapsible className="group/seletores border-t pt-6">
        <CollapsibleTrigger className="flex min-h-9 items-center gap-2 text-sm font-semibold">
          <ChevronRight
            aria-hidden="true"
            className="size-4 transition-transform group-data-[state=open]/seletores:rotate-90"
          />
          Seletores do script (opcional)
        </CollapsibleTrigger>
        {/* Sempre montado: fechado, os seletores salvos ainda vão no envio. */}
        <CollapsibleContent forceMount className="pt-4 data-[state=closed]:hidden">
          <div className="grid gap-5 sm:grid-cols-3">
            <Campo
              id={id("botao")}
              rotulo="Botão ao lado de"
              ajuda="Seletor CSS. Vazio: o espaço do tema ou o formulário de compra."
            >
              <Input
                id={id("botao")}
                name="seletor_botao"
                maxLength={200}
                defaultValue={valores?.seletores.botao}
                className="font-mono"
              />
            </Campo>
            <Campo id={id("posicao")} rotulo="Posição">
              <NativeSelect id={id("posicao")} name="seletor_posicao" defaultValue={valores?.seletores.posicao ?? ""}>
                <NativeSelectOption value="">Depois (padrão)</NativeSelectOption>
                <NativeSelectOption value="antes">Antes</NativeSelectOption>
                <NativeSelectOption value="depois">Depois</NativeSelectOption>
              </NativeSelect>
            </Campo>
            <Campo
              id={id("produto")}
              rotulo="Id do produto em"
              ajuda="Fora da Shopify: o elemento com o id do produto."
            >
              <Input
                id={id("produto")}
                name="seletor_produto"
                maxLength={200}
                defaultValue={valores?.seletores.produto}
                className="font-mono"
              />
            </Campo>
          </div>
        </CollapsibleContent>
      </Collapsible>
    </>
  );
}
