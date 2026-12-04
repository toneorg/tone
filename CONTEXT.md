# tone

A tone recomenda o tom certo de base para quem compra maquiagem online. Ela fica dentro da página de produto da loja da marca, e o lojista acompanha os resultados num painel. É o "Sizebay para base".

## Language

### Quem participa

**Loja**:
A loja online de uma marca de maquiagem que contrata a tone. É a unidade de conta, de configuração e de cobrança.
_Avoid_: Tenant, cliente (para a loja), conta

**Lojista**:
A pessoa da marca que usa o painel da Loja.
_Avoid_: Usuário, admin, merchant

**Cliente**:
A pessoa que compra base na Loja e usa a tone. Nos textos, "ela".
_Avoid_: Usuária, consumidora, shopper, visitante (quando já interagiu)

**Visitante**:
Quem navega na Loja, tenha ou não aberto a tone. É a unidade do sorteio do Grupo de controle.
_Avoid_: Sessão, usuário

**Admin tone**:
Pessoa do time tone que faz Onboarding e Curadoria de cor para qualquer Loja.
_Avoid_: Superusuário, operador

### Catálogo

**Linha**:
Um produto de base de uma marca, com todos os seus Tons (ex.: Fit Me Matte, Cover Up).
_Avoid_: Produto (quando se fala da base como um todo), coleção, família

**Tom**:
Uma cor específica dentro de uma Linha, com código, nome, profundidade, subtom e cor de referência.
_Avoid_: Cor, shade, variante, nuance

**Variante**:
O item vendável da Loja que corresponde a um Tom (o SKU com estoque e preço).
_Avoid_: SKU (na conversa de produto), opção

**Plataforma**:
O sistema de e-commerce em que roda uma Loja ou um varejista de onde a tone importa Linhas: `shopify` ou `vtex`. Decide como o catálogo é lido.
_Avoid_: Stack, provedor, canal

**Subtom**:
A família de pigmento por baixo da profundidade: frio, neutro, quente ou oliva.
_Avoid_: Undertone, temperatura

**Profundidade**:
O quão clara ou escura é uma cor de base, numa ordem dentro da Linha.
_Avoid_: Tom de pele, nível, escala

**Cor de referência**:
A cor que a tone guarda para um Tom, com sua origem e confiança. No MVP vem do swatch publicado.
_Avoid_: Hex (como conceito), cor real

**Biblioteca de âncoras**:
O conjunto de Linhas de outras marcas, curadas pela tone, que a Cliente pode citar como Âncora.
_Avoid_: Tabela de equivalência, banco de marcas

**Curadoria de cor**:
O trabalho do Admin tone de definir Cor de referência, Subtom e Profundidade de cada Tom.
_Avoid_: Calibração (reservado para medição física), cadastro

**Onboarding**:
A preparação de uma Loja pelo time tone até o botão estar no ar: catálogo, Curadoria de cor, aparência e instalação.
_Avoid_: Implantação, setup

### Recomendação

**Âncora**:
Uma base que a Cliente já usa e de que gosta, dita como Linha + Tom. É o ponto de partida preferido da Recomendação.
_Avoid_: Referência, base atual, produto de comparação

**Quiz**:
As perguntas em palavras que estimam o Tom quando a Cliente não tem Âncora. Nunca mostra escala de tom de pele.
_Avoid_: Questionário, diagnóstico, teste de pele

**Perfil**:
O que a tone lembra de uma Cliente numa Loja: Âncora e respostas do Quiz, corrigidos pelas Perguntas de acerto. Existe só dentro de uma Loja.
_Avoid_: Conta, cadastro, perfil de pele

**Recomendação**:
O Tom indicado para a Cliente numa Linha da Loja, com o porquê, a Confiança e até duas alternativas.
_Avoid_: Veredito, match, sugestão, resultado

**Confiança**:
O quão segura a tone está de uma Recomendação: alta, média ou baixa. Com baixa, a Recomendação mostra dois Tons.
_Avoid_: Score, probabilidade

**Sem tom**:
O resultado quando nenhum Tom da Linha serve à Cliente. A tone diz isso em vez de forçar um Tom.
_Avoid_: Erro, sem match

**Selo inline**:
A frase na página de produto que mostra o Tom recomendado ("Seu tom nesta base: 230") para quem já tem Perfil.
_Avoid_: Badge, etiqueta

**Botão**:
O ponto de entrada da tone na página de produto: "Descubra seu tom".
_Avoid_: Widget (para o botão), CTA, provador

**Widget**:
A janela que abre a partir do Botão, onde acontecem Âncora ou Quiz e a Recomendação.
_Avoid_: Modal, jornada, provador virtual

### Medição

**Grupo de controle**:
A fração fixa de Visitantes da Loja que não vê o Botão nem o Selo inline, para medir o efeito da tone.
_Avoid_: Holdout (na conversa com o lojista), grupo B

**Uplift**:
A diferença de conversão ou receita entre quem pode ver a tone e o Grupo de controle, com intervalo de confiança.
_Avoid_: Ganho, lift, aumento de vendas

**Pedido atribuído**:
Um pedido que contém uma Variante recomendada para aquela Cliente.
_Avoid_: Venda da tone, conversão (sozinho)

**Pergunta de acerto**:
O cartão que, depois da entrega, pergunta à Cliente como ficou o Tom que ela comprou por Recomendação.
_Avoid_: Pesquisa pós-compra, NPS, feedback (sozinho)

**Devolução por tom**:
Uma troca ou devolução que a Loja informa com motivo de tom: mais claro, mais escuro ou subtom.
_Avoid_: Return, troca (sem motivo)

**Solicitação de dados**:
O que a tone guarda de uma Cliente numa Loja, montado quando a Loja pede (na Shopify, `customers/data_request`), para o Admin tone ou o Lojista entregar a ela. Vence em 30 dias.
_Avoid_: Pedido de dados (Pedido é compra), exportação, relatório da cliente

**Acerto de tom**:
A fração de Pedidos atribuídos em que o Tom ficou certo, somando Perguntas de acerto e Devoluções por tom sem contar o mesmo pedido duas vezes.
_Avoid_: Precisão, acurácia, satisfação

### Negócio

**Faixa**:
O plano mensal da Loja, definido por um teto de Recomendações cobradas no mês.
_Avoid_: Tier, pacote

**Recomendação cobrada**:
Uma Recomendação entregue à Cliente no Widget. É a unidade que consome a Faixa.
_Avoid_: Hit, uso, sessão

**Piloto**:
Os primeiros 30 dias de uma Loja, sem custo, com o resultado medido pelo Grupo de controle.
_Avoid_: Trial, teste grátis
