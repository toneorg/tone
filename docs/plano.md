# Plano do MVP

Sem data fixa (G5): os marcos são ordem, não prazo. As issues estão em `scripts/github/backlog/issues/` e no GitHub Project do repo; a tabela gerada fica em `docs/backlog.md` (`node scripts/github/render-backlog.mjs`).

| Marco | Entrega | Pronto quando |
|---|---|---|
| **M0 · Planejamento e limpeza** | Docs, backlog, B2C arquivado, web sem chat, conta Shopify Partners | Repo e issues no ar; extension/mobile/widget arquivados; tone-server parado |
| **M1 · Motor e catálogo** | Monorepo semeado do widget, `packages/engine`, importadores, cor por swatch, Biblioteca de âncoras (~30 Linhas) | Casos fixos do motor verdes no CI; ≥ 28 Linhas com todos os Tons e origem |
| **M2 · Runtime na loja** | Banco, API no Fly, loader, Widget, Grupo de controle, carrinho, Selo inline, CDN | e2e verde na loja de desenvolvimento só com o script |
| **M3 · Shopify, atribuição e acerto** | App não listado, webhooks, atribuição, GDPR, Pergunta de acerto, Devoluções por tom | Pedido de teste atribuído; cartão aparece em D+5 após entregue (relógio simulado) |
| **M4 · Painel e Admin** | Painel (Resultados, Tons e âncoras, Aparência e instalação), Admin tone | Loja nova publicada só pelo painel; números batem com SQL |
| **M5 · Landing** | Home B2B, demo interativa com o Widget real | Em produção em heytone.app (M5-01 pode sair em paralelo ao M1) |
| **M6 · Piloto** | Jurídico, Faixas, Onboarding da 1ª marca, relatório | Botão no ar na 1ª Loja real; relatório de 30 dias entregue |

## Caminho crítico

M1-01 → M1-02 → M1-03 → M2-03 → M2-04/M2-05 → M3-01 → M3-02 → M3-04 → M3-05 → M6-04, com M1-05 → M1-06 → M1-07 em paralelo e M6-02 (parecer) começando assim que M6-01 tiver os textos.

## O que depende de pessoas

- **Gabriel**: conta Shopify Partners + loja de desenvolvimento + subdomínios (M0-04), parecer jurídico (M6-02), valores das Faixas (M6-03), merge dos PRs da web (publicam em produção).
- **Vivian**: 1ª marca-alvo e conversas (M0-05).

## Como trabalhar

- Uma issue por PR, PT-BR, título em conventional commits, seção "Contexto" no PR.
- Código copiado do `toneorg/widget` (arquivado) cita a origem no PR.
- Termos de `CONTEXT.md` em código, telas e docs; termo novo entra lá primeiro.
