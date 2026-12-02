// Telas curtas: abrindo, cálculo (RF-205), dados apagados (RF-404) e falha.
// `Apagado` e `Falha` adaptadas de toneorg/widget@542cd9e:journey/src/screens/Privacy.tsx.
import { Carregando, ID_TITULO, Moldura, Titulo } from "../ui.tsx";

export function Abrindo(props: { aoFechar: () => void }) {
  return (
    <Moldura aoFechar={props.aoFechar}>
      <h1 class="so-leitor" id={ID_TITULO}>
        tone
      </h1>
      <Carregando texto="Abrindo…" />
    </Moldura>
  );
}

export function Calculo(props: { aoFechar: () => void }) {
  return (
    <Moldura aoFechar={props.aoFechar}>
      <Titulo>Procurando seu tom</Titulo>
      <Carregando texto="Comparando com os tons desta base…" />
    </Moldura>
  );
}

export function Apagado(props: { aoFechar: () => void; aoRecomecar: () => void }) {
  return (
    <Moldura
      aoFechar={props.aoFechar}
      acoes={
        <>
          <button class="botao" type="button" onClick={props.aoFechar}>
            Fechar
          </button>
          <button class="botao discreto" type="button" onClick={props.aoRecomecar}>
            Começar de novo
          </button>
        </>
      }
    >
      <Titulo>Seus dados foram apagados</Titulo>
      <p class="lead">Nada do que você respondeu nesta loja ficou guardado.</p>
    </Moldura>
  );
}

export function Falha(props: { mensagem: string; aoTentar?: () => void; rotuloTentar?: string; aoFechar: () => void }) {
  return (
    <Moldura
      aoFechar={props.aoFechar}
      acoes={
        <>
          {props.aoTentar ? (
            <button class="botao" type="button" onClick={props.aoTentar}>
              {props.rotuloTentar ?? "Tentar de novo"}
            </button>
          ) : null}
          <button class={props.aoTentar ? "botao discreto" : "botao"} type="button" onClick={props.aoFechar}>
            Fechar
          </button>
        </>
      }
    >
      <Titulo>Não deu para concluir agora</Titulo>
      <p class="lead">{props.mensagem}</p>
    </Moldura>
  );
}
