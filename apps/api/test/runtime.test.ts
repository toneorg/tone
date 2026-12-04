// Rotas do runtime público contra o banco de testes (issue #15): produto, âncoras, Recomendação
// (Sem tom, sem estoque, sem consentimento, Quiz, Perfil), Perfil e apagar, eventos e pedidos.
import {
  RespostaAncoras,
  RespostaErro,
  RespostaPedido,
  RespostaPerfil,
  RespostaProduto,
  RespostaRecomendacao,
  RespostaVisitante,
} from "@tone/contracts";
import { sortearGrupo } from "@tone/engine";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { criarApp } from "../src/app.ts";
import { conectar } from "../src/banco.ts";
import { repositorioLojas } from "../src/lojas/repositorio.ts";
import { dadosRuntime } from "../src/runtime/dados.ts";
import { passarRetencao } from "../src/runtime/retencao.ts";
import { LimiteDeRequisicoes } from "../src/seguranca/limite.ts";

const sql = conectar(inject("urlBanco"), { max: 3 });
const dados = dadosRuntime(sql);
const silencio = { info: () => {}, erro: () => {} };

const app = criarApp({
  log: silencio,
  versao: "teste",
  bancoResponde: async () => true,
  dados,
  lojas: repositorioLojas(sql),
  limite: { porIp: new LimiteDeRequisicoes(10_000, 60_000), porLoja: new LimiteDeRequisicoes(10_000, 60_000) },
  origensTone: [],
  loader: { codigo: "" },
});

// Ids fixos da fixture: L = Loja, H = Linha, T = Tom.
const id = (prefixo: string, n: number) =>
  `00000000-0000-4000-8000-${prefixo}${String(n).padStart(12 - prefixo.length, "0")}`;
const LOJA = id("a", 1);
const OUTRA_LOJA = id("a", 2);
const LINHA = id("b", 1); // Linha da Loja, 6 Tons de L* 80 a 55
const ESCURA = id("b", 2); // outra Linha da Loja, para quem não cabe na primeira
const UM_TOM = id("b", 3); // Linha com um Tom só
const BIBLIOTECA = id("b", 4); // Linha da Biblioteca de âncoras
const INATIVA = id("b", 5); // Biblioteca ainda em Curadoria
const DE_OUTRA_LOJA = id("b", 6);
const tom = (linha: number, n: number) => id(`c${linha}`, n);
const SEM_ESTOQUE = tom(1, 3); // L* 70: o Tom que a Âncora igual indica

const ROTA = "/v1/lojas/rt-loja";
const chamar = (caminho: string, init?: RequestInit) => app.request(`${ROTA}${caminho}`, init);
const postar = (caminho: string, corpo: unknown, metodo = "POST") =>
  chamar(caminho, { method: metodo, body: JSON.stringify(corpo), headers: { "Content-Type": "application/json" } });
const codigo = async (r: Response) => RespostaErro.parse(await r.json()).erro;

let seq = 0;
const novoVisitante = () => `visitante-rt-${++seq}-${Date.now()}`;

