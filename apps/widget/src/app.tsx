// O Widget: a pilha de telas e o que cada passo chama (docs/arquitetura.md, "Recomendação", passos
// 3 a 5). Pilha de telas com Voltar adaptada de toneorg/widget@542cd9e:journey/src/app.tsx, sem a
// tela de foto e sem a pergunta de escala de tom de pele.
import type { EntradaDaRecomendacao, RespostaRecomendacao, TomRecomendado } from "@tone/contracts";
import type { RespostasDoQuiz } from "@tone/engine";
import { useEffect, useState } from "preact/hooks";
import { type Api, ErroApi } from "./api.ts";
import { falhaDa } from "./erros.ts";
import type { Parametros } from "./parametros.ts";
import type { Ponte } from "./ponte.ts";
import { Ancora } from "./telas/Ancora.tsx";
import { Abrindo, Apagado, Calculo, Falha } from "./telas/Estados.tsx";
import { Inicio } from "./telas/Inicio.tsx";
import { Quiz, TOTAL_DE_PERGUNTAS } from "./telas/Quiz.tsx";
import { Resultado } from "./telas/Resultado.tsx";
import { aplicarTema, variaveisDoTema } from "./tema.ts";
import { lerTextos, TEXTOS_PADRAO, type Textos } from "./textos.ts";

type Tela =
  | { nome: "abrindo" }
  | { nome: "inicio" }
  | { nome: "ancora" }
  | { nome: "quiz"; indice: number }
  | { nome: "calculo" }
  | { nome: "resultado"; resposta: RespostaRecomendacao }
  | { nome: "apagado" }
  | { nome: "falha"; mensagem: string; aoTentar?: () => void; rotuloTentar?: string };

/** A tela de cálculo fica pelo menos isto, para não piscar; a API responde bem antes de 1 s (RF-205). */
const CALCULO_MINIMO_MS = 500;
const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** O Tom principal de um resultado, para o loader atualizar o Selo inline. */
function tomPrincipal(r: RespostaRecomendacao["resultado"]): string | undefined {
  if (r.tipo === "tom") return r.tom.id;
  if (r.tipo === "tons") return r.tons[0].id;
  return undefined;
}

