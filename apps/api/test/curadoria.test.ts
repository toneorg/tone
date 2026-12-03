// Curadoria de cor e Biblioteca de âncoras do Admin tone (issue #32) contra o banco de testes: só o
// Admin tone entra, listas da Loja e da Biblioteca, a tela por Linha com os alertas, gravar um Tom
// (Lab do hex, Lab guardado com o mesmo hex, tirar a cor), ligar Linha da Biblioteca e o critério de
// aceite: editar um Tom muda a Recomendação seguinte, sem deploy.
import { randomUUID } from "node:crypto";
import {
  type CorpoTomDaCuradoria,
  RespostaErro,
  RespostaLinhaDaCuradoria,
  RespostaLinhasDaCuradoria,
  RespostaRecomendacao,
} from "@tone/contracts";
import { hexParaLab } from "@tone/engine";
import { Jwt } from "hono/utils/jwt";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { repositorioCatalogo } from "../src/admin/catalogo.ts";
import { repositorioCuradoria } from "../src/admin/curadoria.ts";
import { repositorioImportacao } from "../src/admin/gravar-importacao.ts";
import { repositorioLojasDoAdmin } from "../src/admin/lojas.ts";
import { criarApp } from "../src/app.ts";
import { conectar } from "../src/banco.ts";
import { repositorioDevolucoes } from "../src/devolucoes/repositorio.ts";
import { repositorioAcesso } from "../src/lojas/acesso.ts";
import { repositorioAparencia } from "../src/lojas/aparencia.ts";
import { repositorioEquipe } from "../src/lojas/equipe.ts";
import { repositorioInstalacao } from "../src/lojas/instalacao.ts";
import { repositorioLojas } from "../src/lojas/repositorio.ts";
import { repositorioTonsEAncoras } from "../src/lojas/tons-e-ancoras.ts";
import { repositorioUso } from "../src/lojas/uso.ts";
import { repositorioResultados } from "../src/resultados/repositorio.ts";
import { dadosRuntime } from "../src/runtime/dados.ts";
import { LimiteDeRequisicoes } from "../src/seguranca/limite.ts";
import { verificadorSupabase } from "../src/seguranca/sessao.ts";

const SEGREDO_JWT = "segredo-jwt-de-teste-da-curadoria-com-mais-de-32";
const sql = conectar(inject("urlBanco"), { max: 3 });
const log = { info: () => {}, erro: () => {} };
const app = criarApp({
  log,
  versao: "teste",
  bancoResponde: async () => true,
  dados: dadosRuntime(sql),
  lojas: repositorioLojas(sql),
  limite: { porIp: new LimiteDeRequisicoes(10_000, 60_000), porLoja: new LimiteDeRequisicoes(10_000, 60_000) },
  origensTone: [],
  loader: { codigo: "" },
  painel: {
    sessao: verificadorSupabase({ segredo: SEGREDO_JWT }),
    acesso: repositorioAcesso(sql),
    equipe: repositorioEquipe(sql),
    resultados: repositorioResultados(sql, repositorioDevolucoes(sql)),
    tonsEAncoras: repositorioTonsEAncoras(sql),
    aparencia: repositorioAparencia(sql),
    instalacao: repositorioInstalacao(sql),
    uso: repositorioUso(sql),
    limite: new LimiteDeRequisicoes(10_000, 60_000),
    limiteConvite: new LimiteDeRequisicoes(10_000, 60_000),
    admin: {
      lojas: repositorioLojasDoAdmin(sql),
      catalogo: repositorioCatalogo(sql),
      importacao: repositorioImportacao(sql),
      curadoria: repositorioCuradoria(sql),
    },
    log,
  },
});
afterAll(() => sql.end());

const id = (n: number) => `00000000-0000-4000-8000-0032${String(n).padStart(8, "0")}`;
const LOJA = id(1);
const LINHA = id(10); // Linha da Loja: claro, médio (igual à Âncora) e escuro
const BIBLIOTECA = id(20); // Linha da Biblioteca, ativa: a Âncora
const EM_CURADORIA = id(21); // Linha da Biblioteca inativa: L* fora da ordem, um Tom sem cor
const CLARO = id(11);
const MEDIO = id(12);
const ESCURO = id(13);
const ANCORA = id(22);
const RASO = id(23);
const MEIO = id(24);
const FUNDO = id(25);
const SEM_COR = id(26);
const HEX = { claro: "#f0d0b0", medio: "#c8a080", escuro: "#8a5a3a", muitoEscuro: "#4a2a1a" };

let admin = "";
let lojista = "";

