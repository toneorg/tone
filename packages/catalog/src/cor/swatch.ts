// Cor de um Tom tirada da imagem que a loja publica (docs/pesquisa/dados-de-cor.md, ADR 0004):
//  1. fundo: a moldura da imagem, quando é clara e quase neutra (branco ou cinza de estúdio);
//  2. balanço de branco: ganhos por canal, em RGB linear, que deixam o fundo neutro com a mesma luminância;
//  3. segmentação: pixels fora do fundo e dentro do que uma base pode ser; fica a maior área de uma cor;
//  4. mediana robusta: descarta os 10% mais escuros (sombra) e os 10% mais claros (brilho) da área;
//  5. confiança 0..1: tamanho da área, dispersão dentro dela, fundo achado e se a imagem é só o swatch.
// É uma estimativa da foto: luz e câmera estão nela (ΔE 3–6 esperado). Não mede nada.
// Origem da busca pela área dominante: toneorg/widget@542cd9e:server/catalog/image-color.ts.
import { croma, type Lab, labParaHex, linearParaLab, linearParaLuminancia, matiz, paraLinear } from "@tone/engine";

/** Pixels RGBA, linha a linha. */
export interface Pixels {
  dados: Uint8Array;
  largura: number;
  altura: number;
}

export interface Caixa {
  x: number;
  y: number;
  largura: number;
  altura: number;
}

export interface AmostraDoSwatch {
  lab: Lab;
  hex: string;
  confianca: number;
  /** Fração da imagem que a área amostrada ocupa. */
  fracao: number;
  /** Fração da imagem que não é fundo nem a área: embalagem, texto, modelo. */
  outros: number;
  /** Mediana do ΔE76 de cada pixel da área até a cor final. */
  dispersao: number;
  /** Retângulo que contém a área amostrada, para a prévia da Curadoria de cor (RF-903). */
  caixa: Caixa;
  /** Cor do fundo antes do balanço, ou nula quando a moldura não é um fundo claro e neutro. */
  fundo: string | null;
  /** A imagem é só o swatch sobre o fundo (pouco além dele e do fundo). */
  soSwatch: boolean;
}

/** O que uma base pode parecer numa foto, em Lab. Fora disso é embalagem ou fundo. */
const BASE = { minL: 5, maxL: 94, minCroma: 4, maxCroma: 60, minMatiz: 22, maxMatiz: 100 } as const;
/** Moldura lida como fundo: 5% de cada lado. */
const MOLDURA = 0.05;
/** Fundo: claro e quase sem cor, e pelo menos esta fração da moldura. */
const FUNDO = { minL: 55, maxCroma: 14, minFracao: 0.4 } as const;
/** Ganho máximo do balanço de branco: um fundo muito colorido não é fundo branco. */
const GANHO = { min: 0.75, max: 1.33 } as const;
/** Pixel a menos que isto (ΔE76) do fundo é fundo. */
const PERTO_DO_FUNDO = 8;
/** Lado da célula do histograma e raio da área de uma cor, em ΔE76. */
const CELULA = 5;
const AREA = 28;
/** Abaixo desta fração da imagem, a área é um detalhe (logo, reflexo), não o swatch. */
const FRACAO_MINIMA = 0.005;
/** Fração cortada de cada ponta de L* na mediana robusta. */
const CORTE_ROBUSTO = 0.1;
/** Busca do centro da área: no máximo estes passos, ou até andar menos que este ΔE76. */
const CONVERGENCIA = { passos: 8, deltaE: 0.5 } as const;
/** Fora do swatch, até esta fração da área ainda é borda e sombra dele. */
const BORDA_DO_SWATCH = 1 / 3;
/** Notas da confiança (ver `confianca`). */
const NOTAS = {
  areaCheia: 0.15,
  dispersaoBoa: 3,
  dispersaoZero: 13,
  semFundo: 0.7,
  naoSoSwatch: 0.6,
} as const;

const ehDeBase = (lab: Lab): boolean => {
  const c = croma(lab);
  const h = matiz(lab);
  return (
    lab.l >= BASE.minL &&
    lab.l <= BASE.maxL &&
    c >= BASE.minCroma &&
    c <= BASE.maxCroma &&
    h >= BASE.minMatiz &&
    h <= BASE.maxMatiz
  );
};

