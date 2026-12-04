"use client";

import type { RespostaImportacaoDeCatalogo } from "@tone/contracts";
import { ChevronRight, Download, Info } from "lucide-react";
import { useActionState, useState } from "react";
import { Campo } from "@/componentes/campo.tsx";
import { ErroDoFormulario } from "@/componentes/retorno.tsx";
import { Alert, AlertDescription, AlertTitle } from "@/componentes/ui/alert.tsx";
import { Button } from "@/componentes/ui/button.tsx";
import { Checkbox } from "@/componentes/ui/checkbox.tsx";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/componentes/ui/collapsible.tsx";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/componentes/ui/dialog.tsx";
import { Input } from "@/componentes/ui/input.tsx";
import { Label } from "@/componentes/ui/label.tsx";
import { NativeSelect, NativeSelectOption } from "@/componentes/ui/native-select.tsx";
import { RadioGroup, RadioGroupItem } from "@/componentes/ui/radio-group.tsx";
import { type EstadoImportacao, importar } from "@/lib/acoes-admin.ts";
import { ESTADO_INICIAL } from "@/lib/estado-de-acao.ts";

/** Importação de catálogo (RF-902): pela URL pública ou pela Admin API do app Shopify instalado. */
export function FormImportacao({ loja, comShopify }: { loja: string; comShopify: boolean }) {
  const [estado, enviar, enviando] = useActionState<EstadoImportacao, FormData>(
    importar.bind(null, loja),
    ESTADO_INICIAL,
  );
  const [fonte, setFonte] = useState(comShopify ? "shopify_admin" : "url");

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button>
          <Download aria-hidden="true" />
          Importar catálogo
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <form action={enviar} className="flex flex-col gap-6">
          <DialogHeader>
            <DialogTitle>Importar catálogo</DialogTitle>
            <DialogDescription>
              Importar de novo só acrescenta: não desfaz mapeamento nem Curadoria de cor. Linha nova chega desligada.
            </DialogDescription>
          </DialogHeader>
          <RadioGroup name="fonte" value={fonte} onValueChange={setFonte} aria-label="De onde ler" className="gap-1">
            {comShopify && (
              <Label htmlFor="fonte-shopify" className="flex min-h-9 items-center gap-3 font-normal">
                <RadioGroupItem id="fonte-shopify" value="shopify_admin" />
                Admin API da Shopify (app instalado)
              </Label>
            )}
            <Label htmlFor="fonte-url" className="flex min-h-9 items-center gap-3 font-normal">
              <RadioGroupItem id="fonte-url" value="url" />
              URL da loja, de um produto ou do feed XML
            </Label>
          </RadioGroup>
          {fonte === "url" && (
            <div className="grid gap-5 sm:grid-cols-[1fr_11rem]">
              <Campo id="imp-url" rotulo="URL">
                <Input id="imp-url" name="url" type="url" required placeholder="https://www.suamarca.com.br" />
              </Campo>
              <Campo id="imp-plataforma" rotulo="Plataforma">
                <NativeSelect id="imp-plataforma" name="plataforma" defaultValue="">
                  <NativeSelectOption value="">Descobrir</NativeSelectOption>
                  <NativeSelectOption value="shopify">Shopify</NativeSelectOption>
                  <NativeSelectOption value="vtex">VTEX</NativeSelectOption>
                  <NativeSelectOption value="feed">Feed Google (XML)</NativeSelectOption>
                </NativeSelect>
              </Campo>
            </div>
          )}
          <Collapsible className="group/filtros">
            <CollapsibleTrigger className="flex min-h-9 items-center gap-2 text-sm font-medium">
              <ChevronRight
                aria-hidden="true"
                className="size-4 transition-transform group-data-[state=open]/filtros:rotate-90"
              />
              Filtros (quando a base não vem sozinha)
            </CollapsibleTrigger>
            <CollapsibleContent forceMount className="pt-4 data-[state=closed]:hidden">
              <div className="grid gap-5 sm:grid-cols-2">
                <Campo
                  id="imp-titulo"
                  rotulo="Título do produto contém"
                  ajuda="Expressão regular. Sem ela, entra o que parece base com mais de um Tom."
                >
                  <Input id="imp-titulo" name="titulo" maxLength={200} className="font-mono" />
                </Campo>
                <Label htmlFor="imp-tons" className="flex min-h-9 items-center gap-3 self-end font-normal">
                  <Checkbox id="imp-tons" name="tons_por_produto" />
                  Cada Tom é um produto (todos os do título formam uma Linha)
                </Label>
                <Campo id="imp-codigo" rotulo="Código do Tom no título" ajuda="Expressão; o primeiro grupo é o código.">
                  <Input id="imp-codigo" name="codigo" maxLength={200} className="font-mono" />
                </Campo>
                <Campo id="imp-nome" rotulo="Nome da Linha montada">
                  <Input id="imp-nome" name="nome" maxLength={120} />
                </Campo>
              </div>
            </CollapsibleContent>
          </Collapsible>
          {estado.tipo === "importado" && <Resultado resultado={estado.resultado} />}
          <ErroDoFormulario estado={estado} />
          <DialogFooter className="items-center gap-3">
            {enviando && (
              <p role="status" className="text-sm text-muted-foreground sm:me-auto">
                Lendo a loja com calma (um pedido por segundo); pode levar até um minuto.
              </p>
            )}
            <Button type="submit" disabled={enviando}>
              {enviando ? "Importando…" : "Importar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Resultado({ resultado: r }: { resultado: RespostaImportacaoDeCatalogo }) {
  const nada = r.linhas.total === 0;
  return (
    <Alert role="status" variant={nada ? "destructive" : "default"}>
      <Info aria-hidden="true" />
      <AlertTitle>
        {nada ? "Nenhuma base encontrada. Tente os filtros." : `${r.produtos_lidos} produtos lidos`}
      </AlertTitle>
      <AlertDescription>
        <p>
          Novos: {r.linhas.novos} Linhas, {r.tons.novos} Tons, {r.produtos.novos} produtos, {r.variantes.novos}{" "}
          Variantes.
        </p>
        {[...r.avisos, ...r.ignorados.map((t) => `Ignorado: ${t}`)].map((a) => (
          <p key={a} className="text-xs">
            {a}
          </p>
        ))}
      </AlertDescription>
    </Alert>
  );
}
