// Cor de referência tirada da imagem de swatch de um Tom, para a Curadoria de cor (RF-903, issue #32).
// Roda no servidor do painel (Vercel), com o mesmo extrator da importação (`@tone/catalog`, sharp):
// a API não decodifica imagem (fica leve na máquina do Fly). O painel só propõe a cor; quem grava é a
// API, com o PUT do Tom.
//
// Só o Admin tone chega aqui (a página e a ação conferem pela API), mas a URL é digitada: só https,
// sem IP nem nome local, sem seguir redirecionamento para fora disso, com prazo e tamanho máximo.
import { lookup } from "node:dns/promises";
import { isIPv4 } from "node:net";
import { AGENTE_PADRAO, type Caixa, decodificar, extrairCorDoSwatch, type Pixels, urlPequena } from "@tone/catalog";
import type { CorDaCuradoria } from "@tone/contracts";

/** A cor proposta e a área amostrada, em frações da imagem (0–1), para desenhar sobre a prévia. */
export type CorDoSwatch = Pick<CorDaCuradoria, "hex" | "lab" | "confianca"> & {
  /** A imagem é só o swatch (sem embalagem nem modelo junto), o que pesa na confiança. */
  soSwatch: boolean;
  area: Caixa;
};

/** A cor do swatch e a imagem que foi lida (a versão pequena), para a prévia mostrar a mesma. */
export type LeituraDoSwatch = CorDoSwatch & { imagem: string };

export type ErroDoSwatch = "url_invalida" | "nao_baixou" | "nao_e_imagem" | "sem_cor";

const PRAZO_MS = 8000;
const MAX_BYTES = 8 * 1024 * 1024;
const MAX_REDIRECIONAMENTOS = 3;

/** Nome que não é de um site público: IP (v4 ou v6), localhost, `.local`, `.internal`, sem ponto. */
function hostLocal(host: string): boolean {
  const h = host.toLowerCase().replace(/^\[|\]$/g, "");
  return (
    h.includes(":") ||
    /^\d+(\.\d+){3}$/.test(h) ||
    !h.includes(".") ||
    h === "localhost" ||
    /\.(localhost|local|internal|lan|home)$/.test(h)
  );
}

/** Endereços IP de um nome. */
export type Resolver = (host: string) => Promise<string[]>;
const resolverDns: Resolver = async (host) => (await lookup(host, { all: true })).map((a) => a.address);

/** Faixas IPv4 que não são internet pública: [primeiro octeto, segundo mínimo, segundo máximo]. */
const IPV4_INTERNOS: [number, number, number][] = [
  [0, 0, 255],
  [10, 0, 255],
  [100, 64, 127], // CGNAT
  [127, 0, 255],
  [169, 254, 254], // link-local (metadados de nuvem)
  [172, 16, 31],
  [192, 168, 168],
  [198, 18, 19],
];

/** IP que não é da internet pública (privado, loopback, link-local, CGNAT, multicast, ULA). */
export function ipInterno(ip: string): boolean {
  const v6 = ip.toLowerCase();
  const mapeado = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(v6);
  if (mapeado?.[1]) return ipInterno(mapeado[1]);
  if (isIPv4(ip)) {
    const [a = 0, b = 0, c = 0] = ip.split(".").map(Number);
    if (a >= 224 || (a === 192 && b === 0 && c === 0)) return true;
    return IPV4_INTERNOS.some(([o, min, max]) => a === o && b >= min && b <= max);
  }
  return v6 === "::" || v6 === "::1" || /^f[cd]/.test(v6) || /^fe[89ab]/.test(v6) || v6.startsWith("ff");
}

/** A URL, se for https de um site público; senão `null`. */
export function urlDeImagemAceita(texto: string): URL | null {
  let url: URL;
  try {
    url = new URL(texto);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password || (url.port && url.port !== "443")) return null;
  return hostLocal(url.hostname) ? null : url;
}