const mediana = (valores: number[]): number => {
  const ordem = [...valores].sort((x, y) => x - y);
  const meio = ordem.length >> 1;
  return ordem.length % 2 ? (ordem[meio] ?? 0) : ((ordem[meio - 1] ?? 0) + (ordem[meio] ?? 0)) / 2;
};

const media = (labs: Lab[]): Lab => ({
  l: labs.reduce((s, p) => s + p.l, 0) / labs.length,
  a: labs.reduce((s, p) => s + p.a, 0) / labs.length,
  b: labs.reduce((s, p) => s + p.b, 0) / labs.length,
});

const limitar = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v));

/** ΔE76, a distância euclidiana em Lab: basta para segmentar; a comparação fina (ΔE2000) é do motor. */
const deltaE76 = (x: Lab, y: Lab): number => Math.hypot(x.l - y.l, x.a - y.a, x.b - y.b);

type Linear = [number, number, number];

/** O pixel `i` em RGB linear, ou nulo quando é transparente. */
function linearDoPixel({ dados }: Pixels, i: number): Linear | null {
  const o = i * 4;
  if ((dados[o + 3] ?? 0) < 128) return null;
  return [paraLinear(dados[o] ?? 0), paraLinear(dados[o + 1] ?? 0), paraLinear(dados[o + 2] ?? 0)];
}

interface Ponto {
  i: number;
  lab: Lab;
}

/** O fundo: mediana, em RGB linear, dos pixels claros e neutros da moldura, se forem maioria nela. */
function fundoDaMoldura(px: Pixels): Linear | null {
  const { largura, altura } = px;
  const mx = Math.max(1, Math.round(largura * MOLDURA));
  const my = Math.max(1, Math.round(altura * MOLDURA));
  const canais: [number[], number[], number[]] = [[], [], []];
  const [rs, gs, bs] = canais;
  let total = 0;
  for (let y = 0; y < altura; y++) {
    for (let x = 0; x < largura; x++) {
      if (x >= mx && x < largura - mx && y >= my && y < altura - my) continue;
      const lin = linearDoPixel(px, y * largura + x);
      if (!lin) continue;
      total++;
      const lab = linearParaLab(...lin);
      if (lab.l < FUNDO.minL || croma(lab) > FUNDO.maxCroma) continue;
      rs.push(lin[0]);
      gs.push(lin[1]);
      bs.push(lin[2]);
    }
  }
  if (total === 0 || rs.length / total < FUNDO.minFracao) return null;
  return [mediana(rs), mediana(gs), mediana(bs)];
}

/** Ganhos por canal que deixam o fundo neutro (r = g = b) sem mudar sua luminância. */
function ganhosDoFundo(fundo: Linear): Linear {
  const y = linearParaLuminancia(...fundo);
  const ganho = (c: number) => limitar(y / c, GANHO.min, GANHO.max);
  return [ganho(fundo[0]), ganho(fundo[1]), ganho(fundo[2])];
}

const aplicarGanhos = ([r, g, b]: Linear, [gr, gg, gb]: Linear): Linear => [r * gr, g * gg, b * gb];

/** A maior área de uma cor entre os candidatos: da célula mais cheia, anda até o centro dos vizinhos. */
function areaDominante(candidatos: Ponto[]): Ponto[] {
  const celulas = new Map<string, Ponto[]>();
  for (const p of candidatos) {
    const chave = `${Math.floor(p.lab.l / CELULA)},${Math.floor(p.lab.a / CELULA)},${Math.floor(p.lab.b / CELULA)}`;
    const celula = celulas.get(chave);
    if (celula) celula.push(p);
    else celulas.set(chave, [p]);
  }
  let cheia: Ponto[] = [];
  for (const celula of celulas.values()) if (celula.length > cheia.length) cheia = celula;
  let centro = media(cheia.map((p) => p.lab));
  let area: Ponto[] = cheia;
  for (let passo = 0; passo < CONVERGENCIA.passos; passo++) {
    area = candidatos.filter((p) => deltaE76(p.lab, centro) <= AREA);
    const proximo = media(area.map((p) => p.lab));
    const andou = deltaE76(proximo, centro);
    centro = proximo;
    if (andou < CONVERGENCIA.deltaE) break;
  }
  return area;
}

