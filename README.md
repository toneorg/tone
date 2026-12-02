# tone

O "Sizebay para base": um botão na página de produto da loja de uma marca que recomenda o tom certo de base a partir da base que a cliente já usa (ou de um quiz curto), com painel para o lojista e resultado medido contra um grupo de controle.

## Onde está cada coisa

- `CONTEXT.md`: vocabulário do domínio (use estes termos em código, telas e docs).
- `docs/spec/mvp.md`: o que o MVP faz (requisitos).
- `docs/arquitetura.md`: componentes, rotas, fluxos, modelo de dados.
- `docs/decisoes.md`: decisões do planejamento de 02/12/2026 (G1–G30).
- `docs/adr/`: decisões difíceis de reverter.
- `docs/pesquisa/`: engenharia reversa do Sizebay, concorrentes, dados de cor.
- `docs/plano.md`: marcos M0–M6.
- `scripts/github/`: backlog como código (issues, rótulos, marcos, Project).
- `docs/historico/`: o rascunho substituído de 30/11.

## Backlog

```sh
node scripts/github/sync-issues.mjs --dry-run   # mostra o que faria
node scripts/github/sync-issues.mjs             # cria/atualiza rótulos, marcos e issues
node scripts/github/configure-project.mjs       # preenche o Project (precisa do escopo project)
node scripts/github/render-backlog.mjs          # gera docs/backlog.md
```
