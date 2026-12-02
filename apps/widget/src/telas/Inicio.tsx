// Primeiro passo (RF-201): o convite e o consentimento em uma linha, desmarcado. Sem aceitar, ela
// segue igual e recebe a Recomendação, só que nada do Perfil é guardado.
import type { Textos } from "../textos.ts";
import { Moldura, Titulo } from "../ui.tsx";

export function Inicio(props: {
  textos: Textos;
  consentimento: boolean;
  aoConsentir: (sim: boolean) => void;
  aoComecar: () => void;
  aoSemBase: () => void;
  aoFechar: () => void;
}) {
  const { textos } = props;
  return (
    <Moldura
      aoFechar={props.aoFechar}
      acoes={
        <>
          <button class="botao" type="button" onClick={props.aoComecar}>
            {textos.botao_comecar}
          </button>
          <button class="botao discreto" type="button" onClick={props.aoSemBase}>
            Não uso base
          </button>
        </>
      }
    >
      <Titulo>{textos.titulo_inicio}</Titulo>
      <p class="lead">{textos.lead_inicio}</p>
      <div class="consentimento">
        <label class="marcar">
          <input
            type="checkbox"
            checked={props.consentimento}
            onChange={(e) => props.aoConsentir((e.target as HTMLInputElement).checked)}
          />
          <span>{textos.consentimento}</span>
        </label>{" "}
        <a class="link" href={textos.politica_url} target="_blank" rel="noopener noreferrer">
          Política de privacidade<span class="so-leitor"> (abre em nova aba)</span>
        </a>
      </div>
    </Moldura>
  );
}
