# Especificação do MVP: tone, o "Sizebay para base"

Status: aprovada no planejamento de 02/12/2026 (decisões em `docs/decisoes.md`). Vocabulário em `CONTEXT.md`: os termos com inicial maiúscula (Loja, Linha, Tom, Âncora, Recomendação…) têm o sentido de lá.

## 1. Problema

Base é a maquiagem mais difícil de comprar online: quem erra o Tom troca, devolve ou desiste. As marcas DTC brasileiras vendem Linhas de 12 a 50 Tons com fotos de swatch e, no máximo, um guia estático. Ninguém no Brasil oferece às lojas um recomendador de Tom entre marcas (`docs/pesquisa/concorrentes.md`).

## 2. Proposta

Um Botão "Descubra seu tom" na página de produto da Loja. A Cliente diz qual base já usa (Âncora) ou responde um Quiz curto em palavras; a tone devolve o Tom daquela Linha, com o porquê, e ela adiciona ao carrinho dali. A Loja acompanha no painel o Uplift medido contra um Grupo de controle, os Tons mais pedidos e de quais marcas vêm suas clientes. Instalação e catálogo são feitos pelo time tone.

## 3. Quem usa

- **Cliente** (mobile primeiro): compra base na loja de uma marca; nem sempre conhece a marca.
- **Lojista** (marca DTC, quase sempre Shopify): quer converter mais e trocar menos.
- **Admin tone**: faz Onboarding e Curadoria de cor.

## 4. Fora do MVP

Foto/selfie e try-on; escala de tom de pele em qualquer tela; outras categorias além de base (o modelo já é genérico); multimarcas e VTEX IO; perfil entre lojas e conta tone; LLM em tempo real; revisão de catálogo pela marca; alerta de dois Tons no carrinho; e-mail pós-compra ou link no e-mail da Loja; Pergunta de acerto para quem comprou sem Recomendação; self-service de cadastro; data fixa.

## 5. Requisitos funcionais

### F1. Instalação e carregamento

- **RF-101** Script por Loja servido pela CDN tone (`<script async src=".../l/{loja}.js">`), gerado a partir da configuração da Loja. Funciona em qualquer plataforma.
- **RF-102** App Shopify não listado (distribuição custom): instalação por OAuth, app embed que carrega o loader em todas as páginas, app block opcional para posicionar o Botão no PDP, escopos `read_products` e `read_orders` (mais `read_fulfillments` para a Pergunta de acerto).
- **RF-103** O loader identifica PDP de base com Linha mapeada (produto → Linha, Variante → Tom). Em PDP sem mapeamento, não faz nada.
- **RF-104** O Botão aparece no seletor configurado ou, sem configuração, logo após o seletor de variante/botão de compra, com espaço reservado (sem deslocar layout).
- **RF-105** Sorteio do Grupo de controle por hash estável do id de Visitante (padrão 15%, por Loja). Visitante do grupo não vê Botão, Selo inline nem Pergunta de acerto, mas seus eventos e pedidos são registrados com o grupo.
- **RF-106** Eventos para a página da Loja por `postMessage` e `dataLayer` (`tone:botao_visto`, `tone:widget_aberto`, `tone:recomendacao`, `tone:carrinho`, `tone:pedido`), para o GA da Loja.

### F2. Widget: Âncora e Quiz

- **RF-201** Primeiro passo: uma frase de consentimento explícito (G26) com link para a política; sem aceitar, a Cliente segue sem Perfil salvo (a Recomendação ainda acontece, mas nada é guardado).
- **RF-202** Âncora: busca com autocompletar por marca → Linha → Tom sobre a Biblioteca de âncoras + a Linha da própria Loja; mostra o swatch do Tom quando houver.
- **RF-203** "Não achei a minha" ou "Não uso base" leva ao Quiz.
- **RF-204** Quiz em palavras, no máximo 5 perguntas, cada uma com "não sei": reação ao sol, veias/joias que favorecem (Subtom), tipo de pele, como bases costumam ficar ("claras", "escuras", "alaranjadas", "acinzentadas"), cobertura preferida. Nunca mostra escala, foto ou cor de pele.
- **RF-205** Tela de cálculo curta (≤ 1 s percebido).
- **RF-206** Widget em iframe: modal central no desktop, gaveta inferior no mobile; tema da Loja (cores, fonte, raio, textos) e selo "por tone".

### F3. Recomendação

