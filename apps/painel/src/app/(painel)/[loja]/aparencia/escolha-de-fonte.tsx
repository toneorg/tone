"use client";

// Escolha da fonte do Google Fonts (Aparência, `fonte_google`): um campo com a lista nativa do
// navegador (datalist), que filtra enquanto a pessoa digita e funciona com teclado e leitor de tela.
// O catálogo inteiro (`@tone/contracts/fontes-google`) vem junto: ~14 KB gzip, só nesta tela.
import { FONTES_GOOGLE } from "@tone/contracts/fontes-google";
import { Campo } from "@/componentes/campo.tsx";
import { Input } from "@/componentes/ui/input.tsx";

const CATEGORIA: Record<string, string> = {
  "sans-serif": "Sem serifa",
  serif: "Com serifa",
  display: "Decorativa",
  handwriting: "Manuscrita",
  monospace: "Monoespaçada",
};

export function EscolhaDeFonte({ valor, aoMudar }: { valor: string; aoMudar: (v: string) => void }) {
  // A lista fica fora do Campo: o Campo passa a ajuda ao controle por um Slot, que aceita um filho só.
  return (
    <>
      <Campo
        id="fonte_google"
        rotulo="Fonte do Google Fonts"
        ajuda={`Digite para buscar entre as ${FONTES_GOOGLE.length.toLocaleString("pt-BR")} fontes do Google Fonts. O Botão e o Widget carregam a fonte pela tone, sem a sua loja precisar instalar nada. Em branco, vale a fonte abaixo.`}
      >
        <Input
          id="fonte_google"
          name="fonte_google"
          list="fontes-google"
          value={valor}
          onChange={(e) => aoMudar(e.target.value)}
          maxLength={60}
          placeholder="Ex.: Playfair Display"
          autoComplete="off"
          spellCheck={false}
          className="max-w-md"
        />
      </Campo>
      <datalist id="fontes-google">
        {FONTES_GOOGLE.map(([familia, categoria]) => (
          <option key={familia} value={familia} label={CATEGORIA[categoria]} />
        ))}
      </datalist>
    </>
  );
}
