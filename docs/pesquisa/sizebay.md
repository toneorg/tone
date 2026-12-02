# Engenharia reversa do Sizebay

Levantamento de 02/12/2026 a partir das docs públicas (docs.sizebay.com, índice em `/llms.txt`), do script ao vivo na Farm Rio e de imprensa. **[V]** = confirmado em fonte ou código; **[I]** = inferência.

## O que é

Provador virtual / recomendação de tamanho para moda. Fundado por volta de 2014 (Marcelo Bastos, Janderson Araujo); Audaces comprou o controle em 07/2024. 1.000–1.200+ lojas em ~60 países (Renner, Netshoes, Farm, Osklen, Intimissimi, Dolce & Gabbana) [V]. MRR +41% na Europa e +35% no Brasil no ano até dez/2025 [V].

## Linha de produtos [V]

- **Provador Virtual (Size & Fit)**: altura, peso, idade → ajuste de corpo → tamanho. Com "Tabela de Medidas".
- **Calçados**: comprimento e formato do pé, preferência de ajuste. **Comparação por marca de referência** (`brandsComparison`): "Baseado no seu {marca} tamanho {x}". É o modelo direto da nossa Âncora.
- Infantil, lingerie, **Size Tailor** (medidas exatas expostas em `window.SizebayParams.sizeTailor`).
- **Virtual Try-On** por foto (API própria `tryon.internalsizebay.com`), **Fashion Hub** com IA (similares, busca por imagem, looks).
- ~40 idiomas.

## Jornada da cliente [V]

1. Botões injetados em `<div id="sizebay-container">` ou num seletor configurado (web e mobile separados): "Provador Virtual", "Tabela de Medidas", "Crie seu look".
2. Iframe `vfr-v3-production.sizebay.technology/V4/?mode=vfr|chart&id=&sid=&tenantId=&lang=&device=`, em modal central ou painel lateral; no app nativo, WebView.
3. Passos: dados → consentimento → ajuste de corpo (manequim com +/−) → calculando → resultado → fallback de medidas.
4. Resultado: "**M** é a melhor opção", "também serve", carrossel de outros tamanhos, ajuste por área do corpo (apertado … muito folgado), mapa 3D opcional, conversão de tamanho entre países, **botão "Adicionar ao carrinho" no modal** (callback `onAddToCart`).
5. Com perfil existente, o PDP mostra **inline** "Recomendamos o tamanho M para Você".
6. Vários perfis por navegador ("Criar novo perfil").
7. `SIZEBAY_CART_CHECKER` avisa quando há o mesmo produto em vários tamanhos no carrinho [V código; I propósito].

## Integração [V]

- **Script por loja**: `<script id="sizebay-vfr-v4" src="https://static.sizebay.technology/{tenantId}/prescript.js">` (Farm Rio: tenant 7664). O prescript é escrito pelo Sizebay ("DO NOT MODIFY") e chama `window.Sizebay.Implantation(prescript, events)`; loader comum em `vfr-v3-production.sizebay.technology/V4/implantation/index.js`; assets por tenant num S3 atrás de `static.sizebay.technology/{tenantId}/`; tema em `config_v4.json`.
- **Cinco formas**: script, Google Tag Manager, API/iframe (headless e apps), app VTEX IO (`vtex install sizebay.sizebay`), Shopify (script + token). Nuvemshop, Tray, Loja Integrada, Magento, WooCommerce etc. são instalados à mão pelo time (Nuvemshop: formulário → call → até 7 dias úteis).
- **API de runtime**: `GET /plugin/my-product-id?permalink=` ou `/plugin/feed-product-id?tenant-id=&product-id=` → 404 (sem botão), `accessory:true` (só tabela) ou provador completo. **Cada 200 conta como um hit para estatística e cobrança.** `GET /api/me/analysis/{id}` devolve o tamanho. Headers `x-szb-tenant-id`, `x-szb-device`, `x-szb-country`.
- **Catálogo**: feed XML Google Shopping (`g:product_type` ∈ Top, Bottom, Full Body, …), `POST api.sizebay.technology/v1/integrations/products`, OnPage (o script lê o HTML do PDP) ou Shopify Admin API.
- **Tabelas de medida** feitas pelos especialistas do Sizebay; produto ligado por categoria, gênero, faixa etária e marca. Admin em `my.sizebay.com/categories`.
- **Eventos**: callbacks `onRecommendation`, `onAddToCart`, `onProductFound`, `onProductNotFound`; eventos `szb-plugin-opened`, `szb-select-size`, `szb-add-to-cart`, `szb-ordered`… por postMessage e dataLayer (integração GA nativa).
- **Pedido**: `window.Sizebay.events.ordered({orderId, items:[permalink,size,sku,price], currency, country})` ou API `/plugin/new/cart` e `/plugin/new/ordered` pelo session id; app Shopify "Tracking Pixel"; módulos Magento/Woo/PrestaShop/VTEX.
- **Devoluções**: CSV semanal/mensal com motivo (0 outro, 1 pequeno, 2 grande) ou `POST returns.internalsizebay.com/returns`; "ajuda o algoritmo a aprender".
- **Perfil**: cookie first-party `SIZEBAY_SESSION_ID_V4` no domínio da loja, id obtido em `GET /api/me/session-id` sem cookies; `getProfileInfo` liga ao cliente logado da loja. Sem perfil entre lojas [V código, I conclusão].
- **A/B**: não documentado [I]. Os resultados são de quem usou vs quem não usou.

