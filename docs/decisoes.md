# Registro de decisões

Sessão de planejamento de 02/12/2026 (grilling). Todas as decisões são do Gabriel; onde ele aceitou a recomendação, está dito. As que são difíceis de reverter também viraram ADR (`docs/adr/`).

O rascunho de 30/11 (`docs/historico/2026-11-30-tone-para-lojas-mvp.md`) está substituído. As decisões D01–D51 dos documentos antigos (`~/tone/docs`, `toneorg/docs`) valem só onde não conflitam com esta lista.

## Posicionamento

- **P1.** A tone passa a ser só um "Sizebay para maquiagem", começando por base. O B2C sai de cena: app mobile, chat da web (`/conversas`, `/paineis`) e busca/pesquisa/acompanhamento de preço do tone-server.
- **P2.** A landing page e o servidor são refeitos.

## Produto

| # | Decisão | Como |
|---|---|---|
| G1 | Cliente 1 = marcas DTC (loja própria da marca). Multimarcas depois. | recomendado |
| G2 | Descobrir o tom por Âncora ("qual base você já usa e gosta?") + Quiz de fallback. Sem foto no MVP; nunca mostrar escala de tom de pele. | recomendado |
| G4 | Só base. Modelo de dados genérico de "produto com cor" para corretivo e pó depois. | recomendado |
| G6 | Visual com a cara da Loja (cores, fonte, textos configuráveis) + selo "por tone". | recomendado |
| G12 | Âncoras do MVP: ~30 Linhas mais vendidas no BR + a Linha da própria Loja; "não achei a minha" vai para o Quiz. | recomendado |
| G16 | Resultado: Tom + porquê + Confiança + até 2 alternativas; adicionar ao carrinho dentro do Widget; Selo inline no PDP para quem tem Perfil. Alerta de dois tons no carrinho fica fora. | escolhido |
| G22 | Sem Âncora: Quiz indireto em palavras (sol, veias/joias, tipo de pele, como bases costumam ficar) → 2 Tons mais prováveis, Confiança baixa, com porquê. | recomendado |
| G26 | LGPD: guardar só Âncora e respostas do Quiz, nunca rótulo de cor de pele; id pseudônimo por Loja; consentimento explícito em uma linha no 1º passo; retenção 180 dias; tone operadora, Loja controladora; parecer jurídico antes do 1º Piloto. | recomendado |
| G27 | Motor determinístico, sem LLM em tempo real (ADR 0002). | recomendado |

## Dados de cor

| # | Decisão | Como |
|---|---|---|
| G7 | Onboarding de catálogo feito pelo time tone; o painel mostra. | recomendado |
| G11 | Só hex por enquanto (swatch publicado). Pesquisar se já existe colorimetria pública; se não, montar catálogo próprio por pesquisa (ADR 0004). Resultado da pesquisa: não existe para marcas BR. | ajustado por ele |

## Medição e feedback

| # | Decisão | Como |
|---|---|---|
| G13 | Grupo de controle no MVP (ADR 0006). | recomendado |
| G15 | Feedback por Devoluções por tom (API/CSV com motivo) + Pergunta de acerto na próxima visita. Pediu para planejar muito bem a Pergunta de acerto. | escolhido |
| G18 | Reconhecer a Cliente na volta por cookie/localStorage + id da cliente logada. Sem link no e-mail da Loja. | escolhido (não o recomendado) |
| G19 | Pergunta de acerto a partir de 5 dias após "entregue" (ou D+10 sem rastreio), janela até D+60, máx. 2 exibições, "ainda não usei" repergunta em 7 dias. | recomendado |
| G20 | Pergunta de acerto só para quem comprou com Recomendação. | escolhido (não o recomendado) |
| G21 | Cartão discreto no canto, em qualquer página, nunca modal. | recomendado |

## Integração e venda

| # | Decisão | Como |
|---|---|---|
| G14 | Script por Loja na CDN tone (instalado por nós) + app Shopify não listado. VTEX IO depois. | recomendado |
| G17 | Mensalidade por Faixa de Recomendações cobradas/mês; Piloto grátis de 30 dias medido pelo Grupo de controle. | recomendado |

## Painel e landing

