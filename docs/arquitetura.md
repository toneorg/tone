# Arquitetura do MVP

Componentes, fluxos e modelo de dados. Requisitos em `docs/spec/mvp.md`; decisões de forma em `docs/adr/`.

## Mapa

```
 Loja (Shopify ou qualquer plataforma)                     tone
 ┌──────────────────────────────────────┐        ┌──────────────────────────────┐
 │ PDP ── loader (≤15 KB) ── Botão/Selo │──────▶ │ CDN: /l/{loja}.js, widget/*  │
 │        │            └─ cartão acerto │        └──────────────────────────────┘
 │        └── iframe Widget (Preact) ───┼──────▶ ┌──────────────────────────────┐
 │ checkout ── webhooks (app Shopify) ──┼──────▶ │ apps/api (Hono, Fly)         │
 │ obrigado ── tone.ordered() (script) ─┼──────▶ │  runtime · shopify · painel  │
 └──────────────────────────────────────┘        │  admin · devoluções          │
                                                 │  └─ packages/engine          │
 apps/painel (Next.js, Vercel) ── JWT ──────────▶│  └─ packages/catalog         │
                                                 └──────────────┬───────────────┘
                                                                │
                                                 Supabase Postgres (+ Auth do painel)
```

## Monorepo (`toneorg/tone`, pnpm workspaces)

| Pasta | O que é | Semente |
|---|---|---|
| `packages/engine` | Puro, sem I/O: cor (sRGB↔Lab, ΔE2000), correção de swatch, match Âncora→Tom, Quiz→2 Tons, Confiança, Sem tom, templates do porquê, correção de Perfil por Pergunta de acerto, sorteio por hash, estatística (Wilson, IC da diferença, Uplift) | `toneorg/widget:core/` (`color.ts`, `match.ts`, `questions.ts`, `assign.ts`, `stats.ts`, `explain.ts`, `rules.ts`) |
| `packages/catalog` | Importadores (Shopify `products.json`/Admin API, VTEX search, feed XML Google), extração de cor do swatch, normalização de código de Tom | `toneorg/widget:server/catalog/`, `toneorg/extension:apps/server/src/catalog/{vtex,polite}.ts` |
| `packages/contracts` | Tipos e validação (zod) das rotas públicas, eventos e config da Loja; usados por loader, Widget, API e painel | novo |
| `apps/loader` | Script da Loja: config, detecção de PDP, Botão, Selo inline, cartão da Pergunta de acerto, sorteio, atributos de carrinho, eventos, `window.tone.ordered` | `toneorg/widget:loader/` (adapters Shopify/VTEX, `visitor.ts`, `button.ts`, `events.ts`) |
| `apps/widget` | Preact em iframe: consentimento, Âncora, Quiz, cálculo, resultado, carrinho, apagar dados | `toneorg/widget:journey/` (sem a tela de foto) |
| `apps/api` | Hono no Fly | `toneorg/widget:server/` (rotas, `security/`, webhook Shopify) |
| `apps/shopify` | Extensão de tema (app embed + app block) e config do app (`shopify.app.toml`) | novo |
| `apps/painel` | Next.js (App Router) + Tailwind 4, Vercel | referência visual: `toneorg/web:src/landing/simulacao/Painel.tsx` |
| `supabase/` | Migrations SQL | `toneorg/widget:server/schema.sql`, `tone-research-docs/app` (`shades`, `reference_shades`) |
| `scripts/github/` | Backlog-as-code | copiado do widget |

## Rotas da API