- **RF-301** Com Âncora: Tom da Linha atual mais próximo em cor (ΔE2000 sobre a Cor de referência corrigida) com Subtom compatível; Confiança a partir da distância, da confiança das Cores de referência e da compatibilidade de Subtom.
- **RF-302** Com Quiz: os 2 Tons mais prováveis, Confiança baixa.
- **RF-303** Sem tom: quando nada na Linha fica dentro do limite, dizer isso com clareza ("esta base não tem um tom para você") e, se houver, sugerir outra Linha da Loja.
- **RF-304** Resultado: Tom (nome, código, swatch), porquê em uma frase de template ("baseado na sua Fit Me 220, que é um pouco mais quente"), Confiança, até 2 alternativas ("também pode servir", com o motivo: "se você prefere mais claro").
- **RF-305** Tom recomendado sem estoque: mostrar como recomendado com aviso "sem estoque agora" e registrar ruptura; nunca trocar por outro Tom em silêncio.
- **RF-306** Botão "Adicionar ao carrinho" no Widget com a Variante certa; grava os atributos de carrinho `_tone_vid` e `_tone_rec` (Shopify `/cart/update.js`; outras plataformas por adaptador).
- **RF-307** Cada Recomendação entregue gera uma Recomendação cobrada (uma por Linha por Perfil por dia, para não cobrar recarregamento).

### F4. Perfil e Selo inline

- **RF-401** Perfil por Loja: id de Visitante em cookie first-party + localStorage no domínio da Loja; ligado ao id da cliente logada quando o loader conseguir lê-lo (app embed expõe `customer.id`).
- **RF-402** Guarda só Âncora (Linha + Tom) e respostas do Quiz, mais as correções vindas de Perguntas de acerto. Nunca um rótulo de cor de pele. Retenção de 180 dias desde o último uso.
- **RF-403** Com Perfil, todo PDP de Linha mapeada mostra o Selo inline "Seu tom nesta base: {Tom}" (calculado na hora), que abre o Widget já no resultado.
- **RF-404** "Refazer" e "Apagar meus dados" no Widget.

### F5. Pedido e atribuição

- **RF-501** Shopify: webhook `orders/create` lê `note_attributes` (`_tone_vid`, `_tone_rec`), itens, customer id; grava Pedido e marca Pedido atribuído quando contém a Variante recomendada.
- **RF-502** Só script: `window.tone.ordered({orderId, items:[{sku|variantId, qty, price}], currency})` na página de obrigado.
- **RF-503** Pedido de Visitante do Grupo de controle é registrado com o grupo, para o Uplift.
- **RF-504** Webhooks `fulfillments/create|update` guardam a data de "entregue" quando o rastreio informar.

### F6. Pergunta de acerto

- **RF-601** Elegível: Pedido atribuído com a Variante recomendada; a partir de 5 dias após "entregue", ou 10 dias após o pedido sem rastreio; até 60 dias após o pedido.
- **RF-602** Reconhecimento na volta: id de Visitante (cookie/localStorage) ou id da cliente logada casado com o Pedido.
- **RF-603** Cartão discreto no canto inferior, em qualquer página da Loja, nunca modal, sem bloquear navegação; foto da base + "Como ficou a {Linha} no tom {Tom}?".
- **RF-604** Respostas de um toque: Ficou certo / Mais clara que minha pele / Mais escura que minha pele / Subtom estranho (amarelado, rosado, acinzentado) / Ainda não usei.
- **RF-605** No máximo 2 exibições por Pedido; fechar encerra; "Ainda não usei" reabre em 7 dias (dentro da janela).
- **RF-606** A resposta corrige o Perfil (ex.: "mais clara" desloca a estimativa para mais escuro), entra como evidência para a relação Âncora→Tom e conta no Acerto de tom.

### F7. Devoluções por tom

- **RF-701** API autenticada por Loja (`POST /v1/devolucoes`) e upload de CSV no painel: pedido, Variante, motivo (`mais_claro`, `mais_escuro`, `subtom`, `outro`), data.
- **RF-702** Deduplicação com a Pergunta de acerto do mesmo Pedido + Variante (a Devolução prevalece).

### F8. Painel do Lojista