/** A cor dos pixels, com a área em frações da imagem lida; `null` quando nada nela parece base. */
export function corDosPixels(px: Pixels): CorDoSwatch | null {
  const amostra = extrairCorDoSwatch(px);
  if (!amostra) return null;
  const { caixa } = amostra;
  const fracao = (n: number, total: number) => Math.round((n / total) * 1000) / 1000;
  return {
    hex: amostra.hex,
    lab: amostra.lab,
    confianca: amostra.confianca,
    soSwatch: amostra.soSwatch,
    area: {
      x: fracao(caixa.x, px.largura),
      y: fracao(caixa.y, px.altura),
      largura: fracao(caixa.largura, px.largura),
      altura: fracao(caixa.altura, px.altura),
    },
  };
}

/** O corpo inteiro, ou `null` assim que passar de `maximo` bytes (sem guardar o resto na memória). */
async function lerAte(r: Response, maximo: number): Promise<Uint8Array | null> {
  if (!r.body) return new Uint8Array();
  const partes: Uint8Array[] = [];
  let total = 0;
  const leitor = r.body.getReader();
  for (let lido = await leitor.read(); !lido.done; lido = await leitor.read()) {
    total += lido.value.byteLength;
    if (total > maximo) {
      await leitor.cancel().catch(() => {});
      return null;
    }
    partes.push(lido.value);
  }
  const bytes = new Uint8Array(total);
  let i = 0;
  for (const parte of partes) {
    bytes.set(parte, i);
    i += parte.byteLength;
  }
  return bytes;
}

export type OpcoesDoSwatch = { buscar?: typeof fetch; resolver?: Resolver };

/** Se o nome resolve só para IPs públicos (cada salto confere de novo). */
async function hostPublico(host: string, resolver: Resolver): Promise<boolean> {
  try {
    const ips = await resolver(host);
    return ips.length > 0 && !ips.some(ipInterno);
  } catch {
    return false;
  }
}

/**
 * Os bytes da imagem, seguindo no máximo `MAX_REDIRECIONAMENTOS` para URLs também aceitas. Confere
 * o DNS antes de cada pedido (um nome público que aponta para rede interna não passa); fica de fora
 * só a troca de DNS entre a conferência e a conexão, aceitável numa ação que só o Admin tone usa.
 */
async function baixar(
  url: URL,
  { buscar = fetch, resolver = resolverDns }: OpcoesDoSwatch,
): Promise<{ bytes: Uint8Array; url: URL } | ErroDoSwatch> {
  let atual = url;
  for (let i = 0; i <= MAX_REDIRECIONAMENTOS; i++) {
    if (!(await hostPublico(atual.hostname, resolver))) return "url_invalida";
    let r: Response;
    try {
      r = await buscar(atual, {
        headers: { accept: "image/*", "user-agent": AGENTE_PADRAO },
        redirect: "manual",
        signal: AbortSignal.timeout(PRAZO_MS),
      });
    } catch {
      return "nao_baixou";
    }
    if (r.status >= 300 && r.status < 400) {
      const proxima = urlDeImagemAceita(URL.parse(r.headers.get("location") ?? "", atual)?.toString() ?? "");
      if (!proxima) return "url_invalida";
      atual = proxima;
      continue;
    }
    if (!r.ok) return "nao_baixou";
    if (!(r.headers.get("content-type") ?? "").startsWith("image/")) return "nao_e_imagem";
    if (Number(r.headers.get("content-length") ?? 0) > MAX_BYTES) return "nao_e_imagem";
    const bytes = await lerAte(r, MAX_BYTES);
    return bytes ? { bytes, url: atual } : "nao_e_imagem";
  }
  return "nao_baixou";
}

/** Baixa a imagem (a versão pequena dos CDNs que a importação conhece) e tira a cor. */
export async function corDoSwatch(texto: string, opcoes: OpcoesDoSwatch = {}): Promise<LeituraDoSwatch | ErroDoSwatch> {
  const url = urlDeImagemAceita(texto);
  const pequena = url && urlDeImagemAceita(urlPequena(url.toString()));
  if (!pequena) return "url_invalida";
  const baixada = await baixar(pequena, opcoes);
  if (typeof baixada === "string") return baixada;
  let px: Pixels;
  try {
    px = await decodificar(baixada.bytes);
  } catch {
    return "nao_e_imagem";
  }
  const cor = corDosPixels(px);
  return cor ? { ...cor, imagem: baixada.url.toString() } : "sem_cor";
}
