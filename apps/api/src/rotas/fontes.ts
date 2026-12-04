// Fontes do Google pela API da tone (Aparência, `fonte_google`): o Botão e o Widget carregam daqui,
// e não de fonts.googleapis.com, para o navegador da Cliente não falar com o Google (o IP dela fica
// na tone, LGPD) e para a página da Loja não precisar liberar outro host.
//
//   GET /fontes/css?familia=Playfair%20Display   folha com os @font-face, URLs reescritas para cá
//   GET /fontes/arquivo/s/<familia>/v<n>/<arquivo>.woff2   o arquivo, repassado de fonts.gstatic.com
//
// Não é um proxy aberto: a família precisa estar no catálogo (`@tone/contracts/fontes-google`) e o
// arquivo precisa ter a forma dos woff2 do Google. Falha do Google vira 502 e o Botão fica com a
// fonte de reserva (`pilhaDeFonte`): nada aqui quebra a Loja.
import { buscarFonteGoogle, pesosParaCarregar } from "@tone/contracts/fontes-google";
import { Hono } from "hono";
import type { AmbienteApi } from "../tipos.ts";

const GOOGLE_CSS = "https://fonts.googleapis.com/css2";
const GOOGLE_ARQUIVOS = "https://fonts.gstatic.com/";
/** O Google escolhe o formato pelo User-Agent: com um navegador atual, vem woff2. */
const UA_WOFF2 =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";
const ARQUIVO = /^s\/[a-z0-9]+\/v\d+\/[A-Za-z0-9_-]+\.woff2$/;
const UM_DIA_S = 86_400;
const UM_ANO_S = 31_536_000;
const MAX_FOLHAS_EM_MEMORIA = 200;

export type DepsFontes = {
  urlApi: string;
  /** `fetch` para o Google (troca nos testes). */
  buscar?: typeof fetch;
  agora?: () => number;
};

export function rotasFontes(deps: DepsFontes) {
  const buscar = deps.buscar ?? fetch;
  const agora = deps.agora ?? Date.now;
  const base = `${deps.urlApi.replace(/\/+$/, "")}/fontes/arquivo/`;
  // Folhas já reescritas, por família, por um dia. Poucas famílias por Loja: o limite só evita crescer
  // sem fim.
  const folhas = new Map<string, { css: string; expira: number }>();

  async function folhaDa(familia: string): Promise<string | null> {
    const guardada = folhas.get(familia);
    if (guardada && guardada.expira > agora()) return guardada.css;
    const fonte = buscarFonteGoogle(familia);
    if (!fonte) return null;
    const pesos = pesosParaCarregar(fonte.pesos).join(";");
    const url = `${GOOGLE_CSS}?family=${encodeURIComponent(familia).replace(/%20/g, "+")}:wght@${pesos}&display=swap`;
    const r = await buscar(url, { headers: { "user-agent": UA_WOFF2 } });
    if (!r.ok) throw new Error(`fonts.googleapis.com respondeu ${r.status} para ${familia}`);
    const css = (await r.text()).replaceAll(GOOGLE_ARQUIVOS, base);
    if (folhas.size >= MAX_FOLHAS_EM_MEMORIA) folhas.delete(folhas.keys().next().value as string);
    folhas.set(familia, { css, expira: agora() + UM_DIA_S * 1000 });
    return css;
  }

  return new Hono<AmbienteApi>()
    .get("/fontes/css", async (c) => {
      c.header("Access-Control-Allow-Origin", "*");
      const familia = c.req.query("familia")?.trim() ?? "";
      let css: string | null;
      try {
        css = await folhaDa(familia);
      } catch {
        c.header("Cache-Control", "no-store");
        return c.text("/* fonte indisponível */", 502, { "Content-Type": "text/css; charset=utf-8" });
      }
      if (css === null) {
        c.header("Cache-Control", "public, max-age=300");
        return c.text("/* família fora do catálogo */", 404, { "Content-Type": "text/css; charset=utf-8" });
      }
      c.header("Cache-Control", `public, max-age=${UM_DIA_S}`);
      return c.text(css, 200, { "Content-Type": "text/css; charset=utf-8" });
    })
    .get("/fontes/arquivo/*", async (c) => {
      const caminho = c.req.path.slice("/fontes/arquivo/".length);
      if (!ARQUIVO.test(caminho)) return c.body(null, 404);
      const r = await buscar(`${GOOGLE_ARQUIVOS}${caminho}`).catch(() => null);
      if (!r?.ok || !r.body) return c.body(null, 502, { "Cache-Control": "no-store" });
      return c.body(r.body, 200, {
        "Content-Type": "font/woff2",
        "Cache-Control": `public, max-age=${UM_ANO_S}, immutable`,
        // @font-face de outra origem (a página da Loja) exige CORS.
        "Access-Control-Allow-Origin": "*",
      });
    });
}
