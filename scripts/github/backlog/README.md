# Backlog como código

- `issues/<KEY>.md`: uma issue por arquivo; frontmatter com `key`, `title`, `labels`, `milestone`, `assignees`, `deps`, `estimate`; corpo em PT-BR. Chaves `M0-NN` a `M6-NN` seguem `docs/plano.md`.
- `labels.json`, `milestones.json`: rótulos e marcos (sem data, decisão G5).
- `../sync-issues.mjs`: cria ou atualiza rótulos, marcos e issues em `toneorg/tone` (idempotente pelo marcador `<!-- backlog:KEY -->`), resolvendo `deps` para `#NN`.
- `project.json`: o GitHub Project deste repo (criado por `../create-project.mjs`, que copia campos e visões do board 1).
- `../configure-project.mjs`: adiciona as issues ao Project e preenche Priority, Estimate, Size, Área e Status (M0 e M1 entram como Ready).
- `../render-backlog.mjs`: gera `docs/backlog.md`.
