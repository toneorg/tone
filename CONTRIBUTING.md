# Como contribuir

- Node 24 (`.nvmrc`), pnpm 10. `pnpm install` instala os ganchos (lefthook).
- `pnpm lint`, `pnpm typecheck`, `pnpm test` antes do PR; o CI repete.
- Uma issue por PR, título em conventional commits (`feat(engine): ...`), corpo com seção **Contexto**, `Closes #N` só quando todos os critérios de aceite foram verificados.
- Pacotes em `packages/*` (`@tone/<nome>`), apps em `apps/*`. Cada um tem `package.json` com `typecheck`, `tsconfig.json` que estende `tsconfig.base.json` e, se tiver testes, `vitest.config.ts` com `defineProject` e testes em `test/`.
- Imports entre pacotes pelo nome do workspace (`@tone/engine`), nunca por caminho relativo.
- Código vindo do `toneorg/widget` (arquivado; cópia local em `~/tone/.widget-seed`) cita a origem no PR: `toneorg/widget@<commit>:<caminho>`.