beforeAll(async () => {
  await sql`
    insert into public.lojas (id, slug, nome, dominios, plataforma, status, controle_pct) values
      (${LOJA}, 'rt-loja', 'Loja RT', '{rt.com.br}', 'outra', 'ativa', 0),
      (${OUTRA_LOJA}, 'rt-outra', 'Outra RT', '{}', 'outra', 'ativa', 15)`;
  const [marca] = await sql`insert into public.marcas (nome) values ('Marca RT') returning id`;
  const [ancoras] = await sql`insert into public.marcas (nome) values ('Âncora Cosméticos') returning id`;
  await sql`
    insert into public.linhas (id, marca_id, nome, loja_id, ativa) values
      (${LINHA}, ${marca?.id}, 'Cobertura Total', ${LOJA}, true),
      (${ESCURA}, ${marca?.id}, 'Cobertura Noite', ${LOJA}, true),
      (${UM_TOM}, ${marca?.id}, 'Tom Único', ${LOJA}, true),
      (${BIBLIOTECA}, ${ancoras?.id}, 'Pele Perfeita', null, true),
      (${INATIVA}, ${ancoras?.id}, 'Pele Em Curadoria', null, false),
      (${DE_OUTRA_LOJA}, ${marca?.id}, 'Só da Outra', ${OUTRA_LOJA}, true)`;

  const tons: Record<string, unknown>[] = [];
  const add = (linha: string, n: number, l: number, subtom: string, nLinha: number) =>
    tons.push({
      id: tom(nLinha, n),
      linha_id: linha,
      codigo: String(100 + n * 10),
      nome: `Tom ${n}`,
      posicao: n,
      subtom,
      lab_l: l,
      lab_a: 12,
      lab_b: 22,
      hex: "#c8a080",
      cor_origem: "swatch",
      cor_confianca: 0.9,
    });
  for (const [i, l] of [80, 75, 70, 65, 60, 55].entries()) add(LINHA, i + 1, l, i % 2 ? "neutro" : "quente", 1);
  for (const [i, l] of [35, 30, 25].entries()) add(ESCURA, i + 1, l, "quente", 2);
  add(UM_TOM, 1, 65, "neutro", 3);
  // Biblioteca: uma Âncora igual ao Tom 3 da Linha, uma escura demais para ela e uma Linha inativa.
  add(BIBLIOTECA, 1, 70, "quente", 4);
  add(BIBLIOTECA, 2, 28, "quente", 4);
  add(INATIVA, 1, 70, "quente", 5);
  add(DE_OUTRA_LOJA, 1, 70, "quente", 6);
  await sql`insert into public.tons ${sql(tons)}`;

  // Produto e Variantes: uma por Tom da Linha principal; o Tom 3 sem estoque.
  const [produto] = await sql`
    insert into public.produtos_loja (loja_id, externo_id, handle, titulo, linha_id)
    values (${LOJA}, 'p-1', 'base-cobertura-total', 'Base Cobertura Total', ${LINHA}) returning id`;
  const [produtoEscura] = await sql`
    insert into public.produtos_loja (loja_id, externo_id, handle, linha_id)
    values (${LOJA}, 'p-2', 'base-cobertura-noite', ${ESCURA}) returning id`;
  const variantes = [1, 2, 3, 4, 5, 6].map((n) => ({
    loja_id: LOJA,
    externo_id: `v-${n}`,
    sku: `CT-${n}`,
    produto_id: produto?.id,
    tom_id: tom(1, n),
    em_estoque: tom(1, n) !== SEM_ESTOQUE,
  }));
  variantes.push(
    ...[1, 2, 3].map((n) => ({
      loja_id: LOJA,
      externo_id: `vn-${n}`,
      sku: `CN-${n}`,
      produto_id: produtoEscura?.id,
      tom_id: tom(2, n),
      em_estoque: true,
    })),
  );
  await sql`insert into public.variantes_loja ${sql(variantes)}`;
});
afterAll(() => sql.end());

type Resultado = { status: number; corpo: RespostaRecomendacao; erro?: string };

/** POST recomendacoes; `corpo` só vale com 201, `erro` nos outros casos. */
async function recomendar(corpo: Record<string, unknown>): Promise<Resultado> {
  const r = await postar("/recomendacoes", { linha: LINHA, consentimento: true, ...corpo });
  const json = await r.json();
  if (r.status === 201) return { status: r.status, corpo: RespostaRecomendacao.parse(json) };
  return { status: r.status, corpo: undefined as never, erro: RespostaErro.parse(json).erro };
}

describe("GET produto", () => {
  it("devolve a Linha mapeada com os Tons e as Variantes do produto", async () => {
    const r = await chamar("/produto?handle=base-cobertura-total");
    expect(r.status).toBe(200);
    const corpo = RespostaProduto.parse(await r.json());
    expect(corpo.linha).toEqual({ id: LINHA, nome: "Cobertura Total", marca: "Marca RT" });
    expect(corpo.tons.map((t) => t.codigo)).toEqual(["110", "120", "130", "140", "150", "160"]);
    expect(corpo.tons[2]?.variantes).toEqual([{ id: "v-3", sku: "CT-3", em_estoque: false }]);
    expect((await chamar("/produto?id=p-1")).status).toBe(200);
  });

  it("produto sem mapeamento dá 404 e sem handle nem id dá 400", async () => {
    expect(await codigo(await chamar("/produto?handle=nao-mapeado"))).toBe("produto_nao_encontrado");
    expect(await codigo(await chamar("/produto"))).toBe("requisicao_invalida");
  });
});

