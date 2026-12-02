# Casos fixos de regressão

69 casos com cinco Linhas reais da Biblioteca de âncoras, coletadas em 02/12/2026: Vult Iconic Matte, Estée Lauder Double Wear, Guerlain Terracotta Le Teint, Dior Forever Skin Wear e Lancôme Teint Idole Ultra Wear. O recorte tem 135 Tons. As fontes por Linha e por Tom, URLs dos swatches, data da coleta, suspeitas e hash do JSON de origem estão em `biblioteca.json`.

São regressões determinísticas, **não equivalências físicas validadas, nem medição de Acerto de tom**. A coleção do varejista não comprova que contém a gama global inteira da marca. Letras de Subtom inferidas e alertas da Curadoria de cor continuam preservados na fixture. Não transformamos Subtom desconhecido em neutro: as cinco Linhas escolhidas têm esse campo preenchido na coleta.

## Cobertura e expectativas

- 20 casos de identidade, distribuídos pelas cinco Linhas e pelas Profundidades;
- 30 comparações entre Linhas de marcas diferentes, incluindo casos de Sem tom;
- 7 casos adicionais de Sem tom: cartela mais clara que a Âncora ou cor distante dentro da faixa de Profundidade;
- 12 casos de Quiz, cobrindo as quatro respostas de reação ao sol e os Subtons favorecidos pelas joias;
- os casos de Âncora rodam também com a ordem dos Tons invertida.

As saídas literais de `casos.json` foram conferidas com um comparador independente em Python (CIEDE2000 de Sharma, Wu e Dalal, 2005, pesos de Subtom e regras do motor), sem importar o motor TypeScript testado. Identidade deve preservar o Tom, salvo desempate por id de Cores de referência iguais. A classificação de Confiança testa as regras atuais, não a qualidade física dos swatches. O comparador foi uma ferramenta de conferência, não uma rotina de atualização de expectativas.

O teste executa o motor real e compara Tom, alternativas ordenadas e Confiança; Sem tom compara o motivo. O Quiz compara os dois Tons e a Confiança baixa. Não há chamada de rede no teste.

## Como revisar uma mudança

1. Rode `pnpm test` e investigue cada diferença antes de aceitar um resultado novo.
2. Se o comportamento mudou de propósito, revise a entrada, as fontes e o resultado esperado; altere o caso explicitamente. Não gere expectativas a partir da mesma execução que está sob teste.
3. Rode `pnpm exec tsx scripts/engine/relatar-casos.ts`. A variável opcional `BASE_CASOS` escolhe o commit-base; o padrão é `origin/main`.
4. No PR, o passo **Diferenças dos casos do motor** publica o antes/depois das entradas e expectativas no resumo do check. O relatório também avisa quando a paleta de entrada mudou. O CI continua falhando se o motor divergir de qualquer expectativa.

O arquivo de paleta é congelado para manter a regressão reproduzível. Atualizar a Biblioteca de âncoras de produção não altera esta fixture silenciosamente.