function caixaDe(area: Ponto[], largura: number): Caixa {
  let [x0, y0, x1, y1] = [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, -1, -1];
  for (const { i } of area) {
    const x = i % largura;
    const y = Math.floor(i / largura);
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  return { x: x0, y: y0, largura: x1 - x0 + 1, altura: y1 - y0 + 1 };
}

/** Mediana por canal depois de tirar as pontas de L* (sombra e brilho). */
function medianaRobusta(area: Ponto[]): Lab {
  const porL = [...area].sort((p, q) => p.lab.l - q.lab.l);
  const corte = Math.floor(porL.length * CORTE_ROBUSTO);
  const meio = porL.slice(corte, porL.length - corte);
  const usados = meio.length > 0 ? meio : porL;
  return {
    l: mediana(usados.map((p) => p.lab.l)),
    a: mediana(usados.map((p) => p.lab.a)),
    b: mediana(usados.map((p) => p.lab.b)),
  };
}

/**
 * Confiança da cor tirada da imagem, 0..1, produto de quatro notas:
 *  - área: 1 a partir de 15% da imagem, proporcional abaixo;
 *  - dispersão: 1 até ΔE 3 de mediana, 0 a partir de ΔE 13;
 *  - fundo: 1 com fundo achado e balanceado, 0,7 sem;
 *  - swatch: 1 quando a imagem é só o swatch, 0,6 quando há embalagem ou modelo junto.
 */
export function confianca(a: Pick<AmostraDoSwatch, "fracao" | "dispersao" | "fundo" | "soSwatch">): number {
  const area = limitar(a.fracao / NOTAS.areaCheia);
  const dispersao = limitar(1 - (a.dispersao - NOTAS.dispersaoBoa) / (NOTAS.dispersaoZero - NOTAS.dispersaoBoa));
  const fundo = a.fundo ? 1 : NOTAS.semFundo;
  const swatch = a.soSwatch ? 1 : NOTAS.naoSoSwatch;
  return Math.round(area * dispersao * fundo * swatch * 100) / 100;
}

/** A cor de base que a imagem mostra, ou nula quando nada nela parece base. */
export function extrairCorDoSwatch(px: Pixels): AmostraDoSwatch | null {
  const { largura, altura } = px;
  const total = largura * altura;
  const fundoLinear = fundoDaMoldura(px);
  const ganhos: Linear = fundoLinear ? ganhosDoFundo(fundoLinear) : [1, 1, 1];
  const fundoLab = fundoLinear ? linearParaLab(...aplicarGanhos(fundoLinear, ganhos)) : null;

  const candidatos: Ponto[] = [];
  let naoFundo = 0;
  for (let i = 0; i < total; i++) {
    const lin = linearDoPixel(px, i);
    if (!lin) continue;
    const lab = linearParaLab(...aplicarGanhos(lin, ganhos));
    if (fundoLab && deltaE76(lab, fundoLab) <= PERTO_DO_FUNDO) continue;
    naoFundo++;
    if (ehDeBase(lab)) candidatos.push({ i, lab });
  }
  if (candidatos.length < total * FRACAO_MINIMA) return null;

  const area = areaDominante(candidatos);
  if (area.length < total * FRACAO_MINIMA) return null;
  const lab = medianaRobusta(area);
  const fracao = area.length / total;
  const outros = (naoFundo - area.length) / total;
  const amostra = {
    lab,
    hex: labParaHex(lab),
    fracao,
    outros,
    dispersao: mediana(area.map((p) => deltaE76(p.lab, lab))),
    caixa: caixaDe(area, largura),
    fundo: fundoLinear ? labParaHex(linearParaLab(...fundoLinear)) : null,
    // Só o swatch: o que não é fundo é quase todo a área.
    soSwatch: fundoLinear !== null && outros <= fracao * BORDA_DO_SWATCH,
  };
  return { ...amostra, confianca: confianca(amostra) };
}

/** Lado máximo com que as imagens são lidas: basta para a área e deixa a leitura rápida. */
export const LADO_DE_LEITURA = 200;

/** Decodifica a imagem em pixels RGBA pequenos. `sharp` só carrega quando uma imagem é lida. */
export async function decodificar(bytes: Uint8Array): Promise<Pixels> {
  const { default: sharp } = await import("sharp");
  const { data, info } = await sharp(bytes)
    .rotate()
    .resize(LADO_DE_LEITURA, LADO_DE_LEITURA, { fit: "inside", withoutEnlargement: true })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return {
    dados: new Uint8Array(data.buffer, data.byteOffset, data.byteLength),
    largura: info.width,
    altura: info.height,
  };
}