async function sessao(eAdmin: boolean) {
  const conta = randomUUID();
  await sql`insert into auth.users (id, email) values (${conta}, ${`${conta}@tone.test`})`;
  if (eAdmin) await sql`insert into public.admins_tone (user_id) values (${conta})`;
  else await sql`insert into public.usuarios_loja (user_id, loja_id) values (${conta}, ${LOJA})`;
  const exp = Math.floor(Date.now() / 1000) + 600;
  return Jwt.sign({ sub: conta, role: "authenticated", aud: "authenticated", exp }, SEGREDO_JWT, "HS256");
}

function pedir(token: string, caminho: string, init: { method?: string; corpo?: unknown } = {}) {
  const headers = new Headers({ authorization: `Bearer ${token}` });
  if (init.corpo !== undefined) headers.set("content-type", "application/json");
  return app.request(`/v1/painel/admin/curadoria${caminho}`, {
    method: init.method ?? "GET",
    headers,
    body: init.corpo === undefined ? undefined : JSON.stringify(init.corpo),
  });
}

const tomComCor = (tom: string, linha: string, codigo: string, posicao: number, hex: string, profundidade: number) => {
  const lab = hexParaLab(hex);
  return {
    id: tom,
    linha_id: linha,
    codigo,
    posicao,
    profundidade,
    subtom: "quente",
    lab_l: lab.l,
    lab_a: lab.a,
    lab_b: lab.b,
    hex,
    cor_origem: "swatch",
    cor_confianca: 0.9,
    swatch_url: `https://cdn.tone.test/${codigo}.jpg`,
  };
};

beforeAll(async () => {
  await sql`
    insert into public.lojas (id, slug, nome, dominios, plataforma, status, controle_pct)
    values (${LOJA}, 'cu-loja', 'Loja Curadoria', '{cu.com.br}', 'outra', 'ativa', 0)`;
  const [marca] = await sql<{ id: string }[]>`insert into public.marcas (nome) values ('Marca Curadoria') returning id`;
  const [outra] = await sql<
    { id: string }[]
  >`insert into public.marcas (nome) values ('Âncora Curadoria') returning id`;
  await sql`
    insert into public.linhas (id, marca_id, nome, loja_id, ativa) values
      (${LINHA}, ${marca!.id}, 'Base da Loja', ${LOJA}, true),
      (${BIBLIOTECA}, ${outra!.id}, 'Base Âncora', null, true),
      (${EM_CURADORIA}, ${outra!.id}, 'Base Em Curadoria', null, false)`;
  const semCor = { id: SEM_COR, linha_id: EM_CURADORIA, codigo: "40", posicao: 3, profundidade: null, subtom: null };
  await sql`insert into public.tons ${sql([
    tomComCor(CLARO, LINHA, "100", 0, HEX.claro, 0),
    tomComCor(MEDIO, LINHA, "200", 1, HEX.medio, 0.5),
    tomComCor(ESCURO, LINHA, "300", 2, HEX.escuro, 1),
    tomComCor(ANCORA, BIBLIOTECA, "A1", 0, HEX.medio, 0.5),
    // Mais fundo e mais claro que o do meio: L* fora da ordem.
    tomComCor(RASO, EM_CURADORIA, "10", 0, HEX.claro, 0),
    tomComCor(MEIO, EM_CURADORIA, "20", 1, HEX.escuro, 0.5),
    tomComCor(FUNDO, EM_CURADORIA, "30", 2, HEX.medio, 1),
  ])}`;
  await sql`insert into public.tons ${sql([semCor])}`;
  const [produto] = await sql<{ id: string }[]>`
    insert into public.produtos_loja (loja_id, externo_id, handle, linha_id)
    values (${LOJA}, 'p-cu', 'base-da-loja', ${LINHA}) returning id`;
  await sql`insert into public.variantes_loja ${sql(
    [CLARO, MEDIO, ESCURO].map((tom, i) => ({
      loja_id: LOJA,
      externo_id: `v-cu-${i}`,
      produto_id: produto!.id,
      tom_id: tom,
    })),
  )}`;
  admin = await sessao(true);
  lojista = await sessao(false);
});

const linhaDe = async (r: Response) => RespostaLinhaDaCuradoria.parse(await r.json());
const corpoDoTom = (mudar: Partial<CorpoTomDaCuradoria> = {}): CorpoTomDaCuradoria => ({
  nome: null,
  ean: null,
  profundidade: 0.5,
  subtom: "quente",
  cor: { hex: HEX.medio, origem: "swatch", confianca: 0.9 },
  swatch_url: "https://cdn.tone.test/200.jpg",
  ...mudar,
});

