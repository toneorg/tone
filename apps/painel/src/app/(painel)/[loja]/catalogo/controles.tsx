"use client";

import type { LinhaDoCatalogo, ProdutoDoCatalogo } from "@tone/contracts";
import { ChevronRight } from "lucide-react";
import { useActionState, useState } from "react";
import { ErroDoFormulario, useRetorno } from "@/componentes/retorno.tsx";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/componentes/ui/alert-dialog.tsx";
import { Button } from "@/componentes/ui/button.tsx";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/componentes/ui/collapsible.tsx";
import { Label } from "@/componentes/ui/label.tsx";
import { NativeSelect, NativeSelectOption } from "@/componentes/ui/native-select.tsx";
import { ativarLinha, type EstadoAdmin, mapearProduto } from "@/lib/acoes-admin.ts";
import { ESTADO_INICIAL } from "@/lib/estado-de-acao.ts";

/**
 * Liga ou desliga a Linha: ligada, os produtos mapeados para ela mostram o Botão. Desligar tira o
 * Botão da loja, então pede confirmação.
 */
export function BotaoLinha({ loja, linha }: { loja: string; linha: LinhaDoCatalogo }) {
  const [estado, enviar, enviando] = useActionState<EstadoAdmin>(
    ativarLinha.bind(null, loja, linha.id, !linha.ativa),
    ESTADO_INICIAL,
  );
  useRetorno(estado, { erroEmToast: true });
  const nome = `${linha.marca} ${linha.nome}`;

  if (!linha.ativa) {
    return (
      <form action={enviar}>
        <Button type="submit" size="sm" disabled={enviando} aria-label={`Ligar a Linha ${nome}`}>
          {enviando ? "Ligando…" : "Ligar"}
        </Button>
      </form>
    );
  }
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="outline" size="sm" disabled={enviando} aria-label={`Desligar a Linha ${nome}`}>
          {enviando ? "Desligando…" : "Desligar"}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Desligar {nome}?</AlertDialogTitle>
          <AlertDialogDescription>
            O Botão some das páginas de produto desta Linha na loja (em até 5 minutos). O mapeamento e a Curadoria de
            cor ficam guardados.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <form action={enviar}>
            <AlertDialogAction type="submit" variant="destructive">
              Desligar Linha
            </AlertDialogAction>
          </form>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

const nomeDoTom = (t: LinhaDoCatalogo["tons"][number]) =>
  `${t.codigo}${t.nome ? ` · ${t.nome}` : ""}${t.com_cor ? "" : " (sem cor)"}`;

/** Mapeamento de um produto (RF-902): a Linha dele e o Tom de cada Variante, salvos juntos. */
export function FormProduto({
  loja,
  produto,
  linhas,
}: {
  loja: string;
  produto: ProdutoDoCatalogo;
  linhas: LinhaDoCatalogo[];
}) {
  const [estado, enviar, enviando] = useActionState<EstadoAdmin, FormData>(
    mapearProduto.bind(null, loja, produto.id),
    ESTADO_INICIAL,
  );
  useRetorno(estado);
  const [linhaId, setLinhaId] = useState(produto.linha ?? "");
  const linha = linhas.find((l) => l.id === linhaId);
  // Trocar a Linha zera a escolha das Variantes (os Tons de outra Linha não servem).
  const tomInicial = (tom: string | null) => (linhaId === (produto.linha ?? "") ? (tom ?? "") : "");
  const titulo = produto.titulo ?? produto.handle ?? produto.externo_id;
  const base = `prod-${produto.id}`;
  const comTom = produto.variantes.filter((v) => v.tom && linhaId === produto.linha).length;

  return (
    <form action={enviar} className="flex flex-col gap-3 py-4">
      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_18rem_auto] md:items-center">
        <div className="flex min-w-0 flex-col">
          <h3 className="truncate text-sm font-medium">{titulo}</h3>
          <span className="truncate font-mono text-xs text-muted-foreground">
            {produto.handle ?? produto.externo_id}
          </span>
        </div>
        <div>
          <Label htmlFor={`${base}-linha`} className="sr-only">
            Linha de {titulo}
          </Label>
          <NativeSelect id={`${base}-linha`} name="linha" value={linhaId} onChange={(e) => setLinhaId(e.target.value)}>
            <NativeSelectOption value="">Sem Linha (sem Botão)</NativeSelectOption>
            {linhas.map((l) => (
              <NativeSelectOption key={l.id} value={l.id}>
                {l.marca} {l.nome}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <Button type="submit" variant="outline" size="sm" disabled={enviando} className="justify-self-start">
          {enviando ? "Salvando…" : "Salvar"}
        </Button>
      </div>
      {linha && produto.variantes.length > 0 && (
        <Collapsible className="group/variantes">
          <CollapsibleTrigger className="flex min-h-8 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
            <ChevronRight
              aria-hidden="true"
              className="size-4 transition-transform group-data-[state=open]/variantes:rotate-90"
            />
            <span className="tabular-nums">
              {produto.variantes.length} Variantes · {comTom} com Tom
            </span>
          </CollapsibleTrigger>
          {/* Sempre montado: fechado, o Tom de cada Variante ainda vai no envio. */}
          <CollapsibleContent forceMount className="data-[state=closed]:hidden">
            <ul className="grid gap-x-6 gap-y-3 pt-3 ps-5 sm:grid-cols-2 lg:grid-cols-3">
              {produto.variantes.map((v) => (
                <li key={`${v.id}-${linhaId}`} className="flex flex-col gap-1.5">
                  <Label htmlFor={`${base}-${v.id}`} className="text-xs font-normal text-muted-foreground">
                    {v.rotulo ?? v.sku ?? v.externo_id}
                    {v.sku && v.rotulo ? ` · ${v.sku}` : ""}
                    {v.em_estoque ? "" : " · sem estoque"}
                  </Label>
                  <NativeSelect id={`${base}-${v.id}`} name={`tom:${v.id}`} defaultValue={tomInicial(v.tom)} size="sm">
                    <NativeSelectOption value="">Sem Tom</NativeSelectOption>
                    {linha.tons.map((t) => (
                      <NativeSelectOption key={t.id} value={t.id}>
                        {nomeDoTom(t)}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                </li>
              ))}
            </ul>
          </CollapsibleContent>
        </Collapsible>
      )}
      <ErroDoFormulario estado={estado} />
    </form>
  );
}
