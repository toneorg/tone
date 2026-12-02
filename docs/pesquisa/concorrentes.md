# Concorrentes e mercado de "descobrir o tom de base"

Levantamento de 02/12/2026. **[V]** = confirmado em página primária ou curl; **[S]** = imprensa/secundária; **[I]** = inferência.

## Global

**Selfie / câmera com IA, vendido B2B**
- **Perfect Corp / YouCam** [V]: câmera detecta luz, distância e ângulo → profundidade + subtom; base de "89.969 tons"; try-on AR. Módulo web, SDK mobile, API por créditos. Preço enterprise sob consulta. Clientes: Estée Lauder, Clinique, MAC, Tarte; na América Latina Avon México e Belcorp. Nenhuma marca BR encontrada. https://www.perfectcorp.com/business/products/ai-shade-finder
- **L'Oréal ModiFace** [S]: das marcas L'Oréal; não é opção aberta.
- **Revieve** [V/S]: "AI Foundation Matching" por selfie para PDP/app/quiosque, com enriquecimento de catálogo feito por eles e portal para o lojista ajustar regras. https://www.revieve.com/platform/makeup/ai-foundation-matching
- **Inference Beauty** [S]: scan + mapeamento entre marcas (140–150k SKUs).
- **IlluminateAI** [S]: várias selfies variando a luz da tela para subtrair a luz ambiente (e.l.f., Clarins).
- **Banuba TINT** [S]: SDK de try-on AR, com página em português.

**Por produto de referência (entre marcas)**
- **Findation** [V]: a cliente informa bases que já usa; algoritmo crowdsourced + laboratório com espectrofotômetro. 1.549 marcas, 108k tons. Uma linha de JS no PDP ou API, cobrança por recomendações/mês, sem preços públicos. Fraqueza: não ajuda quem nunca usou base. É o modelo mais próximo do "Sizebay para base". https://findation.com/merchant/new
- **Apps Shopify (piso de preço SMB)** [V]:
  - Match My Makeup (Austrália): referência ou quiz de 5 perguntas, try-on; a partir de US$200/mês + comissão. https://apps.shopify.com/shade-finder-virtual-try-on
  - Skintone Shade Finder (Índia, nov/2026): referência (100+ marcas) ou câmera; R$273/mês (2,5k matches), R$1.108 (25k), R$2.222 (ilimitado). https://apps.shopify.com/skintone-shade-finder
  - Octane AI: quizzes.

**Feitos em casa por varejo/marca**: Sephora Color iQ (aparelho na loja, código tipo 1Y13), Ulta GLAMlab (visão computacional + "Shade-to-Shade Finder"), Fenty (selfie só no mobile), Mary Kay, FitSkin (acessório de iPhone), MatchCo → bareMinerals MADE-2-FIT.

## Brasil

- **Boca Rosa** (Shopify) [V]: "Provador Virtual" em iframe no PDP de base + assistente "Rosa" (Cloud Humans) que sugere tom. O mais avançado encontrado.
- **Vizzela** (Shopify) [V]: "Descubra seu Tom" é um guia estático; aviso de try-on com classe `tint-disclaimer` (provável Banuba TINT [I]).
- **Grupo Boticário** [S]: "Meu Botik" (diagnóstico de pele por visão computacional em ~4 mil lojas); próximo passo declarado é "maquiagem adequada ao tom de pele". **Risco de concorrente interno.**
- **Natura/Avon** [S]: análise de pele por selfie + AR.
- Sem shade finder encontrado: Sephora BR, Época, Amobeleza, Océane, Mari Maria, Dailus, Ruby Rose, Avon BR (homepage). Beleza na Web, Boticário, Natura, Eudora, QDB, Vult, Drogasil bloquearam o acesso automatizado (403).
- Startups BR: nenhuma fazendo matching entre marcas online [I]. Adjacentes: ColoriZe (sensor, base própria), Beyoung Skin ID, Nude.

**Lacuna [I]:** ninguém no Brasil vende matcher de base entre marcas para várias lojas.

## Plataformas

- Participação (ECDB 2023): VTEX 25,7%, Magento 9,1%, Tray 4,6%, Shopify 4,0%, Wake 3,1%. Nuvemshop: 180k+ lojas.
- Detectado por curl [V]: Época, Amobeleza, Océane = VTEX; Sephora BR, Avon BR = Salesforce Commerce Cloud; **Mari Maria, Vizzela, Dailus, Boca Rosa = Shopify**; Payot, Bruna Tavares = WordPress/Woo.
- Leitura [I]: marcas DTC de influenciadoras = Shopify (app); multimarcas = VTEX/SFCC (app VTEX IO + tag). Script genérico é necessário de qualquer forma.

## Números de mercado (direcionais)

- E-commerce = 12,7% de beleza e cuidados pessoais no Brasil em 2025 (11,4% em 2024) [S].
- Devolução de base/corretivo ~23% vs 15,7% da maquiagem em geral, atribuída a tom errado (blog Eightx, sem metodologia) [S].
- 81% dizem que base é a maquiagem mais difícil de comprar online; 40% jogaram fora itens de cor errada (WUNDER2, Reino Unido, 2021) [S].
- **Não existe número brasileiro** de devolução ou abandono por tom errado: o Piloto precisa produzir o nosso.