## Painel (my.sizebay.com) [V]

Dashboards em tempo real por categoria, marca, gênero e faixa etária; uso, vendas, perfil corporal do público; relatórios por produto; ruptura de estoque (`sizesInStock`); segmentação por país; configuração de categorias e tabelas. O tema do widget é editado pelo time do Sizebay.

## Negócio [V salvo indicação]

- Preço sob proposta; trial de 7 dias na Nuvemshop (nota 4,2, reclamação principal: preço). Terceiros citam ~US$160/mês até 500 pedidos e US$415 até 2.000 [não verificado].
- Onboarding médio de 30 dias, "95% do processo feito por nós", gerente de onboarding por loja.
- Claims: até −50% de devoluções por tamanho; conversão 50–150% maior em sessões com a ferramenta (até 5x na Intimissimi).
- Venda: demo, inside sales, parcerias com plataformas (Nuvemshop, Loja Integrada).

## Concorrentes do Sizebay

- **True Fit**: perfil compartilhado entre lojas a partir de histórico de compra e devolução; enterprise.
- **Fit Analytics (Fit Finder)**: alemão, era da Snap (2021–2024); infere tamanho por dados de clientes parecidos.
- **Kiwi Sizing**: app Shopify barato (~US$15/mês), tabelas preenchidas pelo lojista.
- **Easysize**: foco em prever devolução a partir de pedidos.

## O que a tone copia, adapta e faz diferente

| Sizebay | tone |
|---|---|
| Prescript por loja escrito pelo time + loader comum + iframe | Igual: script por Loja na CDN tone, loader comum, Widget em iframe (modal no desktop, gaveta no mobile) |
| Altura/peso/idade + corpo | Âncora (Linha + Tom que ela já usa) ou Quiz em palavras |
| `brandsComparison` como opção | Âncora é o caminho principal |
| Tabela de medidas feita por especialistas | Curadoria de cor feita pelo time tone |
| "M é a melhor opção" + "também serve" + carrinho no modal | Tom + porquê + Confiança + até 2 alternativas + carrinho no Widget |
| Selo inline com perfil | Selo inline |
| Hit = lookup 200 | Recomendação cobrada = Recomendação entregue |
| Devoluções por CSV/API (pequeno/grande) | Devoluções por tom (mais claro/mais escuro/subtom) + Pergunta de acerto |
| Usou vs não usou | Grupo de controle por Visitante (Uplift real) |
| Cookie first-party por loja | Igual (+ id da cliente logada) |
| Cart checker | Fora do MVP |

Fontes: https://docs.sizebay.com/master.md · https://docs.sizebay.com/size-and-fit-implementation/service-implementation-script.md · https://docs.sizebay.com/size-and-fit-implementation/service-implementation-api.md · https://docs.sizebay.com/size-and-fit-data-integration/product-integration-xml-feed.md · https://docs.sizebay.com/size-and-fit-implementation/v4-custom-implantation-events.md · https://docs.sizebay.com/size-and-fit-data-integration/return-data-integration-api.md · https://developers.vtex.com/docs/apps/sizebay.sizebay · https://apps.shopify.com/sizebay · https://www.nuvemshop.com.br/loja-aplicativos-nuvem/provador-virtual-sizebay · https://startupi.com.br/audaces-anuncia-aquisicao-sizebay/ · https://startupi.com.br/provador-virtual-cresce-mais-de-40-na-europa-com-tecnologia-made-in-brazil/ · https://static.sizebay.technology/1039/config_v4.json