describe("GET ancoras", () => {
  it("busca na Biblioteca de âncoras e na Loja, sem acento nem caixa, só Linhas ativas", async () => {
    const r = await chamar("/ancoras?q=ancora%20PELE");
    const corpo = RespostaAncoras.parse(await r.json());
    expect(corpo.linhas.map((l) => l.nome)).toEqual(["Pele Perfeita"]);
    expect(corpo.linhas[0]?.tons).toHaveLength(2);

    const daLoja = RespostaAncoras.parse(await (await chamar("/ancoras?q=cobertura")).json());
    expect(daLoja.linhas.map((l) => l.nome)).toEqual(["Cobertura Noite", "Cobertura Total"]);
    const deOutra = RespostaAncoras.parse(await (await chamar("/ancoras?q=outra")).json());
    expect(deOutra.linhas).toEqual([]);
  });

  it("não deixa a busca virar padrão do LIKE", async () => {
    const corpo = RespostaAncoras.parse(await (await chamar("/ancoras?q=%25%25")).json());
    expect(corpo.linhas).toEqual([]);
  });
});

describe("POST recomendacoes", () => {
  it("pela Âncora: indica o Tom mesmo sem estoque, avisa e registra a ruptura (RF-305)", async () => {
    const visitante = novoVisitante();
    const { status, corpo } = await recomendar({ visitante, entrada: { tipo: "ancora", tom: tom(4, 1) } });
    expect(status).toBe(201);
    expect(corpo.via).toBe("ancora");
    expect(corpo.resultado.tipo).toBe("tom");
    if (corpo.resultado.tipo !== "tom") return;
    expect(corpo.resultado.tom).toMatchObject({ id: SEM_ESTOQUE, em_estoque: false, variante: { id: "v-3" } });
    expect(corpo.resultado.porque).toContain("Âncora Cosméticos Pele Perfeita");
    expect(corpo.resultado.alternativas.length).toBeGreaterThan(0);
    expect(corpo.perfil_salvo).toBe(true);

    const [ruptura] = await sql`
      select tipo, recomendacao_id from public.eventos where loja_id = ${LOJA} and visitante_id = ${visitante}`;
    expect(ruptura).toEqual({ tipo: "ruptura", recomendacao_id: corpo.id });
  });

  it("cobra uma Recomendação por Linha por Visitante por dia (RF-307)", async () => {
    const visitante = novoVisitante();
    const [antes] =
      await sql`select coalesce(sum(recomendacoes_cobradas), 0)::int as n from public.uso_mensal where loja_id = ${LOJA}`;
    for (let i = 0; i < 3; i++) await recomendar({ visitante, entrada: { tipo: "ancora", tom: tom(4, 1) } });
    await recomendar({ visitante, linha: ESCURA, entrada: { tipo: "ancora", tom: tom(4, 2) } });
    const cobradas = await sql`
      select linha_id, count(*)::int as n from public.recomendacoes
      where loja_id = ${LOJA} and visitante_id = ${visitante} and cobrada group by linha_id order by linha_id`;
    expect(cobradas.map((c) => c.n)).toEqual([1, 1]);
    const [depois] =
      await sql`select sum(recomendacoes_cobradas)::int as n from public.uso_mensal where loja_id = ${LOJA}`;
    expect(depois?.n - antes?.n).toBe(2);
  });

  it("Sem tom: diz com clareza, não força um Tom e sugere outra Linha da Loja (RF-303)", async () => {
    const visitante = novoVisitante();
    const { status, corpo } = await recomendar({ visitante, entrada: { tipo: "ancora", tom: tom(4, 2) } });
    expect(status).toBe(201);
    expect(corpo.resultado).toEqual({
      tipo: "sem_tom",
      porque: expect.stringContaining("não tem um tom para você"),
      outra_linha: {
        id: ESCURA,
        nome: "Cobertura Noite",
        marca: "Marca RT",
        handle: "base-cobertura-noite",
        imagem: null,
      },
    });
    const [rec] = await sql`select sem_tom, tom_id, confianca from public.recomendacoes where id = ${corpo.id}`;
    expect(rec).toEqual({ sem_tom: true, tom_id: null, confianca: null });
  });

  it("sem consentimento: recomenda, mas não guarda Perfil nem a Âncora citada (RF-201)", async () => {
    const visitante = novoVisitante();
    const { status, corpo } = await recomendar({
      visitante,
      consentimento: false,
      entrada: { tipo: "ancora", tom: tom(4, 1) },
    });
    expect(status).toBe(201);
    expect(corpo.resultado.tipo).toBe("tom");
    expect(corpo.perfil_salvo).toBe(false);
    expect(await sql`select 1 from public.perfis where visitante_id = ${visitante}`).toHaveLength(0);
    const [rec] = await sql`select ancora_tom_id, entrada from public.recomendacoes where id = ${corpo.id}`;
    expect(rec).toEqual({ ancora_tom_id: null, entrada: "ancora" });

    const perfil = await chamar(`/perfil?visitante=${visitante}`);
    expect(perfil.status).toBe(404);
    expect(await codigo(perfil)).toBe("perfil_nao_encontrado");
    const pelaEntradaPerfil = await recomendar({ visitante, consentimento: false, entrada: { tipo: "perfil" } });
    expect(pelaEntradaPerfil.status).toBe(404);
  });

  it("pelo Quiz: 2 Tons com Confiança baixa e o Quiz guardado no Perfil", async () => {
    const visitante = novoVisitante();
    const respostas = { sol: "queima_e_bronzeia", joias: "douradas", tipoDePele: "mista" };
    const { corpo } = await recomendar({ visitante, entrada: { tipo: "quiz", respostas } });
    expect(corpo.via).toBe("quiz");
    expect(corpo.resultado).toMatchObject({ tipo: "tons", confianca: "baixa" });
    const [perfil] = await sql`select quiz, ancora_tom_id from public.perfis where visitante_id = ${visitante}`;
    expect(perfil).toEqual({ quiz: respostas, ancora_tom_id: null });
    const [rec] =
      await sql`select cardinality(alternativas) as n, confianca from public.recomendacoes where id = ${corpo.id}`;
    expect(rec).toEqual({ n: 1, confianca: "baixa" });
  });

  it("Quiz numa Linha de um Tom só dá Sem tom em vez de erro (#47, item 1)", async () => {
    const { status, corpo } = await recomendar({
      visitante: novoVisitante(),
      linha: UM_TOM,
      entrada: { tipo: "quiz", respostas: { sol: "bronzeia" } },
    });
    expect(status).toBe(201);
    expect(corpo.resultado).toMatchObject({ tipo: "sem_tom", porque: expect.stringContaining("um tom só") });
  });

  it("recusa Quiz com chave fora do contrato, Âncora de outra Loja ou inativa, e Linha de outra Loja", async () => {
    const visitante = novoVisitante();
    const quizRuim = await postar("/recomendacoes", {
      visitante,
      linha: LINHA,
      consentimento: true,
      entrada: { tipo: "quiz", respostas: { corDaPele: "clara" } },
    });
    expect(await codigo(quizRuim)).toBe("requisicao_invalida");
    for (const t of [tom(6, 1), tom(5, 1), id("c9", 1)]) {
      const r = await recomendar({ visitante, entrada: { tipo: "ancora", tom: t } });
      expect(r.status).toBe(404);
      expect(r.erro).toBe("ancora_nao_encontrada");
    }
    const linha = await recomendar({ visitante, linha: DE_OUTRA_LOJA, entrada: { tipo: "ancora", tom: tom(4, 1) } });
    expect(linha.erro).toBe("linha_nao_encontrada");
  });

  it("pelo Perfil salvo: reaproveita a Âncora, com as correções das Perguntas de acerto", async () => {
    const visitante = novoVisitante();
    await recomendar({ visitante, entrada: { tipo: "ancora", tom: tom(4, 1) } });
    // Duas vezes "mais clara que minha pele": o alvo desce 6 de L*, para o Tom de L* 65.
    const correcoes = [1, 2].map(() => ({ resposta: "mais_claro", subtom: "quente", em: new Date().toISOString() }));
    await sql`update public.perfis set correcoes = ${sql.json(correcoes)} where visitante_id = ${visitante}`;
    const { corpo } = await recomendar({ visitante, entrada: { tipo: "perfil" } });
    expect(corpo.resultado).toMatchObject({ tipo: "tom", tom: { id: tom(1, 4) } });
    const [rec] = await sql`select ancora_tom_id from public.recomendacoes where id = ${corpo.id}`;
    expect(rec?.ancora_tom_id).toBe(tom(4, 1));
  });
});

