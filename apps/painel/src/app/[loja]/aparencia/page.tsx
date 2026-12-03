import { DIAS_SINAL_POR_LINHA, type RespostaInstalacao, type RespostaUso } from "@tone/contracts";
import type { Metadata } from "next";
import { apiDaSessao, lerOuSair } from "@/lib/api.ts";
import { ROTULO_STATUS } from "@/lib/rotulos.ts";
import { FormAparencia } from "./form-aparencia.tsx";
import { consumoDoMes, formatarInteiro, formatarMes, formatarMomento } from "./formatar.ts";

export const metadata: Metadata = { title: "Aparência e instalação" };

const PAINEL = "flex flex-col gap-4 rounded-panel bg-surface p-5 shadow-raised sm:p-6";

const PLATAFORMA: Record<RespostaInstalacao["plataforma"], string> = {
  shopify: "Shopify",
  vtex: "VTEX",
  woocommerce: "WooCommerce",
  outra: "Outra plataforma",
};

/** Aparência e instalação da Loja (RF-804): Aparência com prévia, status da instalação e consumo da Faixa. */
export default async function Aparencia({ params }: PageProps<"/[loja]/aparencia">) {
  const { loja } = await params;
  const api = await apiDaSessao();
  const [{ aparencia }, instalacao, uso] = await lerOuSair(
    Promise.all([api.aparencia(loja), api.instalacao(loja), api.uso(loja)]),
  );

  return (
    <>
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-4xl">Aparência e instalação</h1>
        <p className="text-small text-graphite">
          Como a tone aparece na sua loja, se ela está no ar e quanto da Faixa foi usado.
        </p>
      </div>
      <section aria-labelledby="aparencia" className="flex flex-col gap-3">
        <h2 id="aparencia" className="text-ui">
          Aparência
        </h2>
        <FormAparencia loja={loja} inicial={aparencia} />
      </section>
      <Instalacao i={instalacao} />
      <Consumo uso={uso} />
    </>
  );
}

function Instalacao({ i }: { i: RespostaInstalacao }) {
  const app = i.shopify;
  return (
    <section aria-labelledby="instalacao" className={PAINEL}>
      <h2 id="instalacao" className="text-ui">
        Instalação
      </h2>
      <dl className="grid gap-x-6 gap-y-3 text-small sm:grid-cols-[max-content_1fr]">
        <dt className="text-graphite">Loja</dt>
        <dd>
          {ROTULO_STATUS[i.status]} · {PLATAFORMA[i.plataforma]}
        </dd>
        {app && (
          <>
            <dt className="text-graphite">App Shopify</dt>
            <dd className="flex flex-col gap-1">
              <span>
                {app.desinstalado_em
                  ? `Desinstalado em ${formatarMomento(app.desinstalado_em, "")}`
                  : `Instalado em ${formatarMomento(app.instalado_em, "")}`}{" "}
                <span className="text-graphite">({app.shop})</span>
              </span>
              {app.reautorizar && !app.desinstalado_em && (
                <span className="text-alert">
                  A Shopify pediu uma nova autorização: abra o app tone no admin da Shopify para renovar. O Botão
                  continua no ar.
                </span>
              )}
            </dd>
          </>
        )}
        <dt className="text-graphite">Último carregamento</dt>
        <dd>{formatarMomento(i.ultimo_carregamento, "Ainda nenhum numa página de produto com Linha mapeada.")}</dd>
        <dt className="text-graphite">PDPs com Botão</dt>
        <dd>
          {formatarInteiro(i.produtos.com_botao)} {i.produtos.com_botao === 1 ? "produto" : "produtos"}
          {i.produtos.sem_linha > 0 && (
            <span className="text-graphite">
              {" "}
              · {formatarInteiro(i.produtos.sem_linha)} ainda sem Linha (sem Botão)
            </span>
          )}
        </dd>
      </dl>
      {!app && (
        <div className="flex flex-col gap-2 text-small">
          <p>Fora da Shopify, a tone cola este script no tema da loja, em todas as páginas:</p>
          <code className="overflow-x-auto rounded-input bg-sunken px-4 py-3 text-caption break-all">
            {`<script async src="${i.url_loader}"></script>`}
          </code>
        </div>
      )}
      {i.linhas.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[28rem] text-left text-small">
            <caption className="pb-2 text-left text-caption text-graphite">
              Linhas com produto mapeado e o último carregamento numa página delas, nos últimos {DIAS_SINAL_POR_LINHA}{" "}
              dias.
            </caption>
            <thead className="text-graphite">
              <tr>
                <th scope="col" className="py-2 font-normal">
                  Linha
                </th>
                <th scope="col" className="py-2 font-normal">
                  Produtos
                </th>
                <th scope="col" className="py-2 font-normal">
                  Último carregamento
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rule tabular-nums">
              {i.linhas.map((l) => (
                <tr key={l.id}>
                  <th scope="row" className="py-3 font-normal">
                    {l.nome}
                  </th>
                  <td className="py-3">{formatarInteiro(l.produtos)}</td>
                  <td className={`py-3 ${l.ultimo_sinal ? "" : "text-graphite"}`}>
                    {formatarMomento(l.ultimo_sinal, "Nenhum")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function Consumo({ uso }: { uso: RespostaUso }) {
  const { fracao, frase } = consumoDoMes(uso);
  const [, ...anteriores] = uso.meses;
  return (
    <section aria-labelledby="consumo" className={PAINEL}>
      <div className="flex flex-col gap-1">
        <h2 id="consumo" className="text-ui">
          Consumo da Faixa
        </h2>
        <p className="text-small text-graphite">
          Cada Recomendação entregue no Widget conta uma vez por Linha, por Visitante, por dia.
        </p>
      </div>
      <p className="font-display text-3xl tabular-nums">{formatarInteiro(uso.meses[0]?.recomendacoes_cobradas ?? 0)}</p>
      {fracao !== null && (
        // A frase logo abaixo diz o mesmo em texto; a barra é só visual.
        <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-sunken">
          <div
            className={`h-full rounded-full ${fracao > 1 ? "bg-alert" : "bg-accent"}`}
            style={{ width: `${Math.min(100, fracao * 100)}%` }}
          />
        </div>
      )}
      <p className={`text-small ${fracao !== null && fracao > 1 ? "text-alert" : ""}`}>{frase}</p>
      {anteriores.length > 0 && (
        <ul className="flex flex-col divide-y divide-rule text-small">
          {anteriores.map((m) => (
            <li key={m.mes} className="flex justify-between gap-4 py-2 tabular-nums">
              <span className="text-graphite first-letter:uppercase">{formatarMes(m.mes)}</span>
              <span>{formatarInteiro(m.recomendacoes_cobradas)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
