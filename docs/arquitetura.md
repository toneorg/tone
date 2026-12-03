# Arquitetura do MVP

Componentes, fluxos e modelo de dados. Requisitos em `docs/spec/mvp.md`; decisões de forma em `docs/adr/`.

## Mapa

```
 Loja (Shopify ou qualquer plataforma)                     tone
 ┌──────────────────────────────────────┐        ┌──────────────────────────────┐
 │ PDP ── loader (≤15 KB) ── Botão/Selo │──────▶ │ API por ora: /l/{loja}.js /w/│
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
- `GET /w/` → Widget (`index.html` com CSP por Loja de `?loja=`; `assets/*` imutáveis). Ver "Infra", Estáticos.
- `GET /l/{loja}.js` → loader com a config da Loja embutida (`ConfigDoLoader` em `packages/contracts/src/loader.ts`: `api`, `widget`, `loja` (slug), `loja_id` (uuid, entra no sorteio), `plataforma`, `controle_pct`, `tema` (de `lojas.aparencia`), `seletores`), `public, max-age=300`, gzip. Sem `URL_WIDGET` na API, sai um script que não faz nada.
Formas exatas (zod) em `packages/contracts/src/runtime.ts`; todas as respostas são `no-store`, menos produto (60 s) e âncoras (5 min).
- `GET /v1/lojas/{loja}/produto?handle=|id=` → `{linha, tons[{…, variantes[{id, sku, em_estoque}]}]}`, ou 404 `produto_nao_encontrado` (sem Botão).
- `GET /v1/lojas/{loja}/ancoras?q=` → `{linhas[{id, nome, marca, tons}]}`: Linhas ativas da Biblioteca de âncoras + da Loja, só Tons com Cor de referência.
- `POST /v1/lojas/{loja}/recomendacoes` → `{visitante, cliente?, linha, consentimento, entrada: {tipo: ancora, tom} | {tipo: quiz, respostas} | {tipo: perfil}}` → 201 `{id, via, resultado: tom | tons | sem_tom, perfil_salvo}`. Grava a Recomendação, o Perfil (só com consentimento), a Recomendação cobrada (1 por Linha por Visitante por dia, fuso de São Paulo) e a ruptura (evento `ruptura`) quando o Tom está sem estoque.
- `GET /v1/lojas/{loja}/visitante?visitante=&handle=|id=` → `{grupo, selo}`: o grupo gravado do Visitante e o Selo inline na Linha do produto (nulo no Grupo de controle, sem Perfil ou em Sem tom), `no-store`. Produto sem Linha mapeada → 404 `produto_nao_encontrado`, sem gravar o Visitante. O loader chama junto com `produto`, em toda PDP.
- `GET /v1/lojas/{loja}/perfil?visitante=&linha=` → `{ancora, quiz, selo}` (Selo inline calculado na hora) / `DELETE` (corpo ou query `visitante`) → 204. O `cliente` (id da cliente logada) é guardado no Visitante, sem trocar um vínculo existente, mas ainda não abre nem apaga Perfil: o id cru é adivinhável; isso espera o id assinado pela Loja (app embed).
- `GET /v1/lojas/{loja}/acerto/pendente?visitante=&cliente=` → `{item, linha, tom}` (a Pergunta de acerto pendente, no máximo uma, `no-store`) ou 404 `acerto_nao_encontrado` com `private, max-age=3600` (o caso de quase toda página). `POST /v1/lojas/{loja}/acerto` → `{visitante, cliente?, item, acao: exibida | fechada | respondida, resposta?}` → 204, ou 404 se o item não está pendente para o Visitante. Formas em `packages/contracts/src/acerto.ts`; regras em `apps/api/src/runtime/acerto.ts` (#24). O Pedido é achado pelo Visitante; o `cliente` é aceito e ainda não acha Pedido, pelo mesmo motivo do Perfil (id cru adivinhável; espera o id assinado).
- `POST /v1/lojas/{loja}/eventos` → `{visitante, eventos[≤50]{tipo, linha?, recomendacao?}}` → 202 · `POST /v1/lojas/{loja}/pedidos` (`tone.ordered`) → `{visitante, cliente?, pedido, itens[{variante|sku, qtd, preco}], moeda?, total?}` → 201 `{id, novo, atribuidos}` (200 na repetição).
- **A API é a fonte única do grupo** (#18). Ela sorteia na primeira vez que vê o Visitante (`sortearGrupo(visitante, lojas.id, controle_pct)`, com o **id** da Loja) e grava; depois devolve sempre o gravado, mesmo que o `controle_pct` da Loja mude (o % novo vale só para Visitantes novos). O loader só mostra Botão e Selo quando `GET visitante` responde `grupo: "tone"` nesta página; erro, prazo ou resposta fora da forma não mostram nada. O grupo provisório do loader (a última resposta da API guardada em `localStorage` `tone_grupo`, senão o mesmo sorteio local) só rotula `window.tone.grupo` e os eventos da página fora da PDP. Os eventos e pedidos gravam o grupo da API. Mesmo assim, mudar o `controle_pct` com a Loja no ar mistura coortes no Uplift: continua sendo decisão do Admin tone antes do Piloto (ADR 0006).
- Apagar o Perfil apaga o Visitante com Perfil, Recomendações e eventos; os Pedidos ficam sem Visitante, sem cliente e sem atribuição, contando só no grupo para o Uplift. Perfis sem uso há 180 dias saem num job diário da API, que também tira a Âncora citada das Recomendações mais velhas que isso.

**Privacidade na Shopify** (RNF-09, issue #23, `apps/api/src/shopify/privacidade.ts`). Os três webhooks obrigatórios chegam em `POST /shopify/webhooks` com o HMAC do corpo; a Loja é achada por `lojas_shopify.shop` (loja desconhecida: 200 sem fazer nada; corpo assinado mas inválido: 400, a Shopify reenvia). Tudo é síncrono, numa transação, e idempotente. O log leva só tópico, slug da Loja e contagens; nunca o id da cliente, e-mail, telefone ou id de pedido.
- `customers/redact`: os pedidos dela são os com `cliente_externo_id` = `customer.id` ou com `externo_id` em `orders_to_redact`; os Visitantes dela são os com o id dela ou que fizeram esses pedidos (compra deslogada). Apaga esses Visitantes (com Perfil, Recomendações, a Âncora citada nelas, e eventos), os itens dos pedidos dela (o Tom comprado é dado de cor; levam Pergunta de acerto e Devolução por tom) e as Solicitações de dados dela. Do Pedido fica só grupo, total, moeda e datas, com `externo_id` trocado por `apagado-{id}`: ele conta no Grupo de controle (Uplift) e nunca como Pedido atribuído. Pedido sem grupo não serve a métrica nenhuma e sai inteiro. As evidências Âncora→Tom ficam, sem apontar para o item. A Shopify manda o redact 10 dias depois do pedido da Cliente (ou mais, com pedido recente) e dá 30 dias; a tone apaga na hora.
- `customers/data_request`: grava em `solicitacoes_de_dados` (uma por `data_request.id`) um JSON com o que a tone guarda dela: Visitantes com grupo, Perfil (Âncora nomeada, Quiz, correções, consentimento), Recomendações (Linha, Tom, alternativas, Confiança), eventos (tipo e data) e pedidos (itens, se recomendado, Pergunta de acerto, Devolução por tom). E-mail e telefone que a Shopify manda não são guardados. A tone não envia e-mail: o Admin tone (ou o Lojista, que lê a da própria Loja pelo RLS) exporta e entrega à Loja, que responde à Cliente. A Solicitação vence em 30 dias (job diário da retenção) e sai antes com o redact dela ou da Loja.
- `shop/redact` (48 h depois de desinstalar): só age se a instalação está desinstalada (reinstalar antes disso cancela o pedido da Shopify). Apaga todos os Visitantes (e o que vem com eles), Pedidos (com itens, Perguntas de acerto e Devoluções por tom) e Solicitações de dados da Loja, e garante o token vazio. Ficam a Loja com catálogo, Curadoria de cor, aparência e Lojistas (nada disso é dado de Cliente), o contador da Faixa (`uso_mensal`, agregado por mês) e as evidências Âncora→Tom, anônimas e entre Lojas. RNF-09 permite agregados com mínimo 20 por célula, mas não há tabela de agregados de Uplift ou Acerto de tom: o histórico do painel da Loja que saiu não fica.

**Shopify** (app "tone", `apps/shopify`, issue #21): `GET /shopify/auth` (URL do app: confere o HMAC da query quando vem e manda para `/admin/oauth/authorize` com os escopos e um `state` guardado em cookie assinado, 10 min), `GET /shopify/callback` (HMAC + `state`, troca o código pelo token offline expirável (`expiring=1`), cifra access e refresh token com AES-256-GCM, grava os dois e as validades em `lojas_shopify`, grava a URL do loader no metafield do app `tone.loader` e redireciona ao editor de tema com `activateAppId={client_id}/loader`); `POST /shopify/webhooks` (HMAC do corpo com o client secret) para `orders/create`, `fulfillments/create`, `fulfillments/update` (#22), `app/uninstalled`, `customers/data_request`, `customers/redact`, `shop/redact` (#23, ver Privacidade na Shopify acima). Sem `SHOPIFY_CLIENT_ID`, `SHOPIFY_CLIENT_SECRET` e `SHOPIFY_CHAVE_TOKEN`, as rotas não existem.
- **Token da Admin API** (`apps/api/src/shopify/tokens.ts`): a Shopify recusa token offline que não vence (403). O access token vale 1 h e o refresh token 90 dias; `tokenValido(shop)` é o único caminho depois da instalação (hoje, a reconciliação diária): devolve o token e, faltando menos de 10 min para vencer, renova com `grant_type=refresh_token` e grava o par novo. A renovação roda com a linha de `lojas_shopify` travada (`for update`, `lock_timeout` de 2 s, prazo de 4 s para a Shopify) e confere de novo depois da trava, então chamadas concorrentes renovam uma vez só (cada refresh token é aposentado quando o novo é usado); quem não consegue a trava relê e, se o par ainda não serve, falha como passageiro. Refresh vencido ou recusado (401/400 `invalid_request`/`invalid_grant`; `invalid_client` é erro de configuração e não marca nada): `reautorizar_desde` é marcado, sai `shopify_reautorizar` no log e a Admin API daquela Loja para até o Lojista abrir o app de novo (o OAuth grava um par novo e limpa a marca); a Loja continua no ar. Falha passageira (rede, 429, 5xx) só lança e a próxima chamada tenta de novo com o mesmo refresh. Desinstalar e `shop/redact` apagam os dois tokens e as validades.

**Lojista** (JWT Supabase, Loja do usuário; `apps/api/src/rotas/painel.ts`, contratos em `packages/contracts/src/painel.ts`). No ar (issues #27 a #30):
- `GET /v1/painel/lojas`: as Lojas que a sessão abre (Lojista: as dele; Admin tone: todas) e `admin`.
- `GET /v1/painel/equipe?loja=`: Lojistas da Loja (e-mail, desde quando, se já entrou, `voce`).
- `GET /v1/painel/loja?loja=`: a Loja aberta (nome, status) e `pode_trocar` (abre outras), para o cabeçalho.
- `POST /v1/painel/equipe?loja=` `{email}`: põe na equipe. Sem conta, a API cria pelo Supabase Auth (`/auth/v1/invite`, com `SUPABASE_CHAVE_SECRETA`) e o Supabase manda o e-mail de convite; com conta (de outra Loja), põe na equipe e manda o link de entrada como aviso (`/auth/v1/otp`). A resposta é a mesma nos dois casos (não revela quem tem conta). 409 `ja_na_equipe`; 503 `convite_indisponivel` sem a chave ou com o Auth fora; 20 convites por hora por usuário.
- `DELETE /v1/painel/equipe/{id}?loja=`: tira da equipe (a conta fica). Ninguém tira a si mesmo (409 `nao_pode_remover_a_si`).
- `GET|PUT /v1/painel/aparencia?loja=` (#30, RF-804/G6, contratos em `packages/contracts/src/aparencia.ts`, padrões e contraste em `tema.ts`): cores (`#rrggbb`), fonte (família CSS que a página já carrega, sem acento; vazia = a da página), raio (0–24 px), os textos que a Loja troca (`botao`, `selo`, `titulo_inicio`, `lead_inicio`, `botao_comecar`, `botao_carrinho`; vazio = padrão) e a posição do Botão (`antes`/`depois` do botão de compra, em `lojas.seletores.posicao`; o app block da Shopify, quando está no tema, manda). O PUT recebe a Aparência inteira e recusa (400) texto do Botão com contraste abaixo de 4,5:1 sobre a cor (o Botão fica na página da Loja e não troca a cor sozinho, como o Widget). Grava pela conexão da API (o RLS não deixa o Lojista mudar `lojas`), sem tocar nos textos que não são do painel (consentimento, política) nem nos seletores do Admin tone, e esquece a Loja no cache da API: o `/l/{loja}.js` novo sai na hora, e a loja vê em até 5 min (`max-age`). `lojas/aparencia.ts` é também a leitura tolerante que o `/l/{loja}.js` usa.
- `GET /v1/painel/instalacao?loja=` (#30): status e plataforma da Loja, URL do loader (para colar fora da Shopify), app Shopify (instalado/desinstalado, `reautorizar`), último carregamento do loader numa PDP com Linha (o último `botao_elegivel`, dos dois grupos), PDPs com Botão (produtos com Linha mapeada; e os sem Linha) e, por Linha com produto, o último carregamento nos últimos 30 dias. Sem contagem de Visitantes.
- `GET /v1/painel/uso?loja=` (#30): Faixa, teto (nulo no Piloto) e as Recomendações cobradas (`uso_mensal`) dos últimos 6 meses em São Paulo, do atual para trás, com zero nos meses sem uso.
- `GET /v1/painel/resultados?loja=&de=&ate=` (#28, RF-802/RF-805, contrato em `packages/contracts/src/resultados.ts`): datas `AAAA-MM-DD` em São Paulo, `ate` incluído, padrão os últimos 30 dias, até 366 (400 fora disso). tone vs Grupo de controle por intenção de tratar: entra o Visitante com `botao_elegivel` no período, no grupo gravado; converte com Pedido a partir dessa primeira PDP até o fim do período; receita por Visitante conta zero para quem não comprou. Conversão com Wilson, Uplift com Newcombe (conversão) e Welch (receita), IC de 95%; `amostra.suficiente` quando os dois grupos têm os Visitantes para ver um Uplift relativo de 20% (95%, poder de 80%; `visitantesNecessariosPorGrupo` do motor). Funil do grupo tone em Visitantes distintos (Botão ou Selo visto, Widget aberto, Recomendação, carrinho), Pedidos atribuídos e a receita deles (total do Pedido); Acerto de tom de `acertoDeTom`. Célula com menos de 20 Clientes sai `null` ("amostra pequena"): grupo com menos de 20 Visitantes; conversão e receita por Visitante do grupo (e o Uplift) com menos de 20 que compraram ou 20 que não compraram, porque taxa × Visitantes revelaria as compradoras; passo do funil; Pedidos atribuídos de menos de 20 Clientes; Acerto com itens de menos de 20 Clientes. Receita só na moeda mais comum dos Pedidos do período. A janela de compra vai da primeira PDP ao fim do período (quem chega no fim tem menos tempo, igual nos dois grupos). Visitante apagado (LGPD) sai da comparação junto com os eventos. Contagens em `apps/api/src/resultados/repositorio.ts`, cálculo puro em `calculo.ts`.
- `GET /v1/painel/tons?loja=` e `GET /v1/painel/ancoras?loja=` (issue #29, RF-803, contratos em `packages/contracts/src/painel-tons.ts`): últimos 30 dias, contando Clientes (Visitantes distintos), não Recomendações. `/tons`: Clientes com Recomendação e fração de Sem tom (na Loja e por Linha), Tons mais recomendados por Linha (Tom principal, até 10) e rupturas (Tom recomendado sem estoque, evento `ruptura`, com o estoque de agora, até 20). `/ancoras`: marcas e Linhas mais citadas como Âncora (`recomendacoes.ancora_tom_id`, até 10 de cada). Célula com menos de 20 Clientes vem `null` ("amostra pequena", RF-805); a fração de Sem tom também, quando o total ou a parte (se não for zero) fica abaixo de 20. As de amostra pequena vão no fim da lista, na ordem da Linha ou por nome, para a posição não revelar o número. Limite conhecido: com um só Tom de amostra pequena numa Linha, o total da Linha menos os Tons com número dá uma aproximação dele (não exata, porque uma Cliente pode ter recebido mais de um Tom); sem supressão complementar por ora.

Só a sessão do Supabase entra (o token de API da Loja não); `?loja={slug}` pode faltar quando o Lojista só tem uma (`apps/api/src/rotas/sessao-loja.ts`, a mesma regra das Devoluções). 401 sem sessão, 403 sem acesso à Loja, limite por usuário (o painel chama do servidor da Vercel, então o IP é sempre o mesmo). Sem `SUPABASE_URL` nem `SUPABASE_JWT_SECRET`, `/v1/painel/*` não existe.

**Devoluções por tom** (issue #26, `apps/api/src/rotas/devolucoes.ts`, contratos em `packages/contracts/src/devolucoes.ts`). `Authorization: Bearer` com o token de API da Loja (`tone_sk_…`, sistema da Loja; a Loja é a do token) ou com o access token do Supabase Auth (painel; a Loja vem de `?loja={slug}`, que pode faltar quando o Lojista só tem uma; Lojista só na própria, Admin tone em qualquer uma, pela mesma regra de `usuarios_loja`/`admins_tone` do RLS). A sessão aceita chave assimétrica pelo JWKS de `SUPABASE_URL` e HS256 com `SUPABASE_JWT_SECRET` (Supabase local); sem os dois, só o token de API. 401 sem credencial válida, 403 sem acesso à Loja.
- `POST /v1/devolucoes` → `{pedido, variante | sku, motivo, data}` (`motivo`: `mais_claro`, `mais_escuro`, `subtom`, `outro`; `data` `AAAA-MM-DD`) → 201 `{id, nova, evidencia}` (200 quando o item já tinha Devolução e ela foi trocada), 422 `pedido_nao_encontrado` | `item_nao_encontrado`.
- `POST /v1/devolucoes/csv` → corpo `text/csv` ou campo `arquivo` (multipart), até 5.000 linhas e 256 KB → 200 `{linhas, novas, atualizadas, com_evidencia, erros[{linha, erro, campo?}]}`; as linhas válidas entram mesmo com erro em outras. Cabeçalho com `pedido`, `motivo`, `data` e `variante` e/ou `sku`, em qualquer ordem; separador `,` ou `;`; motivo sem caixa nem acento ("Mais claro"); data `AAAA-MM-DD` ou `DD/MM/AAAA`. Erros por linha: `campo_invalido` (com o campo), `pedido_nao_encontrado`, `item_nao_encontrado`, `item_repetido` (vale a última linha do item). Exemplo: `docs/exemplos/devolucoes.csv`.
- `pedido` é o id do pedido na plataforma (`pedidos.externo_id`; na Shopify, o número longo da URL do pedido no admin, não o `#1001`). Token novo: `pnpm --filter @tone/api token-api -- --loja {slug} --nome {uso}` (imprime uma vez; o banco guarda o SHA-256 em `private.tokens_api`), até a tela do Admin tone (#31).
- Devoluções da Shopify não são lidas: os motivos de devolução dela pedem o escopo `read_returns` e nenhum diz mais claro ou mais escuro; reembolso (`read_orders`) não tem motivo. Fica CSV e API.

**Admin tone** (JWT com papel admin): CRUD de Lojas e config do script; importação de catálogo; mapeamento; Curadoria de cor; Biblioteca de âncoras.

## Fluxos

### Instalação
1. Admin tone cria a Loja no painel (domínio, plataforma, % do Grupo de controle, Faixa).
2. Shopify: o Lojista instala o app pelo link de distribuição custom → OAuth → token criptografado → app embed ligado no tema (o deep link abre o editor com o embed ligado; ela só salva). Os webhooks vêm declarados no `shopify.app.toml`, sem registro pela API. A Loja é achada por `lojas_shopify.shop` ou pelo domínio `*.myshopify.com` em `lojas.dominios`; se não houver, nasce em Onboarding com o slug do subdomínio. A instalação soma o `.myshopify.com` e o domínio principal da loja aos `dominios` (CORS). `app/uninstalled` apaga o token e pausa a Loja (`/l/{loja}.js` e runtime deixam de atender em até 60 s, o cache das Lojas); reinstalar reativa só a Loja que o desinstalar pausou. O app embed (`blocks/loader.liquid`) põe `window.toneShopify = {cliente: customer.id}` e o `<script async>` do loader; o app block opcional da PDP (`blocks/espacos.liquid`) reserva `[data-tone-botao]` (48 px) e `[data-tone-selo]` (44 px). Outras plataformas: a tone cola o script no tema.
3. Admin importa o catálogo, mapeia produto→Linha e Variante→Tom, faz a Curadoria de cor.
4. Loja publicada: `/l/{loja}.js` passa a responder com a config ativa.

### Recomendação
1. Loader carrega (async), lê/gera id de Visitante, detecta PDP, chama `produto` e `visitante` (grupo gravado + Selo).
2. PDP com Linha (`produto` e `visitante` em paralelo, as duas em até 2 s, senão nada aparece): os dois grupos registram `botao_elegivel` e gravam `_tone_vid` no carrinho (Shopify). Grupo de controle, ou grupo desconhecido (sem resposta de `visitante`), para aí. Senão: mostra o Botão no espaço reservado pelo tema (`[data-tone-botao]`, CLS zero) ou junto do formulário de compra; com Perfil, o Selo inline "Seu tom nesta base: {Tom}" no espaço `[data-tone-selo]` (`min-height:44px`, CLS zero) ou logo depois do Botão. `botao_visto` / `selo_visto` quando entram na tela. O Selo abre o Widget com `abrir_em: "resultado"` (Recomendação pela `entrada: perfil`). Ao fechar o Widget depois de uma Recomendação, o loader pede `visitante` de novo e redesenha o Selo; `perfil_apagado` esconde o Selo e esquece o grupo guardado.
3. Clique → iframe do Widget com `loja`, `visitante`, `linha`, `cliente?`.
4. Consentimento → Âncora (busca) ou Quiz → `POST /v1/lojas/{loja}/recomendacoes` → engine → resultado.
5. "Adicionar ao carrinho" → Widget pede ao loader (postMessage) → adapter da plataforma adiciona a Variante e grava `_tone_vid` / `_tone_rec`.

### Atribuição
- Shopify: `orders/create` → lê `note_attributes` + itens + customer id → Pedido; atribuído se contém a Variante recomendada para aquele Visitante/Recomendação.
- Script: `tone.ordered()` na página de obrigado com o id de Visitante do cookie.
- Grupo do Visitante gravado no Pedido para o Uplift.
- Item atribuído: Variante de um Tom (ou alternativa) recomendado ao Visitante. Vale primeiro a Recomendação de `_tone_rec` (propriedade da linha ou atributo do carrinho); sem ela, a mais recente na janela de 30 dias.
- Webhook e script usam a mesma chave (id do pedido da Shopify): o webhook é a fonte da verdade e assume um Pedido que o script gravou antes; o script depois não duplica.
- Cliente que apagou os dados: o Pedido entra só com o grupo (sorteio por hash do id), sem Visitante, cliente nem atribuição; o Visitante não é recriado.
- Reconciliação diária (timer na API, 5 min depois de subir e a cada 24 h): pedidos criados nas últimas 48 h de cada Loja instalada, pela Admin GraphQL, gravados pelo mesmo caminho do webhook; completa também a data de entregue.

### Pergunta de acerto
1. `fulfillments/*` grava "entregue" quando houver rastreio.
2. A cada carregamento (qualquer página), o loader chama `acerto/pendente` com Visitante e cliente logada, em paralelo com a PDP e no mesmo prazo de 2 s. Se o grupo guardado da última resposta da API (`tone_grupo`) é controle, nem chama. 404, erro, prazo ou resposta fora da forma: nada aparece.
3. API devolve no máximo um item elegível: Pedido atribuído do Visitante, do grupo `tone` (o Grupo de controle não vê), 5 dias após entregue ou 10 após o pedido sem data de entregue, até 60 dias do pedido; menos de 2 exibições somando os itens do Pedido; nenhum item do Pedido fechado; sem resposta, ou "ainda não usei" há 7 dias ou mais; sem Devolução por tom do item. Uma exibição dura uma visita (12 h): `exibida` de novo nesse prazo não conta e o cartão segue pendente nas outras páginas. Primeiro o item da visita em curso, depois o Pedido mais antigo.
4. Cartão no canto (`apps/loader/src/acerto.ts`, #25): `position: fixed` no canto inferior, sobreposto (não empurra a página, CLS zero), nunca modal, num shadow root com a cor, a fonte e o raio do tema da Loja; swatch do Tom (senão a Cor de referência), "Como ficou a {Linha} no tom {Tom}?", as respostas de um toque (alvos de 44 px; os três Subtons num grupo "Subtom estranho") e o X (Esc com o foco no cartão faz o mesmo). Depois da resposta, um agradecimento em `role="status"` por 4 s, e o cartão não volta nesta página. Na PDP do grupo tone, a resposta aceita (204) faz o loader pedir `visitante` de novo e redesenhar o Selo.
5. Cartão → `POST /v1/lojas/{loja}/acerto` (`exibida`, `fechada` ou `respondida`) → a resposta grava em `acertos`, corrige o Perfil ("mais clara", "mais escura", Subtom; só se o Perfil não foi refeito depois da Recomendação, e renova os 180 dias), grava evidência Âncora→Tom (+1 "ficou certo", −1 as outras, nada em "ainda não usei"; só Recomendação por Âncora) e conta no Acerto de tom.

### Devolução por tom
API ou CSV → casa com Pedido (`externo_id`) + item (variante na plataforma ou SKU da Variante) → grava uma por item (mandar de novo troca motivo e data). Sem item casado, não grava e diz por quê.
- Motivo de tom (`mais_claro`, `mais_escuro`, `subtom`) num item atribuído a Recomendação por Âncora → evidência −1 para (Tom da Âncora, Tom comprado), e a evidência da Pergunta de acerto do mesmo item sai (a Devolução prevalece, RF-702). `outro` não diz nada do Tom: sem evidência, e a Pergunta do item continua valendo.
- Acerto de tom (`acertoDeTom` em `apps/api/src/devolucoes/repositorio.ts`, para o painel #28): por item atribuído, Devolução de tom = errado e prevalece; senão a Pergunta de acerto (`certo` = certo, correções = errado; `ainda_nao_usei` não entra). Cada item (Pedido + Variante) conta uma vez.
- Apagamento: a Devolução sai em cascata com o item (`customers/redact`, `shop/redact`); a evidência fica sem o item.

## Modelo de dados (Postgres)

| Tabela | Campos principais |
|---|---|
| `lojas` | id, slug, nome, dominios[], plataforma, controle_pct, faixa, aparencia jsonb, seletores jsonb, status |
| `lojas_shopify` | loja_id, shop, token e refresh token (cifrados) com validades, escopos, instalado_em, desinstalado_em, reautorizar_desde |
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
| `private.tokens_api` | loja_id, nome, prefixo, hash (SHA-256), revogado_em; só a API lê |
| `uso_mensal` | loja_id, mes, recomendacoes_cobradas |

Migrations em `supabase/migrations`. Isolamento por Loja com RLS em todas as tabelas: as consultas do painel rodam na API como `authenticated` com o JWT do Lojista (só a própria Loja; Admin tone vê todas); runtime, webhooks e Admin usam a service role. Exceção: a equipe (#27) lê `auth.users` e escreve em `usuarios_loja`, e a Aparência (#30) escreve em `lojas`, o que o papel `authenticated` não alcança; ali a API usa a conexão dela e a Loja é decidida antes, por `lojaDaSessao` (mesma regra do RLS). Perfis e evidências não chegam ao Lojista; os tokens da Shopify são cifrados pela API e nenhum papel do painel lê essas colunas (o painel só vê `reautorizar_desde`). Agregados com mínimo de 20 Clientes por célula.

## Infra

- **API**: Fly, app `tone-api` na região `gru`, migrations no `release_command`, Sentry, deploy pelo GitHub Actions a cada merge em `main` (`apps/api/fly.toml`; detalhes em `docs/decisoes.md`, "Infra no ar").
- **Banco**: projeto Supabase `tone` em `sa-east-1` (Postgres + Auth do painel).
- **Estáticos** (issue #19): por enquanto a própria API serve tudo, em `tone-api.fly.dev`:
  - `/l/{loja}.js`: `public, max-age=300`. Aparência salva vale em até 5 min: `PUT /v1/painel/aparencia` esquece a Loja no cache de Lojas da API (60 s), então só o `max-age` fica no caminho. Isso vale com uma máquina da API (hoje); com mais de uma, as outras levam até 1 min a mais. Quando houver CDN, salvar purga `/l/{loja}.js` nela.
  - `/w/`: o build do Widget (`apps/widget/dist`, entra na imagem pelo `build` da API). `assets/*` com hash: `public, max-age=31536000, immutable`. `index.html`: `public, no-cache` (revalida por ETag; 304 sem corpo), com `<meta name="tone-config">` (URL da API e erros do Sentry) e CSP por resposta: `frame-ancestors` só dos `lojas.dominios` da Loja de `?loja=` (mais `admin.shopify.com` nas Lojas Shopify, por causa do editor de tema; Loja desconhecida: `'none'`), `script-src`/`style-src 'self'`, `connect-src` da API e do Sentry, `img-src https:` (swatch). Sem `X-Frame-Options` em `/w/*`.
  - Config: `URL_WIDGET` (embutida no loader) e `ORIGENS_TONE` (a origem do Widget, para o POST/DELETE dele passar na guarda) no `fly.toml`.
  - **CDN depois** (subdomínio, ex.: `cdn.heytone.app`): pôr a CDN (Cloudflare) na frente da API e trocar `URL_WIDGET` e `ORIGENS_TONE` (e o `src` do script instalado nas Lojas). Os `Cache-Control` acima já dizem à CDN o que guardar; o `index.html` continua vindo da API por causa do CSP por Loja (revalidado por ETag, por URL, que inclui `?loja=`). A CDN precisa repassar o IP real da Cliente (ex.: `Fly-Client-IP` a partir de `CF-Connecting-IP`), senão os limites por IP da API passam a valer por borda. Uma CDN só de arquivos (sem a API atrás) não consegue o `frame-ancestors` por Loja sem função na borda.
  - Deploy: como o `index.html` é sempre revalidado, ele nunca aponta para assets de um deploy anterior; asset inexistente responde 404 com `no-store`.
- **Painel** (`apps/painel`, issue #27): Next.js 16 (App Router) + Tailwind 4 na Vercel, domínio próprio (ex.: `painel.heytone.app`), preview por PR pela integração Git da Vercel (Root Directory `apps/painel`).
  - Entrar: link por e-mail do Supabase Auth, sem senha (`/entrar` → `signInWithOtp` sem criar conta → `/auth/confirmar`, que aceita `?code=` (PKCE, modelo padrão) e `?token_hash=` (modelos de `supabase/templates`)). Cadastro livre desligado: a conta nasce no convite da equipe. O link do convite confirma a conta e, com o modelo da tone, abre o painel; com o modelo padrão do Supabase, a sessão volta no fragmento de `/entrar`, que o painel ignora de propósito (aceitar tokens da URL deixaria qualquer link entrar com a sessão de outra pessoa): a conta já está confirmada e ela pede o link de entrada. `token_hash` ou `code` que voltem para a Site URL são repassados a `/auth/confirmar` pelo proxy.
  - Sessão em cookies (`@supabase/ssr`); `src/proxy.ts` renova e manda para `/entrar` quem não tem sessão. Dados só pela API, do servidor do Next, com o access token no `Authorization` (`src/lib/cliente-api.ts`); o navegador não chama a API. A API decide a Loja: `/{loja}/…` de quem não tem acesso dá 404.
  - Variáveis (`apps/painel/.env.example`): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_CHAVE_PUBLICA` (chave publicável), `URL_API`.
  - Seções novas (#28–#30): uma pasta em `src/app/[loja]/`, uma entrada em `SECOES` (`src/componentes/nav-loja.tsx`) e os métodos em `cliente-api.ts`.
- **Observabilidade**: Sentry (org tone-hq, região US).
  - API: `@sentry/node` com `SENTRY_DSN` (segredo do Fly).
  - Loader e Widget (issue #19): sem SDK, um POST de envelope (`packages/contracts/src/erros.ts`) para o DSN de `SENTRY_DSN_NAVEGADOR` (público; vazio = desligado), com amostra `SENTRY_AMOSTRA_NAVEGADOR` (padrão 0,1) e no máximo 5 por página. A API embute a config no `/l/{loja}.js` (`erros`) e no `index.html` do Widget. O loader relata só o que ele mesmo pega (`protegido`, `iniciar`), nunca `window.onerror` da Loja; o Widget relata `error` (arquivos da própria origem) e `unhandledrejection`. Vai: tipo, mensagem sem valores (aspas, cores, uuids e números trocados por `…`), quadros da pilha só de arquivos da tone, sem query, `origem`, `onde`, slug da Loja, versão. Não vai: Visitante, URL da página, Referer, IP (`infer_ip: "never"`), cor ou Perfil.
  - PostHog: ainda não (sem projeto nem decisão de eventos; os eventos de produto vão para a API).
- **CI**: GitHub Actions: lint (Biome), typecheck, vitest, Playwright, orçamento de tamanho do loader, casos fixos do motor. O painel entra no lint, typecheck (`next typegen` + `tsc`) e vitest do mesmo job; o build dele é o da Vercel no preview do PR.

## Riscos técnicos

| Risco | Mitigação |
|---|---|
| Cor por imagem erra (ΔE 3–6) | Confiança da Cor de referência entra na Confiança da Recomendação; Pergunta de acerto e Devoluções recalibram; medição física é o próximo passo (ADR 0004) |
| Safari apaga o Perfil em 7 dias | Ligar ao id da cliente logada; aceito (ADR 0003) |
| Tema da Loja quebra o Botão | App block posicionável; seletores por Loja; falha segura esconde tudo |
| Webhook perdido | Reconciliação diária pela Admin API (pedidos das últimas 48 h) |
| Grupo de controle pequeno demais para IC | Painel mostra "amostra insuficiente" e o tamanho necessário |