describe("GET | DELETE perfil", () => {
  it("devolve o Perfil e o Selo inline da Linha; id de cliente sem assinatura não abre Perfil de ninguém", async () => {
    const visitante = novoVisitante();
    await recomendar({ visitante, cliente: "cliente-42", entrada: { tipo: "ancora", tom: tom(4, 1) } });
    const r = await chamar(`/perfil?visitante=${visitante}&linha=${LINHA}`);
    expect(r.status).toBe(200);
    const perfil = RespostaPerfil.parse(await r.json());
    expect(perfil.ancora?.tom.id).toBe(tom(4, 1));
    expect(perfil.ancora?.linha.nome).toBe("Pele Perfeita");
    expect(perfil.selo?.tons.map((t) => t.id)).toEqual([SEM_ESTOQUE]);

    expect(RespostaPerfil.parse(await (await chamar(`/perfil?visitante=${visitante}`)).json()).selo).toBeNull();
    expect((await chamar(`/perfil?visitante=${novoVisitante()}&cliente=cliente-42`)).status).toBe(404);
    expect((await chamar("/perfil?cliente=cliente-42")).status).toBe(400);
  });

  it("outro Visitante não troca a cliente ligada a um Visitante", async () => {
    const visitante = novoVisitante();
    await recomendar({ visitante, cliente: "cliente-dona", entrada: { tipo: "ancora", tom: tom(4, 1) } });
    await recomendar({ visitante, cliente: "cliente-intrusa", entrada: { tipo: "ancora", tom: tom(4, 1) } });
    const [v] = await sql`select cliente_externo_id from public.visitantes where id = ${visitante}`;
    expect(v?.cliente_externo_id).toBe("cliente-dona");
  });

  it("Selo é nulo quando a Linha não tem Tom para ela", async () => {
    const visitante = novoVisitante();
    await recomendar({ visitante, entrada: { tipo: "ancora", tom: tom(4, 2) } });
    const perfil = RespostaPerfil.parse(await (await chamar(`/perfil?visitante=${visitante}&linha=${LINHA}`)).json());
    expect(perfil.selo).toBeNull();
  });

  it("apagar leva Perfil e Recomendações; os Pedidos ficam só com o grupo, sem atribuição", async () => {
    const visitante = novoVisitante();
    const { corpo } = await recomendar({
      visitante,
      cliente: "cliente-apagar",
      entrada: { tipo: "ancora", tom: tom(4, 1) },
    });
    const pedido = await postar("/pedidos", {
      visitante,
      cliente: "cliente-apagar",
      pedido: `ped-${visitante}`,
      itens: [{ variante: "v-3", qtd: 1, preco: 89.9 }],
    });
    expect(RespostaPedido.parse(await pedido.json()).atribuidos).toBe(1);

    const r = await chamar(`/perfil?visitante=${visitante}`, { method: "DELETE" });
    expect(r.status).toBe(204);
    expect(await sql`select 1 from public.perfis where visitante_id = ${visitante}`).toHaveLength(0);
    expect(await sql`select 1 from public.recomendacoes where id = ${corpo.id}`).toHaveLength(0);
    const [p] = await sql`
      select p.visitante_id, p.cliente_externo_id, p.grupo, i.recomendacao_id
      from public.pedidos p join public.pedido_itens i on i.pedido_id = p.id
      where p.externo_id = ${`ped-${visitante}`}`;
    expect(p).toEqual({ visitante_id: null, cliente_externo_id: null, grupo: "tone", recomendacao_id: null });
    expect((await chamar(`/perfil?visitante=${visitante}`)).status).toBe(404);
    expect((await postar("/perfil", {}, "DELETE")).status).toBe(400);
  });

  it("a retenção apaga o Perfil sem uso há 180 dias, que já não era servido, e a Âncora das Recomendações velhas", async () => {
    const visitante = novoVisitante();
    const { corpo } = await recomendar({ visitante, entrada: { tipo: "ancora", tom: tom(4, 1) } });
    await sql`update public.recomendacoes set criado_em = now() - interval '181 days' where id = ${corpo.id}`;
    await sql`update public.perfis set expira_em = now() - interval '1 second' where visitante_id = ${visitante}`;
    expect((await chamar(`/perfil?visitante=${visitante}`)).status).toBe(404);
    const log: unknown[] = [];
    await passarRetencao(dados, { info: (msg, c) => log.push({ msg, ...c }), erro: () => {} });
    expect(await sql`select 1 from public.perfis where visitante_id = ${visitante}`).toHaveLength(0);
    expect(log).toContainEqual(expect.objectContaining({ msg: "retencao_perfis" }));
    const [rec] = await sql`select ancora_tom_id, tom_id from public.recomendacoes where id = ${corpo.id}`;
    expect(rec).toEqual({ ancora_tom_id: null, tom_id: SEM_ESTOQUE });
  });

  it("uso do Perfil renova a retenção", async () => {
    const visitante = novoVisitante();
    await recomendar({ visitante, entrada: { tipo: "ancora", tom: tom(4, 1) } });
    await sql`update public.perfis set expira_em = now() + interval '1 day' where visitante_id = ${visitante}`;
    await chamar(`/perfil?visitante=${visitante}`);
    const [p] =
      await sql`select expira_em > now() + interval '179 days' as renovado from public.perfis where visitante_id = ${visitante}`;
    expect(p?.renovado).toBe(true);
  });
});

