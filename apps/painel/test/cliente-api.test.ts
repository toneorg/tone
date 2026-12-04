// Cliente das rotas do painel: token no Bearer, Loja na query, contratos conferidos e erros da API
// viram ErroApi com o código de RespostaErro.
import { describe, expect, it } from "vitest";
import { criarClienteApi, ErroApi, type RegistroDeChamada } from "../src/lib/cliente-api.ts";

type Pedido = { url: string; init: RequestInit };

function cliente(respostas: Response[], registrar?: (r: RegistroDeChamada) => void) {
  const pedidos: Pedido[] = [];
  const buscar = (async (url: string, init: RequestInit) => {
    pedidos.push({ url, init });
    const r = respostas.shift();
    if (!r) throw new TypeError("rede");
    return r;
  }) as unknown as typeof fetch;
  return { api: criarClienteApi({ urlApi: "https://api.tone.test/", token: "tok", buscar, registrar }), pedidos };
}

const json = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { "content-type": "application/json" } });

const membro = {
  id: "6f1c1d1e-3c3a-4f43-9a5b-2a3f1b9d8e70",
  email: "a@b.test",
  desde: "2026-12-03T00:00:00.000Z",
  ja_entrou: true,
  voce: true,
};

describe("criarClienteApi", () => {
  it("lista as Lojas com o token da sessão, sem cache", async () => {
    const { api, pedidos } = cliente([json({ admin: false, lojas: [{ slug: "loja-a", nome: "A", status: "ativa" }] })]);
    expect(await api.lojas()).toEqual({ admin: false, lojas: [{ slug: "loja-a", nome: "A", status: "ativa" }] });
    const [p] = pedidos;
    expect(p?.url).toBe("https://api.tone.test/v1/painel/lojas");
    expect(new Headers(p?.init.headers).get("authorization")).toBe("Bearer tok");
    expect(p?.init.cache).toBe("no-store");
  });

  it("convida com a Loja na query e o e-mail no corpo; remove com DELETE", async () => {
    const { api, pedidos } = cliente([json({ membro }, 201), new Response(null, { status: 204 })]);
    expect(await api.convidar("minha-loja", "a@b.test")).toEqual({ membro });
    expect(pedidos[0]?.url).toBe("https://api.tone.test/v1/painel/equipe?loja=minha-loja");
    expect(pedidos[0]?.init.method).toBe("POST");
    expect(JSON.parse(String(pedidos[0]?.init.body))).toEqual({ email: "a@b.test" });

    await api.remover("minha-loja", membro.id);
    expect(pedidos[1]?.url).toBe(`https://api.tone.test/v1/painel/equipe/${membro.id}?loja=minha-loja`);
    expect(pedidos[1]?.init.method).toBe("DELETE");
  });

  it("erro da API vira ErroApi com o código; corpo estranho, rede e forma errada viram erro_interno", async () => {
    const { api } = cliente([
      json({ erro: "ja_na_equipe", request_id: "r" }, 409),
      new Response("<html>", { status: 502 }),
      json({ membros: [{ id: 1 }] }),
    ]);
    await expect(api.convidar("loja-a", "a@b.test")).rejects.toMatchObject({ status: 409, codigo: "ja_na_equipe" });
    await expect(api.lojas()).rejects.toMatchObject({ status: 502, codigo: "erro_interno" });
    await expect(api.equipe("loja-a")).rejects.toMatchObject({ status: 200, codigo: "erro_interno" });
    const falha = api.lojas();
    await expect(falha).rejects.toBeInstanceOf(ErroApi);
    await expect(falha).rejects.toMatchObject({ status: 0 });
  });

  it("manda um x-request-id e registra a chamada com o id que a API devolveu", async () => {
    const registros: RegistroDeChamada[] = [];
    const resposta = json({ membros: [membro] });
    resposta.headers.set("x-request-id", "id-da-api");
    const { api, pedidos } = cliente([resposta], (r) => registros.push(r));
    await api.equipe("loja-a");
    const enviado = new Headers(pedidos[0]?.init.headers).get("x-request-id");
    expect(enviado).toMatch(/^[0-9a-f-]{36}$/);
    expect(registros).toEqual([
      expect.objectContaining({
        metodo: "GET",
        rota: "/v1/painel/equipe",
        loja: "loja-a",
        status: 200,
        request_id: "id-da-api",
      }),
    ]);
    expect(registros[0]?.motivo).toBeUndefined();
  });

  it("contrato quebrado diz quais campos, sem os valores", async () => {
    const registros: RegistroDeChamada[] = [];
    const { api } = cliente([json({ membros: [{ ...membro, email: 42 }] })], (r) => registros.push(r));
    const falha = await api.equipe("loja-a").catch((e: unknown) => e);
    expect(falha).toBeInstanceOf(ErroApi);
    expect((falha as ErroApi).registro).toMatchObject({ motivo: "contrato", campos_invalidos: "membros.0.email" });
    expect((falha as ErroApi).message).toBe("API: contrato 200 (erro_interno) em GET /v1/painel/equipe");
    expect(JSON.stringify(registros)).not.toContain("a@b.test");
  });

  it("separa rede de prazo e tira ids da rota", async () => {
    const registros: RegistroDeChamada[] = [];
    const prazo = (async () => {
      throw new DOMException("tempo", "TimeoutError");
    }) as unknown as typeof fetch;
    const api = criarClienteApi({
      urlApi: "https://api.tone.test",
      token: "t",
      buscar: prazo,
      registrar: (r) => registros.push(r),
    });
    await expect(api.remover("loja-a", membro.id)).rejects.toMatchObject({ status: 0, codigo: "erro_interno" });
    expect(registros[0]).toMatchObject({ motivo: "prazo", rota: "/v1/painel/equipe/:id", metodo: "DELETE" });
  });

  it("slug inválido (ex.: /favicon.ico) é não encontrada, sem chamar a API", async () => {
    const { api, pedidos } = cliente([]);
    await expect(api.loja("favicon.ico")).rejects.toMatchObject({ status: 404, codigo: "nao_encontrado" });
    expect(pedidos).toHaveLength(0);
  });
});