describe("acesso", () => {
  it("só o Admin tone entra; Lojista recebe 403 e sem sessão é 401", async () => {
    expect((await pedir(lojista, "/biblioteca")).status).toBe(403);
    expect((await pedir(lojista, `/linhas/${LINHA}`)).status).toBe(403);
    expect((await pedir(lojista, `/tons/${MEDIO}`, { method: "PUT", corpo: corpoDoTom() })).status).toBe(403);
    expect((await app.request("/v1/painel/admin/curadoria/biblioteca")).status).toBe(401);
  });
});

describe("listas", () => {
  it("Biblioteca: as Linhas sem Loja, com Tons sem cor e com alerta", async () => {
    const r = await pedir(admin, "/biblioteca");
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toBe("private, no-store");
    const { linhas } = RespostaLinhasDaCuradoria.parse(await r.json());
    expect(linhas.find((l) => l.id === LINHA)).toBeUndefined();
    expect(linhas.find((l) => l.id === EM_CURADORIA)).toEqual({
      id: EM_CURADORIA,
      marca: "Âncora Curadoria",
      nome: "Base Em Curadoria",
      ativa: false,
      tons: 4,
      sem_cor: 1,
      com_alerta: 2,
    });
  });

  it("Loja: só as Linhas dela", async () => {
    const { linhas } = RespostaLinhasDaCuradoria.parse(await (await pedir(admin, "/linhas?loja=cu-loja")).json());
    expect(linhas.map((l) => l.id)).toEqual([LINHA]);
    expect((await pedir(admin, "/linhas")).status).toBe(400);
  });
});

describe("tela por Linha", () => {
  it("Tons na ordem, com Cor de referência, Variantes e alertas", async () => {
    const { linha, tons } = await linhaDe(await pedir(admin, `/linhas/${EM_CURADORIA}`));
    expect(linha).toEqual({
      id: EM_CURADORIA,
      marca: "Âncora Curadoria",
      nome: "Base Em Curadoria",
      ativa: false,
      loja: null,
    });
    expect(tons.map((t) => [t.codigo, t.alertas])).toEqual([
      ["10", []],
      ["20", []],
      ["30", ["l_fora_da_ordem"]],
      ["40", ["sem_cor", "sem_profundidade", "sem_subtom"]],
    ]);
    const [raso] = tons;
    expect(raso).toMatchObject({ cor: { hex: HEX.claro, origem: "swatch", confianca: 0.9 }, variantes: 0 });

    const daLoja = await linhaDe(await pedir(admin, `/linhas/${LINHA}`));
    expect(daLoja.linha.loja).toEqual({ slug: "cu-loja", nome: "Loja Curadoria" });
    expect(daLoja.tons.every((t) => t.variantes === 1)).toBe(true);
  });

  it("404 para Linha que não existe ou id inválido", async () => {
    expect((await pedir(admin, `/linhas/${id(999)}`)).status).toBe(404);
    expect((await pedir(admin, "/linhas/nao-e-uuid")).status).toBe(404);
  });
});

