import { afterAll, describe, expect, inject, it } from "vitest";
import { bancoResponde, conectar } from "../src/banco.ts";
import { comCache, type LojaPublica, repositorioLojas } from "../src/lojas/repositorio.ts";
import { aplicarMigrations, listarMigrations } from "../src/migrations.ts";
import { PASTA_MIGRATIONS } from "./banco-global.ts";

const sql = conectar(inject("urlBanco"), { max: 2 });
afterAll(() => sql.end());

describe("migrations", () => {
  it("registra todas as versões de supabase/migrations e não reaplica nada", async () => {
    const esperadas = (await listarMigrations(PASTA_MIGRATIONS)).map((m) => m.versao);
    expect(esperadas.length).toBeGreaterThan(0);
    const registradas = await sql<{ version: string }[]>`
      select version from supabase_migrations.schema_migrations order by version`;
    expect(registradas.map((r) => r.version)).toEqual(esperadas);
    expect(await aplicarMigrations(sql, PASTA_MIGRATIONS)).toEqual([]);
  });
});

describe("bancoResponde", () => {
  it("responde true com o banco no ar", async () => {
    expect(await bancoResponde(sql)).toBe(true);
  });

  it("responde false, sem lançar, quando o banco não responde", async () => {
    const fora = conectar("postgresql://postgres:postgres@127.0.0.1:1/postgres", { max: 1 });
    expect(await bancoResponde(fora, 1000)).toBe(false);
    await fora.end();
  });
});

describe("repositorioLojas", () => {
  it("acha só Lojas em Onboarding ou ativas", async () => {
    await sql`
      insert into public.lojas (slug, nome, dominios, plataforma, status) values
        ('repo-ativa', 'Ativa', '{ativa.com.br}', 'shopify', 'ativa'),
        ('repo-onboarding', 'Onboarding', '{}', 'vtex', 'onboarding'),
        ('repo-pausada', 'Pausada', '{pausada.com.br}', 'outra', 'pausada')`;
    const repo = repositorioLojas(sql);
    expect(await repo.publicaPorSlug("repo-ativa")).toMatchObject({ slug: "repo-ativa", dominios: ["ativa.com.br"] });
    expect(await repo.publicaPorSlug("repo-onboarding")).toMatchObject({ dominios: [] });
    expect(await repo.publicaPorSlug("repo-pausada")).toBeNull();
    expect(await repo.publicaPorSlug("nao-existe")).toBeNull();
  });
});

describe("comCache", () => {
  it("guarda a resposta (inclusive a ausência) até vencer", async () => {
    let t = 0;
    const chamadas: string[] = [];
    const loja: LojaPublica = {
      id: "1",
      slug: "a",
      dominios: [],
      controlePct: 15,
      plataforma: "shopify",
      aparencia: {},
      seletores: {},
    };
    const repo = comCache(
      {
        async publicaPorSlug(slug) {
          chamadas.push(slug);
          return slug === "a" ? loja : null;
        },
      },
      1000,
      () => t,
    );
    expect(await repo.publicaPorSlug("a")).toBe(loja);
    expect(await repo.publicaPorSlug("a")).toBe(loja);
    expect(await repo.publicaPorSlug("b")).toBeNull();
    expect(await repo.publicaPorSlug("b")).toBeNull();
    t = 1000;
    await repo.publicaPorSlug("a");
    expect(chamadas).toEqual(["a", "b", "a"]);
  });

  it("cheio, descarta a entrada mais antiga em vez de esvaziar tudo", async () => {
    const chamadas: string[] = [];
    const repo = comCache(
      {
        async publicaPorSlug(slug) {
          chamadas.push(slug);
          return null;
        },
      },
      60_000,
      () => 0,
      2,
    );
    for (const slug of ["a", "b", "c", "c", "b", "a"]) await repo.publicaPorSlug(slug);
    expect(chamadas).toEqual(["a", "b", "c", "a"]);
  });
});
