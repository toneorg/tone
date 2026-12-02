// Cor: sRGB ↔ CIELAB (D65), ΔE2000 e correção da Cor de referência vinda de swatch.
// Conversões adaptadas de toneorg/widget@542cd9e:core/color.ts (sem a escala Monk, sem ITA).
import type { CorDeReferencia, Lab } from "./tipos.ts";

export type Rgb = { r: number; g: number; b: number };

export function hexParaRgb(hex: string): Rgb {
  const limpo = hex.replace(/^#/, "");
  const cheio = limpo.length === 3 ? [...limpo].map((c) => c + c).join("") : limpo;
  if (!/^[0-9a-f]{6}$/i.test(cheio)) throw new Error(`cor inválida: ${hex}`);
  const v = Number.parseInt(cheio, 16);
  return { r: (v >> 16) & 255, g: (v >> 8) & 255, b: v & 255 };
}

export function rgbParaHex({ r, g, b }: Rgb): string {
  const canal = (x: number) =>
    Math.round(Math.min(255, Math.max(0, x)))
      .toString(16)
      .padStart(2, "0");
  return `#${canal(r)}${canal(g)}${canal(b)}`;
}

/** Canal sRGB (0 a 255) para linear (0 a 1). */
export const paraLinear = (c: number): number => {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};

/** Canal linear (0 a 1) para sRGB (0 a 255), sem arredondar nem cortar. */
export const deLinear = (c: number): number => 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

// Branco de referência D65, observador 2°.
const XN = 0.95047;
const YN = 1;
const ZN = 1.08883;
const EPSILON = 216 / 24389;
const KAPPA = 24389 / 27;

const f = (t: number) => (t > EPSILON ? Math.cbrt(t) : (KAPPA * t + 16) / 116);
const fInversa = (t: number) => (t ** 3 > EPSILON ? t ** 3 : (116 * t - 16) / KAPPA);

/** sRGB (0 a 255) para CIELAB. */
export const rgbParaLab = ({ r, g, b }: Rgb): Lab => linearParaLab(paraLinear(r), paraLinear(g), paraLinear(b));

/** Luminância relativa Y (0 a 1) de um RGB linear. */
export const linearParaLuminancia = (lr: number, lg: number, lb: number): number =>
  0.2126729 * lr + 0.7151522 * lg + 0.072175 * lb;

/** RGB linear (0 a 1) para CIELAB. Serve a quem ajusta a cor antes, como o balanço de branco. */
export function linearParaLab(lr: number, lg: number, lb: number): Lab {
  const x = 0.4124564 * lr + 0.3575761 * lg + 0.1804375 * lb;
  const y = linearParaLuminancia(lr, lg, lb);
  const z = 0.0193339 * lr + 0.119192 * lg + 0.9503041 * lb;
  const fx = f(x / XN);
  const fy = f(y / YN);
  const fz = f(z / ZN);
  return { l: 116 * fy - 16, a: 500 * (fx - fy), b: 200 * (fy - fz) };
}

/** CIELAB para sRGB (0 a 255), cortado no gamut. */
export function labParaRgb({ l, a, b }: Lab): Rgb {
  const fy = (l + 16) / 116;
  const fx = fy + a / 500;
  const fz = fy - b / 200;
  const x = XN * fInversa(fx);
  const y = YN * fInversa(fy);
  const z = ZN * fInversa(fz);
  const corta = (v: number) => Math.min(255, Math.max(0, deLinear(v)));
  return {
    r: corta(3.2404542 * x - 1.5371385 * y - 0.4985314 * z),
    g: corta(-0.969266 * x + 1.8760108 * y + 0.041556 * z),
    b: corta(0.0556434 * x - 0.2040259 * y + 1.0572252 * z),
  };
}

export const hexParaLab = (hex: string): Lab => rgbParaLab(hexParaRgb(hex));
export const labParaHex = (lab: Lab): string => rgbParaHex(labParaRgb(lab));

const GRAU = Math.PI / 180;

/** Ângulo de (a, b) em graus, de 0 a 360. */
function anguloEmGraus(b: number, a: number): number {
  const h = Math.atan2(b, a) / GRAU;
  return h < 0 ? h + 360 : h;
}

/** Ângulo de matiz no plano a*b*, de 0 a 360. Em base, maior é mais dourado; menor, mais rosado. */
export const matiz = (lab: Lab): number => anguloEmGraus(lab.b, lab.a);

/** Croma: distância ao eixo neutro no plano a*b*. */
export const croma = (lab: Lab): number => Math.hypot(lab.a, lab.b);

const POT7_25 = 25 ** 7;

/** ΔE2000 (CIEDE2000, Sharma, Wu e Dalal 2005), com kL = kC = kH = 1. */
export function deltaE2000(x: Lab, y: Lab): number {
  const c1 = Math.hypot(x.a, x.b);
  const c2 = Math.hypot(y.a, y.b);
  const cMedia7 = ((c1 + c2) / 2) ** 7;
  const g = 0.5 * (1 - Math.sqrt(cMedia7 / (cMedia7 + POT7_25)));
  const a1 = (1 + g) * x.a;
  const a2 = (1 + g) * y.a;
  const c1l = Math.hypot(a1, x.b);
  const c2l = Math.hypot(a2, y.b);
  const h1 = anguloEmGraus(x.b, a1);
  const h2 = anguloEmGraus(y.b, a2);

  const dL = y.l - x.l;
  const dC = c2l - c1l;
  let dh = 0;
  if (c1l * c2l !== 0) {
    dh = h2 - h1;
    if (dh > 180) dh -= 360;
    else if (dh < -180) dh += 360;
  }
  const dH = 2 * Math.sqrt(c1l * c2l) * Math.sin((dh / 2) * GRAU);

  const lMedia = (x.l + y.l) / 2;
  const cMedia = (c1l + c2l) / 2;
  let hMedia = h1 + h2;
  if (c1l * c2l !== 0) {
    if (Math.abs(h1 - h2) <= 180) hMedia /= 2;
    else hMedia = h1 + h2 < 360 ? (h1 + h2 + 360) / 2 : (h1 + h2 - 360) / 2;
  }

  const t =
    1 -
    0.17 * Math.cos((hMedia - 30) * GRAU) +
    0.24 * Math.cos(2 * hMedia * GRAU) +
    0.32 * Math.cos((3 * hMedia + 6) * GRAU) -
    0.2 * Math.cos((4 * hMedia - 63) * GRAU);
  const dTheta = 30 * Math.exp(-(((hMedia - 275) / 25) ** 2));
  const rc = 2 * Math.sqrt(cMedia ** 7 / (cMedia ** 7 + POT7_25));
  const sl = 1 + (0.015 * (lMedia - 50) ** 2) / Math.sqrt(20 + (lMedia - 50) ** 2);
  const sc = 1 + 0.045 * cMedia;
  const sh = 1 + 0.015 * cMedia * t;
  const rt = -Math.sin(2 * dTheta * GRAU) * rc;

  return Math.sqrt((dL / sl) ** 2 + (dC / sc) ** 2 + (dH / sh) ** 2 + rt * (dC / sc) * (dH / sh));
}

/**
 * O hex publicado num swatch fica uns 9 L* mais claro que a base aplicada na pele, que escurece
 * nas primeiras horas (ADR 0004, `docs/pesquisa/dados-de-cor.md`).
 */
export const ESCURECIMENTO_SWATCH_PADRAO = 9;

/**
 * A cor que a base deve ter na pele, a partir da Cor de referência. Toda cor tirada de imagem
 * publicada (swatch, hex do catálogo, coleta manual) é escurecida; só a cor medida já é a da base.
 * Assim, Tons de origens diferentes ficam comparáveis.
 */
export function corNaPele(cor: CorDeReferencia, escurecimentoSwatch = ESCURECIMENTO_SWATCH_PADRAO): Lab {
  if (cor.origem === "medicao") return cor.lab;
  return { ...cor.lab, l: Math.max(0, cor.lab.l - escurecimentoSwatch) };
}