describe("gravar um Tom", () => {
  it("hex novo refaz o Lab; o mesmo hex mantém o Lab guardado; os alertas acompanham", async () => {
    // Lab fino (de mediana), diferente do Lab do hex arredondado.
    await sql`update public.tons set lab_l = 40.123 where id = ${MEIO}`;
    const mesmo = await pedir(admin, `/tons/${MEIO}`, {
      method: "PUT",
      corpo: corpoDoTom({
        nome: " Meio ",
        subtom: "oliva",
        cor: { hex: HEX.escuro, origem: "swatch", confianca: 0.7 },
      }),
    });
    expect(mesmo.status).toBe(200);
    const meio = (await linhaDe(mesmo)).tons.find((t) => t.id === MEIO);
    expect(meio).toMatchObject({ nome: "Meio", subtom: "oliva", cor: { hex: HEX.escuro, confianca: 0.7 } });
    expect(meio?.cor?.lab.l).toBeCloseTo(40.123, 2);

    // O Tom fundo passa a ser o mais escuro: o L* volta à ordem.
    const r = await pedir(admin, `/tons/${FUNDO}`, {
      method: "PUT",
      corpo: corpoDoTom({ profundidade: 1, cor: { hex: HEX.muitoEscuro, origem: "manual", confianca: 0.5 } }),
    });
    const { tons } = await linhaDe(r);
    const fundo = tons.find((t) => t.id === FUNDO);
    expect(fundo?.alertas).toEqual([]);
    expect(fundo?.cor?.origem).toBe("manual");
    expect(fundo?.cor?.lab.l).toBeCloseTo(hexParaLab(HEX.muitoEscuro).l, 3);
  });

  it("sem cor apaga a Cor de referência inteira", async () => {
    const { tons } = await linhaDe(
      await pedir(admin, `/tons/${RASO}`, { method: "PUT", corpo: corpoDoTom({ cor: null, swatch_url: null }) }),
    );
    expect(tons.find((t) => t.id === RASO)).toMatchObject({ cor: null, swatch_url: null });
    const [banco] = await sql`select lab_l, hex, cor_origem, cor_confianca from public.tons where id = ${RASO}`;
    expect(banco).toEqual({ lab_l: null, hex: null, cor_origem: null, cor_confianca: null });
  });

  it("409 linha_sem_cor ao tirar a última cor de uma Linha ligada", async () => {
    const r = await pedir(admin, `/tons/${ANCORA}`, { method: "PUT", corpo: corpoDoTom({ cor: null }) });
    expect(r.status).toBe(409);
    expect(RespostaErro.parse(await r.json()).erro).toBe("linha_sem_cor");
    const [banco] = await sql`select hex from public.tons where id = ${ANCORA}`;
    expect(banco?.hex).toBe(HEX.medio);
  });

  it("400 fora do contrato, 404 para Tom que não existe", async () => {
    const invalidos = [
      corpoDoTom({ profundidade: 1.5 }),
      corpoDoTom({ ean: "12a" }),
      corpoDoTom({ swatch_url: "http://cdn.tone.test/x.jpg" }),
      { ...corpoDoTom(), cor: { hex: "#FFF", origem: "swatch", confianca: 1 } },
      { ...corpoDoTom(), subtom: "rosado" },
    ];
    for (const corpo of invalidos)
      expect((await pedir(admin, `/tons/${MEIO}`, { method: "PUT", corpo })).status).toBe(400);
    expect((await pedir(admin, `/tons/${id(998)}`, { method: "PUT", corpo: corpoDoTom() })).status).toBe(404);
  });
});

describe("ligar Linha da Biblioteca", () => {
  it("liga e desliga; Linha da Loja é do catálogo dela (404)", async () => {
    const ligada = await linhaDe(
      await pedir(admin, `/linhas/${EM_CURADORIA}`, { method: "PUT", corpo: { ativa: true } }),
    );
    expect(ligada.linha.ativa).toBe(true);
    const desligada = await linhaDe(
      await pedir(admin, `/linhas/${EM_CURADORIA}`, { method: "PUT", corpo: { ativa: false } }),
    );
    expect(desligada.linha.ativa).toBe(false);
    expect((await pedir(admin, `/linhas/${LINHA}`, { method: "PUT", corpo: { ativa: false } })).status).toBe(404);
  });

  it("409 linha_sem_cor ao ligar Linha sem nenhum Tom com cor", async () => {
    const [marca] = await sql<{ id: string }[]>`select id from public.marcas where nome = 'Âncora Curadoria'`;
    const [vazia] = await sql<{ id: string }[]>`
      insert into public.linhas (marca_id, nome, loja_id, ativa) values (${marca!.id}, 'Sem Cor Nenhuma', null, false)
      returning id`;
    await sql`insert into public.tons (linha_id, codigo) values (${vazia!.id}, '1')`;
    const r = await pedir(admin, `/linhas/${vazia!.id}`, { method: "PUT", corpo: { ativa: true } });
    expect(r.status).toBe(409);
    expect(RespostaErro.parse(await r.json()).erro).toBe("linha_sem_cor");
  });
});

describe("critério de aceite", () => {
  async function recomendado(): Promise<string | undefined> {
    const r = await app.request("/v1/lojas/cu-loja/recomendacoes", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        visitante: `visitante-cu-${randomUUID()}`,
        linha: LINHA,
        consentimento: false,
        entrada: { tipo: "ancora", tom: ANCORA },
      }),
    });
    expect(r.status).toBe(201);
    const { resultado } = RespostaRecomendacao.parse(await r.json());
    return resultado.tipo === "tom" ? resultado.tom.id : undefined;
  }

  it("editar um Tom muda a Recomendação seguinte, sem deploy", async () => {
    expect(await recomendado()).toBe(MEDIO);
    const trocar = (tom: string, hex: string, profundidade: number) =>
      pedir(admin, `/tons/${tom}`, {
        method: "PUT",
        corpo: corpoDoTom({ profundidade, cor: { hex, origem: "manual", confianca: 0.9 } }),
      });
    expect((await trocar(MEDIO, HEX.muitoEscuro, 1)).status).toBe(200);
    expect((await trocar(ESCURO, HEX.medio, 0.5)).status).toBe(200);
    expect(await recomendado()).toBe(ESCURO);
  });
});