describe("GET visitante (grupo gravado e Selo inline na PDP, #18)", () => {
  const naPdp = (visitante: string, produto = "handle=base-cobertura-total") =>
    chamar(`/visitante?visitante=${visitante}&${produto}`);
  const ler = async (r: Response) => {
    expect(r.status).toBe(200);
    return RespostaVisitante.parse(await r.json());
  };
  /** Um Visitante novo que o sorteio põe no grupo pedido com `pct`. */
  const noGrupo = (grupo: "tone" | "controle", pct: number) => {
    for (;;) {
      const v = novoVisitante();
      if (sortearGrupo(v, LOJA, pct) === grupo) return v;
    }
  };
  async function comControle<T>(pct: number, fn: () => Promise<T>): Promise<T> {
    await sql`update public.lojas set controle_pct = ${pct} where id = ${LOJA}`;
    try {
      return await fn();
    } finally {
      await sql`update public.lojas set controle_pct = 0 where id = ${LOJA}`;
    }
  }

  it("sorteia e grava o grupo na primeira vez; depois vale o gravado, mesmo com o controle_pct mudado", async () => {
    const visitante = noGrupo("controle", 50);
    expect(await ler(await naPdp(visitante))).toEqual({ grupo: "tone", selo: null });
    const [v] = await sql`select grupo from public.visitantes where loja_id = ${LOJA} and id = ${visitante}`;
    expect(v?.grupo).toBe("tone");
    // O loader sortearia "controle" com 50%; a API segue com o grupo gravado.
    const depois = await comControle(50, async () => ler(await naPdp(visitante, "id=p-1")));
    expect(depois.grupo).toBe("tone");
    // Visitante novo com o % novo cai no grupo do sorteio novo.
    const novo = await comControle(50, async () => ler(await naPdp(noGrupo("controle", 50))));
    expect(novo).toEqual({ grupo: "controle", selo: null });
  });

  it("depois de uma Recomendação numa Linha, o Selo aparece em outra Linha da Loja", async () => {
    const visitante = novoVisitante();
    const rec = await recomendar({ visitante, linha: UM_TOM, entrada: { tipo: "ancora", tom: tom(4, 1) } });
    expect(rec.status).toBe(201);
    const { grupo, selo } = await ler(await naPdp(visitante));
    expect(grupo).toBe("tone");
    expect(selo?.tons.map((t) => [t.id, t.codigo])).toEqual([[SEM_ESTOQUE, "130"]]);
    // Linha em que o Perfil dá Sem tom: sem Selo.
    expect((await ler(await naPdp(visitante, "handle=base-cobertura-noite"))).selo).toBeNull();
  });

  it("Grupo de controle nunca recebe Selo, mesmo com Perfil", async () => {
    const visitante = novoVisitante();
    await sql`insert into public.visitantes (loja_id, id, grupo) values (${LOJA}, ${visitante}, 'controle')`;
    expect((await recomendar({ visitante, entrada: { tipo: "ancora", tom: tom(4, 1) } })).status).toBe(201);
    expect(await ler(await naPdp(visitante))).toEqual({ grupo: "controle", selo: null });
  });

  it("produto sem Linha mapeada dá 404 sem gravar o Visitante; consulta fora da forma dá 400", async () => {
    const visitante = novoVisitante();
    const r = await naPdp(visitante, "handle=nao-mapeado");
    expect(r.status).toBe(404);
    expect(await codigo(r)).toBe("produto_nao_encontrado");
    expect(await sql`select 1 from public.visitantes where id = ${visitante}`).toHaveLength(0);
    expect((await chamar(`/visitante?visitante=${visitante}`)).status).toBe(400);
    expect((await naPdp("curto", "handle=base-cobertura-total")).status).toBe(400);
    expect((await naPdp(visitante, "handle=base-cobertura-total&id=p-1")).status).toBe(400);
  });

  it("depois de apagar os dados, não há Selo", async () => {
    const visitante = novoVisitante();
    await recomendar({ visitante, entrada: { tipo: "ancora", tom: tom(4, 1) } });
    expect((await ler(await naPdp(visitante))).selo).not.toBeNull();
    expect((await chamar(`/perfil?visitante=${visitante}`, { method: "DELETE" })).status).toBe(204);
    expect((await ler(await naPdp(visitante))).selo).toBeNull();
  });
});

