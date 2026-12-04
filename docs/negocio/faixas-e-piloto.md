# Faixas e proposta do Piloto (issue #37)

Decisão G35 (04/12/2026), tomada por delegação do Gabriel ("nada precisa depender de mim"). Valores de lançamento: revisar depois das 3 primeiras conversas com marcas (#5).

## Referências (docs/pesquisa/concorrentes.md)

- Skintone Shade Finder (app Shopify): R$ 273/mês (2,5 mil), R$ 1.108 (25 mil), R$ 2.222 (ilimitado).
- Match My Makeup: a partir de US$ 200/mês mais comissão.
- Findation e Perfect Corp: sob consulta (enterprise).

A tone cobra mensalidade fixa por Faixa de Recomendações cobradas, sem comissão (G17). A comissão exige atribuição contestável, e a Faixa é previsível para a marca.

## Faixas

| Faixa | Recomendações cobradas/mês | Preço/mês | Para quem |
|---|---|---|---|
| `essencial` | até 2.000 | **R$ 390** | marca DTC pequena, 1–2 Linhas |
| `crescimento` | até 10.000 | **R$ 990** | marca DTC média, várias Linhas |
| `escala` | até 40.000 | **R$ 2.490** | marca grande ou várias lojas |
| sob consulta | acima de 40.000 | negociado | — |

- **O que é cobrado:** uma Recomendação que mostrou um Tom à Cliente (\`cobrada = true\`). Sem tom, erro e Grupo de controle não contam.
- **Passou do teto:** o Botão **continua** no ar até o fim do mês e o painel avisa. Se passar dois meses seguidos, a Faixa sobe no mês seguinte, com aviso de 7 dias. Nunca desligar no meio do mês, porque nada da tone pode quebrar a Loja.
- **Plano anual:** 2 meses grátis (paga 10).
- No banco, a Faixa é \`lojas.faixa\` e o teto é \`lojas.faixa_teto\`, ajustados pelo Admin tone. Não precisa de código novo.

Lógica do preço: o essencial fica perto do piso dos apps Shopify (R$ 273), com medição de Uplift contra Grupo de controle que eles não têm. Uma loja com ticket de R$ 70 e 2 mil Recomendações paga a Faixa com cerca de 6 pedidos a mais por mês.

## Piloto

- **30 dias grátis** (G17), sem cartão e sem renovação automática (`contrato-piloto.md`).
- **Grupo de controle de 15%** (ADR 0006).
- **Critérios de sucesso:**
  1. Uplift de conversão positivo nas PDPs de base, com IC de 95% acima de zero; ou, com amostra insuficiente, extensão de 15 dias;
  2. Acerto de tom ≥ 80% nos Pedidos com Recomendação que responderam à Pergunta de acerto;
  3. nenhum incidente que quebre a loja.
- **Ao fim:** reunião de 30 minutos com o painel aberto e proposta da Faixa pelo volume observado.
