# Como contribuir

- Node 24 (`.nvmrc`), pnpm 10. `pnpm install` instala os ganchos (lefthook).
- `pnpm lint`, `pnpm typecheck`, `pnpm test` antes do PR; o CI repete.
- Uma issue por PR, título em conventional commits (`feat(engine): ...`), corpo com seção **Contexto**, `Closes #N` só quando todos os critérios de aceite foram verificados.
- Pacotes em `packages/*` (`@tone/<nome>`), apps em `apps/*`. Cada um tem `package.json` com `typecheck`, `tsconfig.json` que estende `tsconfig.base.json` e, se tiver testes, `vitest.config.ts` com `defineProject` e testes em `test/`.
- Imports entre pacotes pelo nome do workspace (`@tone/engine`), nunca por caminho relativo.
- Código vindo do `toneorg/widget` (arquivado; cópia local em `~/tone/.widget-seed`) cita a origem no PR: `toneorg/widget@<commit>:<caminho>`.
- Banco: Supabase CLI (2.x) e Docker. `pnpm db:start` sobe o Supabase local (Postgres + Auth, portas 54430–54439) com as migrations de `supabase/migrations`; `pnpm db:reset` recria; `pnpm db:stop` para. `pnpm db:test` roda as asserções de `supabase/testes` (no Supabase local ou em qualquer Postgres via `DATABASE_URL`; precisa do `psql`). Migration nova: `supabase/migrations/AAAAMMDDHHMMSS_<assunto>.sql`, nunca editar uma já aplicada.
- API (`apps/api`): os testes precisam do Postgres (`pnpm db:start`, ou `URL_BANCO_TESTES` apontando para outro) e criam um banco descartável. `pnpm --filter @tone/api dev` sobe a API em http://localhost:8080 com `apps/api/.env` (copie `.env.example`). Deploy no Fly a cada merge em `main` com CI verde; as migrations rodam no `release_command`.
- Biblioteca de âncoras: um JSON por Linha em `data/ancoras` (mais `indice.json`), coletado por `pnpm ancoras:coletar [--so <slug>]` (fontes em `packages/catalog/src/ancoras/fontes.ts`, pelo fetch educado do importador). Tom coletado à mão leva `fonte.coleta: "manual"` e a URL pública de onde veio; depois de editar, `pnpm ancoras:indice`. `pnpm ancoras:validar` confere (o `pnpm test` também), `pnpm ancoras:sql` gera `supabase/semente/ancoras.sql`, `pnpm db:ancoras` o carrega no banco local e `pnpm ancoras:conferir` refaz a conferência com o The Pudding (`data/ancoras/conferencia/pudding.md`).