export function App(props: { parametros: Parametros; api: Api; ponte: Ponte }) {
  const { parametros, api, ponte } = props;
  const [pilha, setPilha] = useState<Tela[]>([{ nome: "abrindo" }]);
  const [textos, setTextos] = useState<Textos>(TEXTOS_PADRAO);
  const [consentimento, setConsentimento] = useState(false);
  const [respostas, setRespostas] = useState<RespostasDoQuiz>({});

  const tela = pilha[pilha.length - 1] ?? { nome: "inicio" };
  const ir = (t: Tela) => setPilha((p) => [...p, t]);
  const trocar = (t: Tela) => setPilha((p) => [...p.slice(0, -1), t]);
  const voltar = () => setPilha((p) => (p.length > 1 ? p.slice(0, -1) : p));
  const recomecar = () => {
    setRespostas({});
    setPilha([{ nome: "inicio" }]);
  };
  const fechar = () => ponte.avisar({ tipo: "fechar" });

  const recomendar = async (
    entrada: EntradaDaRecomendacao,
    comConsentimento: boolean,
    seNaoHouverPerfil?: () => void,
  ) => {
    ir({ nome: "calculo" });
    try {
      const [resposta] = await Promise.all([api.recomendar(entrada, comConsentimento), esperar(CALCULO_MINIMO_MS)]);
      const tom = tomPrincipal(resposta.resultado);
      ponte.avisar({
        tipo: "recomendacao",
        recomendacao: resposta.id,
        linha: parametros.linha,
        ...(tom ? { tom } : {}),
      });
      trocar({ nome: "resultado", resposta });
    } catch (erro) {
      if (seNaoHouverPerfil && erro instanceof ErroApi && erro.codigo === "perfil_nao_encontrado") {
        seNaoHouverPerfil();
        return;
      }
      const falha = falhaDa(erro);
      const escolherOutra = erro instanceof ErroApi && erro.codigo === "ancora_nao_encontrada";
      trocar({
        nome: "falha",
        mensagem: falha.mensagem,
        ...(escolherOutra
          ? { aoTentar: voltar, rotuloTentar: "Escolher outra base" }
          : falha.repetir
            ? {
                aoTentar: () => {
                  voltar();
                  recomendar(entrada, comConsentimento, seNaoHouverPerfil);
                },
              }
            : {}),
      });
    }
  };

  // Abre: `pronto` → `iniciar` (tema, tela inicial). O Selo inline abre direto no resultado (#18).
  useEffect(() => {
    ponte.iniciar().then((inicio) => {
      const tema = aplicarTema(inicio?.tema);
      for (const [nome, valor] of Object.entries(variaveisDoTema(tema))) {
        document.documentElement.style.setProperty(nome, valor);
      }
      setTextos(lerTextos(inicio?.tema.textos));
      api.evento("widget_aberto");
      if (inicio?.abrir_em === "resultado") {
        // Só existe Perfil com consentimento; renovar a Recomendação renova o Perfil.
        setConsentimento(true);
        setPilha([]);
        recomendar({ tipo: "perfil" }, true, () => setPilha([{ nome: "inicio" }]));
      } else {
        setPilha([{ nome: "inicio" }]);
      }
    });
  }, []);

  // Esc fecha; Tab fica dentro da janela (WCAG 2.4.3, foco não escapa para trás do modal).
  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        fechar();
        return;
      }
      if (e.key !== "Tab") return;
      const focaveis = [
        ...document.querySelectorAll<HTMLElement>(
          ".janela button:not([disabled]), .janela a[href], .janela input:not([disabled])",
        ),
      ].filter((el) => !(el instanceof HTMLInputElement && el.type === "radio" && !el.checked && el.name));
      const primeiro = focaveis[0];
      const ultimo = focaveis[focaveis.length - 1];
      if (!primeiro || !ultimo) return;
      const ativo = document.activeElement;
      const dentro = ativo instanceof HTMLElement && focaveis.includes(ativo);
      if (e.shiftKey && (ativo === primeiro || !dentro)) {
        e.preventDefault();
        ultimo.focus();
      } else if (!e.shiftKey && (ativo === ultimo || !dentro)) {
        e.preventDefault();
        primeiro.focus();
      }
    };
    document.addEventListener("keydown", aoTeclar);
    return () => document.removeEventListener("keydown", aoTeclar);
  }, []);

  const responder = (id: keyof RespostasDoQuiz, valor: string, indice: number) => {
    const novas = { ...respostas, [id]: valor } as RespostasDoQuiz;
    setRespostas(novas);
    if (indice + 1 < TOTAL_DE_PERGUNTAS) ir({ nome: "quiz", indice: indice + 1 });
    else recomendar({ tipo: "quiz", respostas: novas }, consentimento);
  };

  const carrinho = async (resposta: RespostaRecomendacao, tom: TomRecomendado) => {
    if (!tom.variante) return { ok: false as const, erro: "falha" as const };
    const r = await ponte.carrinho({ variante: tom.variante.id, recomendacao: resposta.id });
    if (r.ok) api.evento("carrinho", { recomendacao: resposta.id });
    return r;
  };

  const apagar = async () => {
    try {
      await api.apagarPerfil();
    } catch {
      return false;
    }
    ponte.avisar({ tipo: "perfil_apagado" });
    setConsentimento(false);
    setRespostas({});
    setPilha([{ nome: "apagado" }]);
    return true;
  };

  switch (tela.nome) {
    case "abrindo":
      return <Abrindo aoFechar={fechar} />;
    case "inicio":
      return (
        <Inicio
          textos={textos}
          consentimento={consentimento}
          aoConsentir={setConsentimento}
          aoComecar={() => ir({ nome: "ancora" })}
          aoSemBase={() => ir({ nome: "quiz", indice: 0 })}
          aoFechar={fechar}
        />
      );
    case "ancora":
      return (
        <Ancora
          api={api}
          aoEscolher={(tom) => recomendar({ tipo: "ancora", tom }, consentimento)}
          aoQuiz={() => ir({ nome: "quiz", indice: 0 })}
          aoVoltar={voltar}
          aoFechar={fechar}
        />
      );
    case "quiz":
      return (
        <Quiz
          indice={tela.indice}
          respostas={respostas}
          aoResponder={(id, valor) => responder(id, valor, tela.indice)}
          aoVoltar={voltar}
          aoFechar={fechar}
        />
      );
    case "calculo":
      return <Calculo aoFechar={fechar} />;
    case "resultado":
      return (
        <Resultado
          resposta={tela.resposta}
          textoCarrinho={textos.botao_carrinho}
          aoCarrinho={(tom) => carrinho(tela.resposta, tom)}
          aoRefazer={recomecar}
          aoApagar={apagar}
          aoFechar={fechar}
        />
      );
    case "apagado":
      return <Apagado aoFechar={fechar} aoRecomecar={recomecar} />;
    case "falha":
      return (
        <Falha mensagem={tela.mensagem} aoTentar={tela.aoTentar} rotuloTentar={tela.rotuloTentar} aoFechar={fechar} />
      );
  }
}