describe("POST eventos", () => {
  it("grava o lote com o grupo do Visitante; Linha de outra Loja vira nula", async () => {
    const visitante = novoVisitante();
    const r = await postar("/eventos", {
      visitante,
      eventos: [
        { tipo: "botao_visto", linha: LINHA },
        { tipo: "widget_aberto", linha: DE_OUTRA_LOJA },
      ],
    });
    expect(r.status).toBe(202);
    expect(await r.json()).toEqual({ aceitos: 2 });
    const eventos = await sql`
      select tipo, grupo, linha_id from public.eventos where visitante_id = ${visitante} order by id`;
    expect(eventos).toEqual([
      { tipo: "botao_visto", grupo: "tone", linha_id: LINHA },
      { tipo: "widget_aberto", grupo: "tone", linha_id: null },
    ]);
  });

  it("aceita corpo text/plain (sendBeacon) e recusa tipo desconhecido", async () => {
    const corpo = JSON.stringify({ visitante: novoVisitante(), eventos: [{ tipo: "carrinho" }] });
    const ok = await chamar("/eventos", { method: "POST", body: corpo, headers: { "Content-Type": "text/plain" } });
    expect(ok.status).toBe(202);
    const ruim = await postar("/eventos", { visitante: novoVisitante(), eventos: [{ tipo: "ruptura" }] });
    expect(await codigo(ruim)).toBe("requisicao_invalida");
  });
});