| # | Decisão | Como |
|---|---|---|
| G23 | Painel do MVP: Resultados + Grupo de controle; Tons e Âncoras; Aparência + instalação. Revisão de catálogo pela marca fica fora. | escolhido |
| G24 | Ferramenta interna dentro do painel, papel Admin tone. | recomendado |
| G25 | Home de heytone.app vira B2B + demo interativa do Widget em loja fictícia; sai waitlist, `/conversas`, `/paineis`. | recomendado |

## Engenharia

| # | Decisão | Como |
|---|---|---|
| G3 | Repo novo; `extension` e `mobile` arquivados; `web` mantém o repo. | recomendado |
| G5 | Sem data fixa: produto completo primeiro. | escolhido |
| G8 | Monorepo semeado do `toneorg/widget` (ADR 0001); widget arquivado também. | recomendado |
| G9 | API no Fly + Supabase Postgres; estáticos atrás de CDN (ADR 0005). | recomendado |
| G10 | Painel Next.js + Tailwind, app separado na Vercel, Supabase Auth, dados só pela API. | recomendado |
| G28 | Nome do repo: `toneorg/tone`. | recomendado |
| G29 | Arquivar `extension`, `mobile`, `widget` agora (não esperar o novo estar no ar). | escolhido (não o recomendado) |
| G30 | Parar, não apagar: Fly `tone-server` escalado para 0, projeto Supabase dele pausado, PR na web tirando o B2C. | recomendado |
| G31 | Fonte do Botão e do Widget: o Lojista escolhe qualquer família do Google Fonts com subconjunto latin (catálogo em `packages/contracts/src/fontes-google.ts`, `pnpm fontes:google`), além da fonte que a página já carrega. A fonte vem pela API da tone (`/fontes/css` e `/fontes/arquivo/*`, que repassam o Google Fonts), nunca direto do Google: o IP da Cliente não vai ao Google (LGPD), a página da Loja não libera outro host (`allowed_sources` da Shopify) e o CSP do Widget segue `font-src 'self'`. Falha da fonte deixa a reserva; nada quebra a Loja. (04/12/2026) | pedido do Gabriel; proxy recomendado |
| G32 | Resultados (#28): a amostra é "suficiente" quando os dois grupos têm os Visitantes para ver um Uplift relativo de **20%** na conversão (IC de 95%, poder de 80%). Um efeito de 10% pediria cerca de 4× o tráfego, impraticável num Piloto de 30 dias numa marca DTC. Abaixo disso, o painel avisa e não esconde o número. (04/12/2026) | decidido por delegação |
| G33 | Tons e âncoras (#29): **período fixo dos últimos 30 dias**, sem seletor de datas. Ranking de Tons e Âncoras pede volume, e janelas curtas viram ruído. O seletor fica em Resultados, onde está o Uplift. (04/12/2026) | decidido por delegação |
| G34 | Aparência (#30): contraste de **4.5:1 obrigatório** entre o texto e a cor do Botão. O texto é de 16 px/600, que não conta como "texto grande" no WCAG 2.2 AA (precisa de 18,66 px em negrito), e o critério de aceite do Widget é AA. O painel recusa salvar e diz por quê. (04/12/2026) | decidido por delegação |
| G35 | Faixas e Piloto (#37): essencial R$ 390 (2 mil), crescimento R$ 990 (10 mil), escala R$ 2.490 (40 mil), sem comissão; passar do teto não desliga o Botão. Piloto de 30 dias grátis, controle de 15%, sucesso = Uplift com IC de 95% acima de zero e Acerto ≥ 80%. Detalhes em `docs/negocio/faixas-e-piloto.md`. (04/12/2026) | decidido por delegação; revisar após #5 |
| G36 | Subdomínios (#4): **`api.heytone.app`** para a API, o loader (`/l/`) e o Widget (`/w/`), no Fly. O certificado já foi pedido com `fly certs add`; o DNS no Cloudflare fica **sem proxy** (nuvem cinza) para o Fly validar: `A 66.241.124.95` e `AAAA 2a09:8280:1::236:4a32:0`. **`painel.heytone.app`** fica na Vercel. Sem `cdn.` separado no MVP: o loader tem 8,7 KB gzip com cache longo e a máquina fica em `gru`, perto das Clientes. Ordem da troca: (1) DNS e `fly certs check`; (2) a origem nova em `allowed_sources` e deploy do app Shopify; (3) `URL_API`/`URL_WIDGET` e o metafield do loader; (4) `tone-api.fly.dev` continua respondendo. (04/12/2026) | decidido por delegação; DNS pendente |
| G37 | Fotos e cores no Widget: (1) a **foto do produto da Loja** aparece no Widget (barra e resultado, pelo `og:image` da página) e na outra Linha sugerida no Sem tom (capa da galeria importada, `produtos_loja.imagem_url`), nunca a foto da variante, que costuma ser modelo; (2) cada resultado da busca da Âncora mostra **até 6 bolinhas com as cores dos Tons** da Linha, da Curadoria de cor; (3) a **foto da embalagem das Âncoras** (bases de outras marcas, `linhas.imagem_url`, semente em `data/ancoras/fotos/capas.json` por `pnpm ancoras:fotos`) só aparece se o Lojista ligar "Mostrar a foto das bases de outras marcas" em Aparência; vem **desligada** e a imagem é carregada direto do CDN de onde a capa veio. Nenhuma foto de pessoa nem de pele, e nada da Cliente. (04/12/2026) | pedido do Gabriel; foto de Âncora depende de parecer jurídico |
| — | Saída do planejamento: docs + backlog no GitHub Project próprio; código depois. | recomendado |

## Infra no ar

Criada na issue #14 (ADR 0005). Segredos só nos segredos do Fly e do GitHub, nunca no repo.

| O quê | Onde |
|---|---|
| API | App Fly `tone-api` (org `tone-797`), região `gru` (São Paulo), 1 máquina `shared-cpu-1x` 256 MB sempre ligada; https://tone-api.fly.dev (`/health`) |
| Banco | Projeto Supabase `tone`, ref `hultzvpwvcaylganuwds`, região `sa-east-1` (São Paulo), plano grátis, na org do antigo `extension`; https://hultzvpwvcaylganuwds.supabase.co. A API conecta pelo pooler em modo sessão (`aws-1-sa-east-1.pooler.supabase.com:5432`) |
| Migrations | `release_command` do Fly (`node migrar.js`), registradas em `supabase_migrations.schema_migrations` como faz o Supabase CLI |
| Deploy | `.github/workflows/deploy.yml`: push em `main` com CI verde → `flyctl deploy` (segredo `FLY_API_TOKEN`, token de deploy só do `tone-api`) |
| Segredos no Fly | `DATABASE_URL`; `SHOPIFY_CLIENT_SECRET` e `SHOPIFY_CHAVE_TOKEN` (app Shopify); `SENTRY_DSN` quando o projeto Sentry existir. Sessão do painel: `SUPABASE_URL` (env no `fly.toml`, JWKS; o projeto assina com ES256) ou `SUPABASE_JWT_SECRET` (segredo, chave legada); convite de equipe: `SUPABASE_CHAVE_SECRETA` |
| Domínios | DNS no Cloudflare (conta do Gabriel), todos **sem proxy**. `api.heytone.app` → Fly (`A 66.241.124.95`, `AAAA 2a09:8280:1::236:4a32:0`), certificado do Fly emitido; `painel.heytone.app` → Vercel (`CNAME` para o alvo que o projeto `tone-painel` mostra em Domains), certificado da Vercel emitido. `tone-api.fly.dev` e `tone-painel.vercel.app` continuam respondendo. Ligados em 04/12/2026 |
| E-mail do painel | Supabase Auth com SMTP próprio pelo Resend: `smtp.resend.com:465`, usuário `resend`, senha = chave de API do Resend (a mesma do `tone-server`), remetente `tone <no-reply@heytone.app>`. Domínio `heytone.app` verificado no Resend (região `sa-east-1`; DKIM em `resend._domainkey`, SPF/MX em `send`). Modelos de `supabase/templates` colados em Authentication → Emails (Invite user e Magic link), assuntos em PT-BR. Site URL `https://painel.heytone.app`; redirecionamentos para ele, `tone-painel.vercel.app`, os previews e `localhost:3000`. Limite de 30 e-mails/hora; link vale 1 hora. Ligado em 04/12/2026 |
| App Shopify | App "tone" (handle `heytone`) no Dev Dashboard da org "Tone" (251731113), client id `ea1374ab612eb2979b8c035547055adf` (público, no `fly.toml`). Sem tela no admin (`embedded = false`); config e extensão de tema em `apps/shopify`, publicadas por `pnpm --filter @tone/shopify deploy`. Escopos `read_products,read_orders,read_fulfillments` (RF-102). Distribuição custom ainda não escolhida no Dev Dashboard (a escolha não volta atrás) |
| Loja de desenvolvimento | Shopify `tone-dev-5msnom2y.myshopify.com` (org de Partners "Tone", id 251731113), tema Horizon (OS 2.0, papel MAIN). Loja `tone-dev` no banco de produção (Onboarding, Grupo de controle 15%), 3 produtos de base com Linhas de `data/ancoras`, loader em `/l/tone-dev.js` pelo app embed do app Shopify quando ligado (senão, pelo snippet `tone` do tema). Preparada e refeita por `pnpm loja-dev` (issue #4). A vitrine tem senha (padrão de loja de desenvolvimento) |
| Loja de demonstração | Loja `demo` no banco de produção: a loja de beleza fictícia de heytone.app/demo (issue #34), que carrega o loader e o Widget de verdade com o carrinho simulado pelo próprio site. Marca inventada "Olmé", 3 Linhas com os Tons copiados de `data/ancoras` (sem EAN nem foto de swatch da marca real), `dominios` só `heytone.app` e `www.heytone.app` (o preview da Vercel não emoldura o Widget), Grupo de controle 0% (quem testa sempre vê o Botão), status ativa. Separada das Lojas de verdade, para não sujar métricas: o que acontece na demo só conta na Loja `demo`, e qualquer soma entre Lojas deixa `slug = 'demo'` de fora. Refeita por `pnpm loja-demo`; os ids de produto e Variante são os de `toneorg/web:src/demo/catalogo.ts` |

Região: `gru` em vez de `iad` porque Clientes e banco estão no Brasil; a Recomendação (p95 ≤ 300 ms) não paga ida e volta aos EUA.

## Ainda em aberto

- Subdomínios: DNS e certificados no ar (ver "Domínios"), mas as Lojas ainda carregam o loader e o Widget de `tone-api.fly.dev`. Falta a troca, nos passos 2 e 3 do G36: a origem nova em `allowed_sources` e deploy do app Shopify; `URL_API`/`URL_WIDGET` no `fly.toml`; `URL_API` em `apps/api/scripts/loja-dev/loja-dev.ts` e `pnpm loja-dev` de novo; o metafield do loader. Feita fora de véspera de demonstração.
- Projeto Sentry da API (org tone-hq): a API já manda erros quando `SENTRY_DSN` estiver nos segredos do Fly.
- Valores das Faixas (o mercado vai de R$273 a R$2.222/mês nos apps Shopify; ver `docs/pesquisa/concorrentes.md`).
- CDN dos estáticos (sugestão: Cloudflare na frente do Fly). Até lá a API serve `/l/{loja}.js` e o Widget em `/w/` (issue #19); a troca é só config (`docs/arquitetura.md`, "Infra").
- Projeto Sentry do navegador (loader e Widget, org tone-hq): os dois relatam quando `SENTRY_DSN_NAVEGADOR` estiver no `fly.toml`.
- 1ª marca-alvo do Piloto (a Vivian escolhe).
- Fotos de embalagem das Âncoras (G37): parecer jurídico sobre mostrar a imagem de produto de outra marca. Até lá, a opção fica desligada por padrão em Aparência. As Lojas precisam reimportar o catálogo para a foto da outra Linha aparecer no Sem tom.
- Painel na Vercel (issue #27): domínio, e-mail e URLs feitos (ver "Domínios" e "E-mail do painel"). Confirmar o segredo `SUPABASE_CHAVE_SECRETA` no Fly (convite de equipe). O primeiro Admin tone entra por SQL (`insert into public.admins_tone (user_id) …`); a ferramenta do Admin (#31) não cria Admins tone (fica por SQL).
