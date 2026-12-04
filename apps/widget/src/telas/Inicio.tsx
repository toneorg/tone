// Primeiro passo (RF-201): o convite, os dois caminhos com o mesmo peso (a base que ela já usa, ou as
// 5 perguntas) e o consentimento em uma linha, desmarcado. Sem aceitar, ela segue igual e recebe a
// Recomendação, só que nada do Perfil é guardado.
import type { Textos } from "../textos.ts";
import { IconeFrasco, IconePerguntas, IconeSeguir, Moldura, Titulo } from "../ui.tsx";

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
    <Moldura aoFechar={props.aoFechar}>
      <Titulo>{textos.titulo_inicio}</Titulo>
      <p class="lead">{textos.lead_inicio}</p>
      <ul class="caminhos">
        <li>
          <button class="caminho" type="button" onClick={props.aoComecar}>
            <span class="caminho-icone">
              <IconeFrasco />
            </span>
            <span class="caminho-texto">
              <strong>Já uso uma base e gosto dela</strong>
              <span>Diga qual é para comparar os tons</span>
            </span>
            <IconeSeguir />
          </button>
        </li>
        <li>
          <button class="caminho" type="button" onClick={props.aoSemBase}>
            <span class="caminho-icone">
              <IconePerguntas />
            </span>
            <span class="caminho-texto">
              <strong>Responder 5 perguntas</strong>
              <span>Para quem não usa base ou não lembra qual</span>
            </span>
            <IconeSeguir />
          </button>
        </li>
      </ul>
      <div class="consentimento">
        <label class="marcar">
          <input
            type="checkbox"
            checked={props.consentimento}
            onChange={(e) => props.aoConsentir((e.target as HTMLInputElement).checked)}
          />
          <span>{textos.consentimento}</span>
        </label>
        <a class="link" href={textos.politica_url} target="_blank" rel="noopener noreferrer">
          Política de privacidade<span class="so-leitor"> (abre em nova aba)</span>
        </a>
      </div>
    </Moldura>
  );
}
