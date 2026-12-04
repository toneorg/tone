import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { juntarLinhas, manterManuais } from "../src/ancoras/coletar.ts";
import { lerCapas } from "../src/ancoras/fotos.ts";
import { lerSemente, PASTA_PADRAO } from "../src/ancoras/pasta.ts";
import { conferir, lerCsv, PARES, tonsDoPudding } from "../src/ancoras/pudding.ts";
import {
  type LinhaDaSemente,
  problemasDaLinha,
  problemasDaSemente,
  reordenar,
  type TomDaSemente,
} from "../src/ancoras/semente.ts";
import { ARQUIVO_SQL_PADRAO, gerarSql } from "../src/ancoras/sql.ts";
import { chavePorNumero, chavePorTexto } from "../src/codigo.ts";
import type { LinhaPublicada, TomPublicado } from "../src/tipos.ts";

// ── A semente versionada (data/ancoras) ─────────────────────────────────────

/** Piso de cobertura; a gama completa de cada marca ainda exige conferência de Curadoria. */
const MINIMO_DE_LINHAS = 28;

describe("semente da Biblioteca de âncoras", () => {
  const semente = lerSemente(PASTA_PADRAO);

  it("passa na conferência: todo Tom com origem e fonte, L* em ordem ou marcado, índice em dia", () => {
    expect(problemasDaSemente(semente)).toEqual([]);
  });

  it("tem pelo menos 28 Linhas coletadas, cada uma com mais de um Tom", () => {
    expect(semente.linhas.length).toBeGreaterThanOrEqual(MINIMO_DE_LINHAS);
    for (const linha of semente.linhas) expect(linha.tons.length, linha.slug).toBeGreaterThan(1);
  });

  it("nenhum Tom sem origem: cor e coleta com origem, loja, URL e data", () => {
    const semOrigem = semente.linhas.flatMap((l) =>
      l.tons.filter((t) => !t.cor?.origem || !t.fonte?.coleta || !t.fonte.url).map((t) => `${l.slug} ${t.codigo}`),
    );
    expect(semOrigem).toEqual([]);
  });

  it("o SQL de supabase/semente está em dia com os JSON (rode `pnpm ancoras:sql`)", () => {
    expect(readFileSync(ARQUIVO_SQL_PADRAO, "utf8")).toBe(gerarSql(semente.linhas, lerCapas(PASTA_PADRAO)));
  });
});

// ── Peças ───────────────────────────────────────────────────────────────────

const tom = (
  codigo: string,
  profundidade: number | null,
  l: number,
  extra: Partial<TomDaSemente> = {},
): TomDaSemente => ({
  codigo,
  nome: codigo,
  ean: null,
  posicao: 0,
  profundidade,
  subtom: null,
  cor: {
    // Um hex por código: cores iguais seriam suspeitas de cor repetida.
    hex: `#${[...codigo.padEnd(3, "0")]
      .map((c) => (c.charCodeAt(0) % 256).toString(16).padStart(2, "0"))
      .join("")
      .slice(0, 6)}`,
    lab: { l, a: 10, b: 20 },
    origem: "swatch",
    confianca: 0.9,
    swatchUrl: `https://loja.test/${codigo}.jpg`,
    soSwatch: true,
  },
  fonte: {
    loja: "Loja",
    url: `https://loja.test/p?sku=${codigo}`,
    coleta: "automatica",
    coletadoEm: "2026-12-02T10:00:00Z",
  },
  suspeitas: [],
  ...extra,
});

const linha = (tons: TomDaSemente[]): LinhaDaSemente =>
  reordenar({
    slug: "marca-linha",
    marca: "Marca",
    nome: "Linha",
    notas: [],
    fontes: [
      {
        loja: "Loja",
        url: "https://loja.test/p",
        plataforma: "vtex",
        coleta: "automatica",
        coletadoEm: "2026-12-02T10:00:00Z",
      },
    ],
    tons,
  });

describe("reordenar e problemasDaLinha", () => {
  it("ordena pela Profundidade, numera e marca o L* fora da ordem", () => {
    const l = linha([tom("30", 1, 40), tom("10", 0, 80), tom("20", 0.5, 90)]);
    expect(l.tons.map((t) => [t.codigo, t.posicao])).toEqual([
      ["10", 0],
      ["20", 1],
      ["30", 2],
    ]);
    expect(l.tons.find((t) => t.codigo === "20")?.suspeitas).toEqual(["l_fora_da_ordem"]);
    expect(problemasDaLinha(l)).toEqual([]);
  });

  it("acusa Tom sem origem, sem fonte e L* fora da ordem sem marca", () => {
    const l = linha([tom("10", 0, 80), tom("20", 1, 60)]);
    const semOrigem = { ...l.tons[0]!, cor: { ...l.tons[0]!.cor, origem: undefined as never } };
    const semFonte = {
      ...l.tons[1]!,
      fonte: undefined as never,
      cor: { ...l.tons[1]!.cor, lab: { l: 95, a: 0, b: 0 } },
    };
    const problemas = problemasDaLinha({ ...l, tons: [semOrigem, semFonte] });
    expect(problemas).toContain("Tom 10: cor sem origem válida (undefined)");
    expect(problemas).toContain("Tom 20: sem fonte");
    expect(problemas.some((p) => p.includes("fora da ordem sem estar marcado"))).toBe(true);
  });

  it("Tom sem Profundidade precisa da suspeita", () => {
    const l = linha([tom("10", 0, 80), tom("Nome", null, 60)]);
    expect(l.tons[1]?.suspeitas).toEqual(["sem_profundidade"]);
    const semSuspeita = { ...l, tons: [l.tons[0]!, { ...l.tons[1]!, suspeitas: [] }] };
    expect(problemasDaLinha(semSuspeita)).toContain("Tom Nome: sem Profundidade e sem a suspeita sem_profundidade");
  });

  it("marca Tons com a mesma cor ou a mesma imagem", () => {
    const a = tom("10", 0, 80);
    const b = tom("20", 1, 60, { cor: { ...a.cor, lab: { l: 60, a: 10, b: 20 } } });
    expect(linha([a, b]).tons.map((t) => t.suspeitas)).toEqual([["cor_repetida"], ["cor_repetida"]]);
  });
});