describe("POST pedidos", () => {
  it("atribui o item da Variante recomendada, por id ou SKU, e não duplica na recarga", async () => {
    const visitante = novoVisitante();
    await recomendar({ visitante, entrada: { tipo: "ancora", tom: tom(4, 1) } });
    const pedido = {
      visitante,
      pedido: `ped-${visitante}`,
      itens: [
        { sku: "CT-3", qtd: 1, preco: 89.9 },
        { variante: "nao-mapeada", qtd: 2, preco: 10 },
      ],
    };
    const r = await postar("/pedidos", pedido);
    expect(r.status).toBe(201);
    const corpo = RespostaPedido.parse(await r.json());
    expect(corpo).toMatchObject({ novo: true, atribuidos: 1 });
    const [p] = await sql`select total::float8, grupo, moeda from public.pedidos where id = ${corpo.id}`;
    expect(p).toEqual({ total: 109.9, grupo: "tone", moeda: "BRL" });

    const recarga = await postar("/pedidos", pedido);
    expect(recarga.status).toBe(200);
    expect(RespostaPedido.parse(await recarga.json())).toEqual({ id: corpo.id, novo: false, atribuidos: 1 });
  });

  it("Pedido de quem não recebeu Recomendação fica registrado, sem atribuição", async () => {
    const r = await postar("/pedidos", {
      visitante: novoVisitante(),
      pedido: `ped-sem-${Date.now()}`,
      itens: [{ variante: "v-1", qtd: 1, preco: 50 }],
      total: 55,
    });
    expect(RespostaPedido.parse(await r.json())).toMatchObject({ novo: true, atribuidos: 0 });
  });
});
