// O Widget: a pilha de telas e o que cada passo chama (docs/arquitetura.md, "Recomendação", passos
// 3 a 5). Pilha de telas com Voltar adaptada de toneorg/widget@542cd9e:journey/src/app.tsx, sem a
// tela de foto e sem a pergunta de escala de tom de pele.
import type { EntradaDaRecomendacao, RespostaRecomendacao, TomRecomendado } from "@tone/contracts";
import type { RespostasDoQuiz } from "@tone/engine";
import { useEffect, useState } from "preact/hooks";
import { type Api, ErroApi } from "./api.ts";
import { falhaDa } from "./erros.ts";
import type { Parametros } from "./parametros.ts";
import type { DestinoDoWidget, Ponte } from "./ponte.ts";
import { Ancora } from "./telas/Ancora.tsx";
import { Abrindo, Apagado, Calculo, Falha } from "./telas/Estados.tsx";
import { Inicio } from "./telas/Inicio.tsx";
import { Quiz, TOTAL_DE_PERGUNTAS } from "./telas/Quiz.tsx";
import { Resultado } from "./telas/Resultado.tsx";
import { aplicarNoDocumento, aplicarTema } from "./tema.ts";
import { lerTextos, TEXTOS_PADRAO, type Textos } from "./textos.ts";
import { Contexto, type ContextoDoWidget } from "./ui.tsx";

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

/** Um pedido de Recomendação e o que fazer em volta dele. */
interface PedidoDoWidget {
  entrada: EntradaDaRecomendacao;
  consentimento: boolean;
  /** Ao dar certo, antes de mostrar o resultado. */
  aoSair?: () => void;
  /** Abrindo pelo Perfil: o que fazer se ele não existe mais. */
  semPerfil?: () => void;
}

/** O Tom principal de um resultado, para o loader atualizar o Selo inline. */
function tomPrincipal(r: RespostaRecomendacao["resultado"]): string | undefined {
  if (r.tipo === "tom") return r.tom.id;
  if (r.tipo === "tons") return r.tons[0].id;
  return undefined;
}