- **RF-801** Login por e-mail (Supabase Auth); Lojista vê só a própria Loja; convite de equipe.
- **RF-802** **Resultados**: Visitantes expostos, aberturas do Widget, Recomendações, adicionar ao carrinho, Pedidos atribuídos, receita; conversão e receita por Visitante, tone vs Grupo de controle, com Uplift e intervalo de confiança (e aviso de amostra insuficiente); Acerto de tom.
- **RF-803** **Tons e âncoras**: Tons mais recomendados por Linha; Recomendações de Tom sem estoque (ruptura); marcas e Linhas mais citadas como Âncora; fração de Sem tom.
- **RF-804** **Aparência e instalação**: cores, fonte, raio, textos do Botão e posição, com prévia ao vivo; status da instalação (último carregamento visto, PDPs com Botão); equipe; consumo da Faixa no mês.
- **RF-805** Células com menos de 20 Clientes não mostram número (só "amostra pequena").

### F9. Ferramenta do Admin tone (dentro do painel)

- **RF-901** Lista de todas as Lojas, criação de Loja, configuração do script (seletores, % do Grupo de controle, Faixa).
- **RF-902** Importação de catálogo da Loja (Shopify Admin API ou `products.json`; feed XML Google para outras) e mapeamento produto→Linha, Variante→Tom.
- **RF-903** Curadoria de cor: para cada Tom, Cor de referência extraída do swatch (com prévia da imagem e da área amostrada), Profundidade, Subtom, confiança, origem; alerta quando L* não acompanha a Profundidade.
- **RF-904** Biblioteca de âncoras: as mesmas telas para Linhas de outras marcas (sem Loja), com EAN.

## 6. Requisitos não funcionais

| # | Requisito | Critério |
|---|---|---|
| RNF-01 | Desempenho da Loja | Loader ≤ 15 KB gzip, assíncrono, depois do conteúdo; espaço reservado (CLS zero); Widget carregado só ao abrir |
| RNF-02 | Latência | Recomendação p95 ≤ 300 ms no servidor; Widget abre em ≤ 1 s em 4G |
| RNF-03 | Falha segura | Qualquer erro ou timeout (> 2 s) esconde Botão e Selo; a Loja segue igual |
| RNF-04 | Disponibilidade | 99,5% mensal no Piloto, alerta de queda |
| RNF-05 | Escala do Piloto | 10 Lojas, 200 mil Visitantes/mês, 2 mil Tons |
| RNF-06 | Custo | Custo de execução por Recomendação ≈ 0 (sem LLM no caminho); teto de gasto de infra com alerta |
| RNF-07 | LGPD: papéis | Loja controladora, tone operadora (contrato + DPA) |
| RNF-08 | LGPD: dado sensível | Consentimento explícito antes de guardar Perfil; minimização (RF-402); parecer jurídico antes do 1º Piloto |
| RNF-09 | LGPD: direitos | Apagar pelo Widget; webhooks GDPR da Shopify (`customers/data_request`, `customers/redact`, `shop/redact`); agregados com mínimo 20 por célula |
| RNF-10 | Segurança | Escopos mínimos; tokens da Shopify criptografados; isolamento por Loja no banco; HMAC nos webhooks; CORS por domínio da Loja; limite de requisições |
| RNF-11 | Qualidade da Recomendação | Conjunto fixo de casos (≥ 50) com resultado esperado, rodado no CI; Acerto de tom acompanhado por Loja |
| RNF-12 | Acessibilidade | WCAG 2.2 AA; alvos ≥ 44 px; leitor de tela no Widget e no cartão |
| RNF-13 | Mobile primeiro | Desenhado a partir de 360 px; testado em Safari iOS e Chrome Android |
| RNF-14 | Compatibilidade | Temas Shopify OS 2.0; WooCommerce via script; Safari com ITP |
| RNF-15 | Observabilidade | Sentry (API, loader, Widget, painel) e PostHog; logs por Loja |
| RNF-16 | Idioma | PT-BR, tom de "amiga que entende", sem jargão; nunca promessa médica |

## 7. Métricas de sucesso

- Instalação: Loja no ar em ≤ 7 dias úteis depois do catálogo recebido.
- Uso: ≥ 8% dos Visitantes expostos em PDP de base abrem o Widget; ≥ 70% de quem abre recebe Recomendação.
- Efeito: Uplift de conversão em PDP de base positivo e com intervalo de confiança acima de zero ao fim do Piloto.
- Qualidade: Acerto de tom ≥ 80%; Sem tom ≤ 10%.
- Negócio: 1ª Loja convertida de Piloto em Faixa paga.

## 8. Dependências humanas

Conta Shopify Partners e loja de desenvolvimento; subdomínios; parecer jurídico; 1ª marca-alvo (Vivian); valores das Faixas.
