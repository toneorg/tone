# Backlog por marco

Gerado por `node scripts/github/render-backlog.mjs` a partir de `scripts/github/backlog/`. Não edite à mão.

| Marco | Até | Issues | Dias estimados | Gabriel ou sócia |
|---|---|---|---|---|
| M0 · Planejamento e limpeza | undefined | 5 | 4.0 | 2 |
| M1 · Motor e catálogo | undefined | 7 | 12.0 | 0 |
| M2 · Runtime na loja | undefined | 8 | 11.0 | 0 |
| M3 · Shopify, atribuição e acerto | undefined | 6 | 7.5 | 0 |
| M4 · Painel e Admin | undefined | 6 | 10.0 | 0 |
| M5 · Landing | undefined | 2 | 4.0 | 0 |
| M6 · Piloto | undefined | 5 | 11.0 | 2 |

## M0 · Planejamento e limpeza

Até undefined. Docs, backlog, arquivamento do B2C, repo novo (02/12/2026).

| Chave | Issue | Título | Área | Prio | Quem | Depende de | Dias |
|---|---|---|---|---|---|---|---|
| M0-01 | [#1](https://github.com/toneorg/tone/issues/1) | [docs] Planejamento do MVP: CONTEXT.md, spec, arquitetura, pesquisa, ADRs 0001-0006, plano e backlog | docs | P0 | agente | — | 1d |
| M0-02 | [#2](https://github.com/toneorg/tone/issues/2) | [chore] Arquivar o B2C: repos extension, mobile e widget; Fly tone-server em 0; Supabase do tone-server pausado | infra | P0 | agente | — | 0.25d |
| M0-03 | [#3](https://github.com/toneorg/tone/issues/3) | [web] Tirar o B2C de heytone.app: /conversas, /paineis, waitlist e cliente do chat | web | P0 | agente | — | 0.5d |
| M0-04 | [#4](https://github.com/toneorg/tone/issues/4) | [pessoas] Conta Shopify Partners, loja de desenvolvimento e subdomínios do loader/API | infra | P0 | Gabriel | — | 0.25d |
| M0-05 | [#5](https://github.com/toneorg/tone/issues/5) | [pessoas] Escolher a 1ª marca-alvo do Piloto e agendar conversas | negocio | P1 | sócia | — | 2d |

## M1 · Motor e catálogo

Até undefined. Monorepo semeado, packages/engine, pipeline de catálogo, Biblioteca de âncoras (~30 Linhas em hex).

| Chave | Issue | Título | Área | Prio | Quem | Depende de | Dias |
|---|---|---|---|---|---|---|---|
| M1-01 | [#6](https://github.com/toneorg/tone/issues/6) | [chore] Monorepo pnpm: ferramentas, CI e semente do widget | infra | P0 | agente | [#1](https://github.com/toneorg/tone/issues/1) | 1d |
| M1-02 | [#7](https://github.com/toneorg/tone/issues/7) | [engine] packages/engine: cor e match Âncora→Tom | engine | P0 | agente | [#6](https://github.com/toneorg/tone/issues/6) | 2d |
| M1-03 | [#8](https://github.com/toneorg/tone/issues/8) | [engine] Quiz → 2 Tons, correção de Perfil, sorteio e estatística | engine | P0 | agente | [#7](https://github.com/toneorg/tone/issues/7) | 1.5d |
| M1-04 | [#9](https://github.com/toneorg/tone/issues/9) | [engine] Casos fixos de qualidade (≥ 50) no CI | engine | P1 | agente | [#8](https://github.com/toneorg/tone/issues/8), [#11](https://github.com/toneorg/tone/issues/11) | 1d |
| M1-05 | [#10](https://github.com/toneorg/tone/issues/10) | [catalog] Importadores: Shopify products.json/Admin API, VTEX search, feed XML Google | catalog | P0 | agente | [#6](https://github.com/toneorg/tone/issues/6) | 1.5d |
| M1-06 | [#11](https://github.com/toneorg/tone/issues/11) | [catalog] Cor do swatch e normalização de código de Tom | catalog | P0 | agente | [#10](https://github.com/toneorg/tone/issues/10) | 2d |
| M1-07 | [#12](https://github.com/toneorg/tone/issues/12) | [catalog] Biblioteca de âncoras: ~30 Linhas mais vendidas em hex | catalog | P0 | agente | [#11](https://github.com/toneorg/tone/issues/11) | 3d |

## M2 · Runtime na loja

Até undefined. API no Fly, banco, loader, Widget, Grupo de controle, carrinho, Selo inline, numa loja de desenvolvimento.

| Chave | Issue | Título | Área | Prio | Quem | Depende de | Dias |
|---|---|---|---|---|---|---|---|
| M2-01 | [#13](https://github.com/toneorg/tone/issues/13) | [infra] Banco Supabase novo e migrations do modelo de dados | infra | P0 | agente | [#6](https://github.com/toneorg/tone/issues/6) | 1d |
| M2-02 | [#14](https://github.com/toneorg/tone/issues/14) | [api] API Hono no Fly: esqueleto, segurança e deploy | api | P0 | agente | [#13](https://github.com/toneorg/tone/issues/13) | 1d |
| M2-03 | [#15](https://github.com/toneorg/tone/issues/15) | [api] Runtime público: produto, âncoras, recomendações, perfil, eventos, pedidos | api | P0 | agente | [#14](https://github.com/toneorg/tone/issues/14), [#8](https://github.com/toneorg/tone/issues/8) | 2d |
| M2-04 | [#16](https://github.com/toneorg/tone/issues/16) | [loader] Loader: config, PDP, Botão, sorteio, eventos, carrinho | loader | P0 | agente | [#15](https://github.com/toneorg/tone/issues/15) | 2d |
| M2-05 | [#17](https://github.com/toneorg/tone/issues/17) | [widget] Widget: consentimento, Âncora, Quiz, resultado, carrinho | widget | P0 | agente | [#15](https://github.com/toneorg/tone/issues/15) | 3d |
| M2-06 | [#18](https://github.com/toneorg/tone/issues/18) | [loader] Selo inline com Perfil | loader | P1 | agente | [#16](https://github.com/toneorg/tone/issues/16), [#17](https://github.com/toneorg/tone/issues/17) | 0.5d |
| M2-07 | [#19](https://github.com/toneorg/tone/issues/19) | [infra] CDN dos estáticos e observabilidade | infra | P1 | agente | [#14](https://github.com/toneorg/tone/issues/14), [#4](https://github.com/toneorg/tone/issues/4) | 0.5d |
| M2-08 | [#20](https://github.com/toneorg/tone/issues/20) | [e2e] Loja de desenvolvimento com script: fluxo ponta a ponta | loader | P0 | agente | [#16](https://github.com/toneorg/tone/issues/16), [#17](https://github.com/toneorg/tone/issues/17), [#18](https://github.com/toneorg/tone/issues/18) | 1d |

## M3 · Shopify, atribuição e acerto

Até undefined. App Shopify não listado, webhooks, atribuição, Pergunta de acerto, Devoluções por tom, GDPR.

| Chave | Issue | Título | Área | Prio | Quem | Depende de | Dias |
|---|---|---|---|---|---|---|---|
| M3-01 | [#21](https://github.com/toneorg/tone/issues/21) | [shopify] App não listado: OAuth, token cifrado, extensão de tema (app embed + app block) | shopify | P0 | agente | [#16](https://github.com/toneorg/tone/issues/16), [#4](https://github.com/toneorg/tone/issues/4) | 2d |
| M3-02 | [#22](https://github.com/toneorg/tone/issues/22) | [shopify] Webhooks de pedido e fulfillment; atribuição; reconciliação | shopify | P0 | agente | [#21](https://github.com/toneorg/tone/issues/21) | 1.5d |
| M3-03 | [#23](https://github.com/toneorg/tone/issues/23) | [shopify] Webhooks obrigatórios de GDPR e apagamento | shopify | P0 | agente | [#21](https://github.com/toneorg/tone/issues/21) | 0.5d |
| M3-04 | [#24](https://github.com/toneorg/tone/issues/24) | [api] Pergunta de acerto: elegibilidade, exibição e resposta | api | P0 | agente | [#22](https://github.com/toneorg/tone/issues/22), [#8](https://github.com/toneorg/tone/issues/8) | 1.5d |
| M3-05 | [#25](https://github.com/toneorg/tone/issues/25) | [loader] Cartão da Pergunta de acerto | loader | P0 | agente | [#24](https://github.com/toneorg/tone/issues/24) | 1d |
| M3-06 | [#26](https://github.com/toneorg/tone/issues/26) | [api] Devoluções por tom: API e CSV | api | P1 | agente | [#22](https://github.com/toneorg/tone/issues/22) | 1d |

## M4 · Painel e Admin

Até undefined. Painel do Lojista (3 seções) e ferramenta do Admin tone, contagem por Faixa.

| Chave | Issue | Título | Área | Prio | Quem | Depende de | Dias |
|---|---|---|---|---|---|---|---|
| M4-01 | [#27](https://github.com/toneorg/tone/issues/27) | [painel] Next.js na Vercel: login, Loja do usuário, equipe | painel | P0 | agente | [#14](https://github.com/toneorg/tone/issues/14) | 1.5d |
| M4-02 | [#28](https://github.com/toneorg/tone/issues/28) | [painel] Resultados e Grupo de controle | painel | P0 | agente | [#27](https://github.com/toneorg/tone/issues/27), [#22](https://github.com/toneorg/tone/issues/22) | 2d |
| M4-03 | [#29](https://github.com/toneorg/tone/issues/29) | [painel] Tons e âncoras | painel | P1 | agente | [#27](https://github.com/toneorg/tone/issues/27) | 1d |
| M4-04 | [#30](https://github.com/toneorg/tone/issues/30) | [painel] Aparência e instalação, consumo da Faixa | painel | P1 | agente | [#27](https://github.com/toneorg/tone/issues/27), [#19](https://github.com/toneorg/tone/issues/19) | 1.5d |
| M4-05 | [#31](https://github.com/toneorg/tone/issues/31) | [admin] Admin tone: Lojas, config do script, importação e mapeamento | admin | P0 | agente | [#27](https://github.com/toneorg/tone/issues/27), [#10](https://github.com/toneorg/tone/issues/10) | 2d |
| M4-06 | [#32](https://github.com/toneorg/tone/issues/32) | [admin] Curadoria de cor e Biblioteca de âncoras | admin | P1 | agente | [#31](https://github.com/toneorg/tone/issues/31), [#11](https://github.com/toneorg/tone/issues/11) | 2d |

## M5 · Landing

Até undefined. Home B2B e demo interativa com o Widget real em heytone.app.

| Chave | Issue | Título | Área | Prio | Quem | Depende de | Dias |
|---|---|---|---|---|---|---|---|
| M5-01 | [#33](https://github.com/toneorg/tone/issues/33) | [web] Home B2B de heytone.app | web | P0 | agente | [#3](https://github.com/toneorg/tone/issues/3) | 2d |
| M5-02 | [#34](https://github.com/toneorg/tone/issues/34) | [web] Demo interativa com o Widget real numa loja fictícia | web | P1 | agente | [#33](https://github.com/toneorg/tone/issues/33), [#17](https://github.com/toneorg/tone/issues/17) | 2d |

## M6 · Piloto

Até undefined. Jurídico, Onboarding da 1ª marca, 30 dias grátis, relatório.

| Chave | Issue | Título | Área | Prio | Quem | Depende de | Dias |
|---|---|---|---|---|---|---|---|
| M6-01 | [#35](https://github.com/toneorg/tone/issues/35) | [juridico] Textos de consentimento, política do Widget, contrato e DPA | juridico | P0 | agente | [#17](https://github.com/toneorg/tone/issues/17) | 1.5d |
| M6-02 | [#36](https://github.com/toneorg/tone/issues/36) | [pessoas] Parecer jurídico sobre dado de tom e consentimento | juridico | P0 | Gabriel | [#35](https://github.com/toneorg/tone/issues/35) | 5d |
| M6-03 | [#37](https://github.com/toneorg/tone/issues/37) | [negocio] Valores das Faixas e proposta do Piloto | negocio | P1 | Gabriel | — | 0.5d |
| M6-04 | [#38](https://github.com/toneorg/tone/issues/38) | [ops] Onboarding da 1ª marca | catalog | P0 | agente | [#5](https://github.com/toneorg/tone/issues/5), [#25](https://github.com/toneorg/tone/issues/25), [#32](https://github.com/toneorg/tone/issues/32), [#36](https://github.com/toneorg/tone/issues/36) | 3d |
| M6-05 | [#39](https://github.com/toneorg/tone/issues/39) | [negocio] Relatório do Piloto de 30 dias | negocio | P1 | agente | [#38](https://github.com/toneorg/tone/issues/38) | 1d |

