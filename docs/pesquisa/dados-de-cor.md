# Dados de cor de bases: o que existe e o que construir

Pesquisa de 02/12/2026, pedida pelo Gabriel ("pesquise a fundo se já não existem dados de colorimetria de bases na Internet"). **[V]** = verificado; **[I]** = inferido.

## Veredito

- **Pronto para usar:** só os datasets do The Pudding, com hex tirado de imagem de swatch (não medido), de marcas americanas/globais (2018 e 2021). Servem para testar o motor e como conferência para MAC, Maybelline, Revlon, Estée Lauder, Lancôme.
- **Não existe:** colorimetria (Lab medido) pública de nenhuma Linha brasileira, nem dataset acadêmico brasileiro.
- **A construir:** inventário (Época + lojas Shopify das marcas), extração de cor da imagem, normalização de códigos de Tom. Calibração física adiada (ADR 0004).
- **Esforço [I]:** ~1 semana para inventário + cor por imagem de ~30 Linhas (600–800 Tons). Calibração física seria +1–2 semanas e R$3–8k (amostras + Nix).

## Datasets públicos

- **The Pudding `makeup-shades/shades.csv`** [V]: 625 linhas; colunas `brand, brand_short, product, product_short, hex, H, S, V, L, group`; bases líquidas de 2018 de best-sellers dos EUA, Nigéria, Japão e Índia (Fit Me 40 tons, Studio Fix 42, Double Wear 42, Fenty, Infallible, ColorStay…). https://github.com/the-pudding/data/tree/master/makeup-shades
- **The Pudding `foundation-names/allShades.csv`** [V]: 6.816 linhas, 107 marcas, 328 produtos; colunas `brand, product, url, description, imgSrc, imgAlt, name, specific, colorspace, hex, hue, sat, lightness`; Sephora US e Ulta (jan/2021); scrapers Playwright reaproveitáveis. https://github.com/the-pudding/data/tree/master/foundation-names
- Kaggle "makeup-shades-dataset" é cópia do primeiro.

## Literatura

- Sci. Rep. 2025, descoloração de base em 32 tons de 4 marcas globais com espectrofotômetro; tabela por tom não confirmada como pública. https://www.nature.com/articles/s41598-025-18770-9
- Yan et al. 2021 (Color Res. & Appl.), IFSCC 2022 (paleta a partir de dados de pele), estudo SCC (sebo é a principal causa de escurecimento).
- Nada brasileiro medindo bases nacionais (o mais próximo: dissertação UNESP 2023 sobre formulação).
- Referências de pele (não de base): Pantone SkinTone (pago), Sephora Color iQ (proprietário), Monk Skin Tone (10 valores, CC-BY 4.0; usar os de skintone.google).
- Findation e Nix não publicam base de dados.

## O que as lojas publicam

| Loja | Plataforma | Linha | Tons | Código | Imagem por Tom |
|---|---|---|---|---|---|
| vizzela.com.br | Shopify | Fix, Satin, Matte | 18 cada | "Cor 01"… | sim, por variante |
| marimariamakeup.com | Shopify | Cover Up / Hype Up / Velvet Skin | 41 / 16 / 11 | MM01N, MM02R, MM04A… | 41/41 |
| bocarosa.com.br | Shopify | Base Líquida | 50 | "01 - Magnólia"… | sim |
| dailus.com.br | Shopify | Cover Fix / Ultra Cobertura | D1–D12 | profundidade só | cada Tom é um produto |
| Océane | VTEX | Skin Foundation | ~11 | 210L, 400M | sim (+ "carômetro") |
| Época Cosméticos | VTEX | várias | — | campo `cor sku` + **EAN** | 4 imagens `_textura` por SKU |

- Nenhuma publica hex. `/products.json` (Shopify) e `/api/catalog_system/pub/products/search` (VTEX) funcionam. Ruby Rose, Vult e Beleza na Web bloqueiam acesso automatizado.
- **EAN** é a chave para juntar o mesmo Tom entre varejistas.