describe("juntarLinhas e manterManuais", () => {
  const tomBruto = (codigo: string, ean: string | null, img: string): TomPublicado => ({
    codigo,
    nome: codigo,
    rotulo: codigo,
    ean,
    imagens: [{ url: img, rotulo: "" }],
    hexPublicado: null,
    variantes: [],
  });
  const linhaBruta = (tons: TomPublicado[], id: string): LinhaPublicada => ({
    nome: "Base",
    marca: "Marca",
    plataforma: "vtex",
    url: "https://loja.test/p",
    produtoExternoIds: [id],
    tons,
  });

  it("junta o mesmo Tom de produtos diferentes e completa o EAN; a chave pode ignorar a letra", () => {
    const marca = linhaBruta([tomBruto("MM01N", null, "a.jpg")], "1");
    const varejo = linhaBruta([tomBruto("01", "7890000000017", "b.jpg"), tomBruto("02", null, "c.jpg")], "2");
    const juntas = juntarLinhas([marca, varejo], chavePorNumero);
    expect(juntas.tons.map((t) => [t.codigo, t.ean, t.imagens.length])).toEqual([
      ["MM01N", "7890000000017", 2],
      ["02", null, 1],
    ]);
    expect(juntas.produtoExternoIds).toEqual(["1", "2"]);
  });

  it("mantém os Tons coletados à mão que a coleta nova não trouxe, pela chave da Linha", () => {
    const manual = (codigo: string) =>
      tom(codigo, 0.5, 70, {
        fonte: {
          loja: "Marca",
          url: `https://marca.test/${codigo}`,
          coleta: "manual",
          coletadoEm: "2026-12-02T10:00:00Z",
        },
      });
    const anterior = linha([tom("10", 0, 80), manual("15"), manual("020")]);
    const nova = linha([tom("10", 0, 80), tom("20", 1, 60)]);
    expect(manterManuais(nova, anterior, chavePorNumero).tons.map((t) => t.codigo)).toEqual(["10", "15", "20"]);
    expect(manterManuais(nova, anterior, chavePorTexto).tons.map((t) => t.codigo)).toEqual(["10", "15", "020", "20"]);
  });
});

describe("gerarSql", () => {
  it("escapa aspas, tipa as colunas e faz upsert por Linha e código", () => {
    const l = { ...linha([tom("10", 0, 80), tom("20", 1, 60)]), marca: "L'Oréal" };
    const sql = gerarSql([l]);
    expect(sql).toContain("('L''Oréal')");
    expect(sql).toContain("on conflict ((lower(nome))) do nothing");
    expect(sql).toContain("on conflict (linha_id, codigo) do update set");
    expect(sql).toContain("v.profundidade::numeric");
    expect(sql).not.toMatch(/\bbegin\b|\bcommit\b/i);
  });
});

describe("conferência com o The Pudding", () => {
  it("não pareia Lancôme com o mesmo número mas letra de Subtom diferente", () => {
    const csv =
      "brand,product,name,specific,hex\n" +
      "Lancôme,Teint Idole Ultra Wear 24H Long Wear Foundation,Bisque W,320,#c89a78\n" +
      "Lancôme,Teint Idole Ultra Wear 24H Long Wear Foundation,Buff C,220,#dab598\n";
    const par = PARES.find((p) => p.slug === "lancome-teint-idole-ultra-wear")!;
    const l = { ...linha([tom("220C", 0, 80), tom("320C", 1, 70)]), slug: par.slug };
    const c = conferir(l, par, tonsDoPudding(csv));
    expect(c.pareados.map((t) => t.codigo)).toEqual(["220C"]);
    expect(c.semPar).toEqual(["320C"]);
  });

  it("lê CSV com aspas e vírgula dentro", () => {
    expect(lerCsv('a,b\n"x, y","z ""w"""\n')).toEqual([{ a: "x, y", b: 'z "w"' }]);
  });

  it("pareia pelo código e calcula ΔE2000 e ΔL*", () => {
    const csv =
      "brand,product,url,description,imgSrc,imgAlt,name,specific,colorspace,hex,hue,sat,lightness\n" +
      "MAC,Studio Fix Fluid SPF 15 Foundation,u,d,i,a,NA,NC15,RGB,#E0C7A9,0,0,0\n";
    const par = PARES.find((p) => p.slug === "mac-studio-fix-fluid")!;
    const l = { ...linha([tom("NC15", 0, 80), tom("NC20", 1, 70)]), slug: par.slug };
    const c = conferir(l, par, tonsDoPudding(csv));
    expect(c.pareados).toHaveLength(1);
    expect(c.pareados[0]?.codigo).toBe("NC15");
    expect(c.semPar).toEqual(["NC20"]);
    expect(c.pareados[0]?.deltaE).toBeGreaterThan(0);
  });
});