export function App(props: { parametros: Parametros; api: Api; ponte: Ponte; urlApi?: string }) {
  const { parametros, api, ponte } = props;
  const [pilha, setPilha] = useState<Tela[]>([{ nome: "abrindo" }]);
  const [textos, setTextos] = useState<Textos>(TEXTOS_PADRAO);
  const [consentimento, setConsentimento] = useState(false);
  const [respostas, setRespostas] = useState<RespostasDoQuiz>({});
  const [contexto, setContexto] = useState<ContextoDoWidget>({ produto: null, fotosDasAncoras: false });

  const tela = pilha[pilha.length - 1] as Tela; // a pilha nunca fica vazia
  const ir = (t: Tela) => setPilha((p) => [...p, t]);
  const trocar = (t: Tela) => setPilha((p) => [...p.slice(0, -1), t]);
  const voltar = () => setPilha((p) => (p.length > 1 ? p.slice(0, -1) : p));
  const recomecar = () => {
    setRespostas({});
    setPilha([{ nome: "inicio" }]);
  };
  /** Fecha; com destino, o loader leva a Cliente ao carrinho ou à página de outra Linha da Loja. */
  const fechar = (destino?: DestinoDoWidget) => ponte.avisar({ tipo: "fechar", ...(destino ? { ir: destino } : {}) });
  const soFechar = () => fechar();

  const avisarRecomendacao = (resposta: RespostaRecomendacao) => {
    const tom = tomPrincipal(resposta.resultado);
    ponte.avisar({ tipo: "recomendacao", recomendacao: resposta.id, linha: parametros.linha, ...(tom ? { tom } : {}) });
  };

  /** Pede a Recomendação com a tela de cálculo já no topo da pilha; troca o topo pelo resultado ou pela falha. */
  const calcular = async (pedido: PedidoDoWidget) => {
    try {
      const [resposta] = await Promise.all([
        api.recomendar(pedido.entrada, pedido.consentimento),
        esperar(CALCULO_MINIMO_MS),
      ]);
      avisarRecomendacao(resposta);
      pedido.aoSair?.();
      trocar({ nome: "resultado", resposta });
    } catch (erro) {
      if (pedido.semPerfil && erro instanceof ErroApi && erro.codigo === "perfil_nao_encontrado") {
        pedido.semPerfil();
        return;
      }
      const falha = falhaDa(erro);
      const acao =
        falha.acao === "escolher_outra"
          ? { aoTentar: voltar, rotuloTentar: "Escolher outra base" }
          : falha.acao === "repetir"
            ? {
                aoTentar: () => {
                  trocar({ nome: "calculo" });
                  calcular(pedido);
                },
              }
            : {};
      trocar({ nome: "falha", mensagem: falha.mensagem, ...acao });
    }
  };

  const recomendar = (entrada: EntradaDaRecomendacao) => {
    ir({ nome: "calculo" });
    calcular({ entrada, consentimento });
  };

  // Abre: `pronto` → `iniciar` (tema, tela inicial). O Selo inline abre direto no resultado (#18).
  useEffect(() => {
    ponte.iniciar().then((inicio) => {
      aplicarNoDocumento(aplicarTema(inicio?.tema), props.urlApi);
      setTextos(lerTextos(inicio?.tema.textos));
      setContexto({ produto: inicio?.produto ?? null, fotosDasAncoras: inicio?.tema.fotos_das_ancoras === true });
      if (inicio?.abrir_em !== "resultado") {
        setPilha([{ nome: "inicio" }]);
        return;
      }
      // Só existe Perfil com consentimento: renovar a Recomendação renova o Perfil. Sem Perfil, a
      // caixa de consentimento continua desmarcada no início (RF-201).
      setPilha([{ nome: "calculo" }]);
      calcular({
        entrada: { tipo: "perfil" },
        consentimento: true,
        aoSair: () => setConsentimento(true),
        semPerfil: () => setPilha([{ nome: "inicio" }]),
      });
    });
  }, []);

  // Esc fecha; Tab fica dentro da janela (WCAG 2.4.3, foco não escapa para trás do modal).
  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        soFechar();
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
    else recomendar({ tipo: "quiz", respostas: novas });
  };

  const carrinho = async (resposta: RespostaRecomendacao, tom: TomRecomendado) => {
    if (!tom.variante) return { ok: false as const, erro: "falha" as const };
    return ponte.carrinho({ variante: tom.variante.id, recomendacao: resposta.id });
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

  return <Contexto.Provider value={contexto}>{telaAtual()}</Contexto.Provider>;

  function telaAtual() {
    switch (tela.nome) {
      case "abrindo":
        return <Abrindo aoFechar={soFechar} />;
      case "inicio":
        return (
          <Inicio
            textos={textos}
            consentimento={consentimento}
            aoConsentir={setConsentimento}
            aoComecar={() => ir({ nome: "ancora" })}
            aoSemBase={() => ir({ nome: "quiz", indice: 0 })}
            aoFechar={soFechar}
          />
        );
      case "ancora":
        return (
          <Ancora
            api={api}
            aoEscolher={(tom) => recomendar({ tipo: "ancora", tom })}
            aoQuiz={() => ir({ nome: "quiz", indice: 0 })}
            aoVoltar={voltar}
            aoFechar={soFechar}
          />
        );
      case "quiz":
        return (
          <Quiz
            indice={tela.indice}
            respostas={respostas}
            aoResponder={(id, valor) => responder(id, valor, tela.indice)}
            aoVoltar={voltar}
            aoFechar={soFechar}
          />
        );
      case "calculo":
        return <Calculo aoFechar={soFechar} />;
      case "resultado":
        return (
          <Resultado
            resposta={tela.resposta}
            textoCarrinho={textos.botao_carrinho}
            aoCarrinho={(tom) => carrinho(tela.resposta, tom)}
            aoRefazer={recomecar}
            aoApagar={apagar}
            aoFechar={soFechar}
            aoIr={fechar}
          />
        );
      case "apagado":
        return <Apagado aoFechar={soFechar} aoRecomecar={recomecar} />;
      case "falha":
        return (
          <Falha
            mensagem={tela.mensagem}
            aoTentar={tela.aoTentar}
            rotuloTentar={tela.rotuloTentar}
            aoFechar={soFechar}
          />
        );
    }
  }
}
