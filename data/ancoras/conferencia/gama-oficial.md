# Conferência com a gama oficial da marca (issue #12)

Conferência de 04/12/2026: os códigos de cada Linha comparados com a lista que a **loja da própria marca** publica. Shopify (`/products.json` ou `/products/<handle>.js`, que listam as variantes, esgotadas inclusive) ou VTEX (`/api/catalog_system/pub/products/search`). Varejista não conta como gama oficial.

"Conferida" quer dizer que todos os Tons da lista da marca estão no índice. Uma loja da marca pode deixar de listar um Tom fora de linha, então o índice ter um Tom a mais não é erro: o Tom fica, porque um Perfil pode citá-lo.

## Conferidas (13)

| Linha | Marca lista | Índice | Diferença | Fonte |
|---|---|---|---|---|
| Boca Rosa Base Líquida Matte | 50 | 50 | — | bocarosa.com.br, produto "Base Líquida" |
| Boca Rosa Stick Pele | 50 | 50 | — | bocarosa.com.br, "Stick Pele Multifuncional" |
| Vizzela Fix | 18 | 18 | — | vizzela.com.br, "Base Líquida FIX" |
| Vizzela Satin | 18 | 18 | — | vizzela.com.br, "Base Líquida SATIN" |
| Mari Maria Cover Up | 41 | 41 | — | marimariamakeup.com, `mm-base-cover-up-mari-maria-makeup` |
| Mari Maria Hype Up | 11 | 11 | — (os 5 corretivos de cor do mesmo produto ficam fora) | marimariamakeup.com, `mm-base-hype-up-new-color` |
| Océane Skin Foundation | 11 | 11 | — | oceane.com.br (VTEX) |
| Payot Matte Alta Cobertura | 9 | 9 | — | payot.com.br, "Base Matte Chérie" |
| Catharine Hill Angel Wings Alta Cobertura | 21 | **21** | 11 meios-tons coletados nesta conferência (A0, A0.5, A3.5…A10.5, A11) | catharinehill.com.br (VTEX), agora a primeira fonte da Linha |
| Fran Base Matte | 11 | 12 | a marca não lista E-03 | franbyfr.com.br |
| Dailus Ultra Cobertura | 11 | 12 | a marca não lista D1 | dailus.com.br (um produto por Tom) |
| Bauny Be Easy | 11 | 12 | a marca não lista 110 | bauny.com.br (VTEX) |
| Ruby Kisses Super Fixo | 14 (+2) | 14 | o produto principal confere; **um segundo produto da marca traz Avelã e Canela**, ainda não coletados | kissnewyork.com.br (VTEX) |

## Não conferidas (16)

| Linha | Motivo |
|---|---|
| Bruna Tavares BT Air Skin, BT Skin | brunatavares.com.br é um site sem loja; os outros domínios não respondem |
| Vult Iconic Matte, Eudora Niina Secrets Hidra Glow | vult.com.br e eudora.com.br (Grupo Boticário) respondem 403 a robôs |
| Dailus Cover Fix | a loja da marca só vende a Linha em kits |
| Maybelline Fit Me Matte, SuperStay Active Wear | maybelline.com.br monta os Tons no navegador; o HTML não tem a lista |
| Revlon ColorStay | revlon.com.br não responde (ECONNRESET) |
| MAC, Estée Lauder, Lancôme, Dior, Guerlain, Too Faced | os sites BR respondem 403 a robôs |
| Shiseido Synchro Skin Radiant Lifting | shiseido.com.br responde, mas não tem a página da base |
| TIRTIR Mask Fit Red Cushion | **Lista oficial lida em 04/12/2026 (tirtir.global, `/products/mask-fit-red-cushion.js`): 40 Tons.** O índice tem 29 e faltam 11: 10C Shell, 13C Fair, 13W Cream, 22C Peach Beige, 22W Sheer Beige, 29C Taupe Beige, 33C Hazel, 34C Amber, 45N Saddle Brown, 45W Chestnut, 55N Espresso. A loja da marca já é a 1ª fonte da Linha, mas o importador recebe 429 desta máquina: coletar quando o limite passar (`pnpm ancoras:coletar --so tirtir-mask-fit-red-cushion`) |

Nenhuma recusa foi contornada: o importador respeita `robots.txt` e 429. Para as Linhas que faltam conferir, a lista oficial precisa ser lida à mão no site da marca (ou com permissão dela), com a data e a URL registradas aqui.

## Também fica de fora

- **Mari Maria Velvet Skin** (11 Tons na loja da marca, lista lida em 04/12/2026: Baunilha, Bege Claro 1, Bege Claro 2, Nude, Bege Médio, Amêndoa, Caramelo, Bege Escuro, Canela, Chocolate, Cacau): o importador ainda recebe 429 desta máquina. Com ela, o índice passaria a 30 Linhas.