## Candidatas a Biblioteca de âncoras (~30)

Fonte: API da Época ordenada por mais vendidos [V] + Amazon BR e Beleza na Web [I]. Entre parênteses, nº de Tons.

1. MAC Studio Fix Fluid (~47) · 2. Eudora Niina Secrets Hidra Glow (17) · 3. Dior Forever (17) · 4. Guerlain Terracotta Le Teint (30) · 5. Catharine Hill × Pri Lessa Angel Wings (10) · 6. Payot Matte Alta Cobertura (9) · 7. Lancôme Teint Idole (38) · 8. Boca Rosa Base Líquida Matte (50) · 9. Estée Lauder Double Wear (30) · 10. Shiseido Synchro Skin (19) · 11. Océane Skin Foundation (11) · 12. Boca Rosa Stick (50) · 13. Fran by Franciny Ehlke (12) · 14. Bruna Tavares BT Skin (~16) · 15. Too Faced Born This Way (20) · 16. Vizzela Fix (18) · 17. Vizzela Satin (18) · 18. Mari Maria Velvet Skin (16) · 19. Bruna Tavares BT Air Skin (30) · 20. Bauny Be Easy (12) · 21. Dailus Cover Fix (12) · 22. Mari Maria Cover Up (41) · 23. Maybelline SuperStay Active Wear (14) · 24. Vult Iconic Matte (20) · 25. Mari Maria Hype Up (11–16) · 26. Tirtir Mask Fit Cushion (29) · 27. Maybelline Fit Me Matte (15) · 28. Dailus Ultra Cobertura (12) · 29. Ruby Kisses Super Fixo (14) · 30. Revlon ColorStay.

Reservas: Ruby Rose Feels (~21), Eudora Glam Skin Perfection, Avon Power Stay, Natura Una, Boticário Make B., Quem Disse Berenice.

## Convenções de código de Tom

| Marca | Padrão | Leitura |
|---|---|---|
| Vult | número + F/N/Q (110F, 225N, 270Q) | F frio, N neutro, Q quente [I] |
| Mari Maria | MM + número + letra | N neutro, R rosado, A amarelado, V quente-avermelhado; O indefinido [I] |
| Bruna Tavares | L10, F10–F60… | letras agrupam faixas de profundidade [I] |
| Dailus | D1–D12 | só profundidade |
| Eudora | 00–100 | só profundidade |
| Boca Rosa | 01–50 + nome | só profundidade [I] |
| Océane | número + L/M/F | L clara, M média; F a confirmar |
| Ruby Rose Feels | nome + número | [I] |

Mapa de Subtom proposto: F/R/C → frio; N → neutro; Q/A/W/V → quente; oliva só por curadoria.

## Método de construção do catálogo

1. **Inventário**: SKU, EAN, nome do Tom e URLs de imagem de `products.json` (lojas Shopify) e da API VTEX da Época (cobre ~25 das 30). EAN como chave.
2. **Cor por imagem**: baixar o swatch (Época `_textura` ou imagem da variante); balanço de branco pelo fundo branco/cinza; segmentar o swatch; mediana robusta descartando brilho e sombra; sRGB (D65) → CIELAB; comparar com ΔE2000. Guardar confiança por Tom e marcar suspeitos quando L* não cai conforme a profundidade da Linha.
3. **Correção**: o hex publicado fica ~9 L* mais claro que a base aplicada (teste em `~/provador-base-testes`); a base escurece nas primeiras horas (sebo, oxidação). Tratar a cor por imagem como confiável só a ΔE 3–6.
4. **Normalizar códigos**: (profundidade 0–1 dentro da Linha, Subtom).
5. **Aprender com uso**: Âncora + Tom comprado/mantido (Pergunta de acerto positiva) e Devolução por tom (negativa) viram evidência de equivalência, como no Findation.
6. **(Adiado)** Calibração física: 50–100 Tons medidos em cartela Leneta com Nix Mini/Pro, ajuste por marca de "Lab da imagem → Lab medido".