**Runtime público** (CORS pelo domínio da Loja, limite por IP + Loja). A Loja vai na URL (`/v1/lojas/{loja}/…` ou `?loja=`), para que a guarda (`apps/api/src/rotas/guarda-loja.ts`) confira o domínio até no preflight. Erros sempre como `{ erro, request_id }` (`RespostaErro` em `packages/contracts`):
- `GET /l/{loja}.js` → loader com a config da Loja embutida (`ConfigDoLoader` em `packages/contracts/src/loader.ts`: `api`, `widget`, `loja` (slug), `loja_id` (uuid, entra no sorteio), `plataforma`, `controle_pct`, `tema` (de `lojas.aparencia`), `seletores`), `public, max-age=300`, gzip. Sem `URL_WIDGET` na API, sai um script que não faz nada.
Formas exatas (zod) em `packages/contracts/src/runtime.ts`; todas as respostas são `no-store`, menos produto (60 s) e âncoras (5 min).
- `GET /v1/lojas/{loja}/produto?handle=|id=` → `{linha, tons[{…, variantes[{id, sku, em_estoque}]}]}`, ou 404 `produto_nao_encontrado` (sem Botão).
- `GET /v1/lojas/{loja}/ancoras?q=` → `{linhas[{id, nome, marca, tons}]}`: Linhas ativas da Biblioteca de âncoras + da Loja, só Tons com Cor de referência.
- `POST /v1/lojas/{loja}/recomendacoes` → `{visitante, cliente?, linha, consentimento, entrada: {tipo: ancora, tom} | {tipo: quiz, respostas} | {tipo: perfil}}` → 201 `{id, via, resultado: tom | tons | sem_tom, perfil_salvo}`. Grava a Recomendação, o Perfil (só com consentimento), a Recomendação cobrada (1 por Linha por Visitante por dia, fuso de São Paulo) e a ruptura (evento `ruptura`) quando o Tom está sem estoque.
- `GET /v1/lojas/{loja}/perfil?visitante=&linha=` → `{ancora, quiz, selo}` (Selo inline calculado na hora) / `DELETE` (corpo ou query `visitante`) → 204. O `cliente` (id da cliente logada) é guardado no Visitante, sem trocar um vínculo existente, mas ainda não abre nem apaga Perfil: o id cru é adivinhável; isso espera o id assinado pela Loja (app embed).
- `GET /v1/acerto/pendente?visitante=&cliente=` / `POST /v1/acerto` → Pergunta de acerto elegível e resposta.
- `POST /v1/lojas/{loja}/eventos` → `{visitante, eventos[≤50]{tipo, linha?, recomendacao?}}` → 202 · `POST /v1/lojas/{loja}/pedidos` (`tone.ordered`) → `{visitante, cliente?, pedido, itens[{variante|sku, qtd, preco}], moeda?, total?}` → 201 `{id, novo, atribuidos}` (200 na repetição).
- O grupo do Visitante é sorteado na API na primeira vez que ela o vê (`sortearGrupo(visitante, lojas.id, controle_pct)`, o mesmo hash do loader, com o **id** da Loja) e fica guardado. O loader sorteia de novo a cada página com o `controle_pct` da config: mudar o `controle_pct` de uma Loja no ar faz Visitantes antigos verem um grupo e ficarem gravados em outro, então ele só muda antes do Piloto (ADR 0006).
- Apagar o Perfil apaga o Visitante com Perfil, Recomendações e eventos; os Pedidos ficam sem Visitante, sem cliente e sem atribuição, contando só no grupo para o Uplift. Perfis sem uso há 180 dias saem num job diário da API, que também tira a Âncora citada das Recomendações mais velhas que isso.

**Shopify**: `GET /shopify/auth`, `/shopify/callback` (OAuth); `POST /shopify/webhooks` (HMAC) para `orders/create`, `fulfillments/create`, `fulfillments/update`, `app/uninstalled`, `customers/data_request`, `customers/redact`, `shop/redact`.

**Lojista** (JWT Supabase, Loja do usuário): `GET /v1/painel/resultados?de=&ate=`, `/tons`, `/ancoras`, `GET|PUT /aparencia`, `/instalacao`, `/equipe`, `/uso`; `POST /v1/devolucoes` (também por token de API da Loja) e upload CSV.

**Admin tone** (JWT com papel admin): CRUD de Lojas e config do script; importação de catálogo; mapeamento; Curadoria de cor; Biblioteca de âncoras.

## Fluxos

### Instalação
1. Admin tone cria a Loja no painel (domínio, plataforma, % do Grupo de controle, Faixa).
2. Shopify: o Lojista instala o app pelo link de distribuição custom → OAuth → token criptografado → webhooks registrados → app embed ligado no tema. Outras plataformas: a tone cola o script no tema.
3. Admin importa o catálogo, mapeia produto→Linha e Variante→Tom, faz a Curadoria de cor.
4. Loja publicada: `/l/{loja}.js` passa a responder com a config ativa.

### Recomendação
1. Loader carrega (async), lê/gera id de Visitante, sorteia o grupo pelo hash, detecta PDP, chama `produto`.
2. PDP com Linha (resposta em até 2 s, senão nada aparece): os dois grupos registram `botao_elegivel` e gravam `_tone_vid` no carrinho (Shopify). Grupo de controle para aí. Senão: mostra o Botão no espaço reservado pelo tema (`[data-tone-botao]`, CLS zero) ou junto do formulário de compra (e Selo inline se houver Perfil, #18); `botao_visto` quando ele entra na tela.
3. Clique → iframe do Widget com `loja`, `visitante`, `linha`, `cliente?`.
4. Consentimento → Âncora (busca) ou Quiz → `POST /v1/lojas/{loja}/recomendacoes` → engine → resultado.
5. "Adicionar ao carrinho" → Widget pede ao loader (postMessage) → adapter da plataforma adiciona a Variante e grava `_tone_vid` / `_tone_rec`.

### Atribuição
- Shopify: `orders/create` → lê `note_attributes` + itens + customer id → Pedido; atribuído se contém a Variante recomendada para aquele Visitante/Recomendação.
- Script: `tone.ordered()` na página de obrigado com o id de Visitante do cookie.
- Grupo do Visitante gravado no Pedido para o Uplift.

### Pergunta de acerto
1. `fulfillments/*` grava "entregue" quando houver rastreio.
2. A cada carregamento (qualquer página), o loader chama `acerto/pendente` com Visitante e cliente logada.
3. API devolve no máximo um Pedido elegível (5 dias após entregue ou 10 após o pedido, até 60; < 2 exibições; não respondido; não "fechado").
4. Cartão no canto → resposta → `POST /v1/acerto` → corrige Perfil, grava evidência Âncora→Tom, conta no Acerto de tom.

### Devolução por tom
API ou CSV → casa com Pedido + Variante → grava; prevalece sobre a Pergunta de acerto do mesmo item.

## Modelo de dados (Postgres)

| Tabela | Campos principais |
|---|---|
| `lojas` | id, slug, nome, dominios[], plataforma, controle_pct, faixa, aparencia jsonb, seletores jsonb, status |
| `lojas_shopify` | loja_id, shop, token (cifrado), escopos, instalado_em |
| `usuarios_loja` | user_id (auth), loja_id, papel (`lojista`); admins em `admins_tone` |
| `marcas` | id, nome |
| `linhas` | id, marca_id, nome, categoria (`base`), loja_id? (nula = Biblioteca de âncoras), ativa |
| `tons` | id, linha_id, codigo, nome, ean?, profundidade (0–1), subtom, lab_l/a/b, hex, cor_origem, cor_confianca, swatch_url |
| `produtos_loja` | loja_id, externo_id, handle, linha_id |
| `variantes_loja` | loja_id, externo_id, sku, produto_id, tom_id, em_estoque |
| `visitantes` | id (pseudônimo, por Loja), loja_id, grupo (`tone`/`controle`), cliente_externo_id?, criado_em, visto_em |
| `perfis` | visitante_id, consentido_em, ancora_tom_id?, quiz jsonb?, correcoes jsonb, expira_em |
| `recomendacoes` | id, loja_id, visitante_id, linha_id, entrada (`ancora`/`quiz`), tom_id?, alternativas[], confianca, sem_tom, cobrada, criado_em |
| `eventos` | loja_id, visitante_id, grupo, tipo, linha_id?, recomendacao_id?, em |
| `pedidos` | id, loja_id, externo_id, visitante_id?, cliente_externo_id?, grupo?, total, criado_em, entregue_em? |
| `pedido_itens` | pedido_id, variante_id, qtd, preco, recomendacao_id? |
| `acertos` | pedido_item_id, exibicoes, ultima_exibicao, resposta?, respondido_em, fechado |
| `devolucoes` | pedido_item_id, motivo, data, origem (`api`/`csv`) |
| `evidencias` | ancora_tom_id, tom_id, sinal (+1/−1), origem, em |
| `uso_mensal` | loja_id, mes, recomendacoes_cobradas |

Migrations em `supabase/migrations`. Isolamento por Loja com RLS em todas as tabelas: as consultas do painel rodam na API como `authenticated` com o JWT do Lojista (só a própria Loja; Admin tone vê todas); runtime, webhooks e Admin usam a service role. Perfis e evidências não chegam ao Lojista; o token da Shopify é cifrado pela API e nenhum papel do painel lê a coluna. Agregados com mínimo de 20 Clientes por célula.

## Infra

- **API**: Fly, app `tone-api` na região `gru`, migrations no `release_command`, Sentry, deploy pelo GitHub Actions a cada merge em `main` (`apps/api/fly.toml`; detalhes em `docs/decisoes.md`, "Infra no ar").
- **Banco**: projeto Supabase `tone` em `sa-east-1` (Postgres + Auth do painel).
- **Estáticos**: loader e Widget com hash no nome, atrás de CDN (a definir); `/l/{loja}.js` com cache curto.
- **Painel**: Vercel, domínio próprio (ex.: `painel.heytone.app`).
- **Observabilidade**: Sentry (org tone-hq, projetos novos), PostHog.
- **CI**: GitHub Actions: lint (Biome), typecheck, vitest, Playwright, orçamento de tamanho do loader, casos fixos do motor.

## Riscos técnicos

| Risco | Mitigação |
|---|---|
| Cor por imagem erra (ΔE 3–6) | Confiança da Cor de referência entra na Confiança da Recomendação; Pergunta de acerto e Devoluções recalibram; medição física é o próximo passo (ADR 0004) |
| Safari apaga o Perfil em 7 dias | Ligar ao id da cliente logada; aceito (ADR 0003) |
| Tema da Loja quebra o Botão | App block posicionável; seletores por Loja; falha segura esconde tudo |
| Webhook perdido | Reconciliação diária pela Admin API (pedidos das últimas 48 h) |
| Grupo de controle pequeno demais para IC | Painel mostra "amostra insuficiente" e o tamanho necessário |
