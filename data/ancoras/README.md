# Biblioteca de âncoras — coleta para Curadoria de cor

Esta é uma **coleta parcial de catálogo**, não uma tabela de equivalência entre marcas nem uma medição da base na pele. A issue #12 continua aberta até conferir a gama completa de pelo menos 28 Linhas. A quantidade de Linhas no índice, sozinha, não atende a esse critério.

## Situação de 04/12/2026

O índice tem 29 Linhas e 664 Tons. 13 delas foram conferidas com a gama oficial da loja da marca (`conferencia/gama-oficial.md`); com isso, a Catharine Hill Angel Wings passou de 10 para 21 Tons. As outras 16 ainda não foram conferidas, porque o site da marca recusa robôs ou não publica a lista. O critério "≥ 28 Linhas com todos os Tons" segue **aberto**.

## Situação de 02/12/2026

O índice contém 29 Linhas e 653 Tons. A Velvet Skin ficou de fora: a loja da Mari Maria respondeu HTTP 429. As tentativas pela loja da marca para Cover Up e Hype Up também receberam 429; seus arquivos vêm das fontes alternativas registradas, sem afirmar que substituem toda a gama oficial. A coleta foi encerrada, sem contornar a restrição.

A conferência com o The Pudding cobre sete Linhas. Na Lancôme, ela exige número e letra de Subtom iguais: `320C` não é pareado com `320W` só pelo número. Mesmo com código igual, a comparação entre versões e mercados continua exploratória.

## Fonte e formato

`indice.json` lista todos os arquivos de Linha e suas contagens. Cada Tom conserva código, nome, EAN quando disponível, Cor de referência e a loja, URL, método e data da coleta. O identificador estável para arquivos e testes é `slug da Linha + código do Tom`; os UUIDs são atribuídos pelo banco durante a carga.

As fontes públicas estão em `packages/catalog/src/ancoras/fontes.ts`. A maioria dos dados vem da API VTEX da Época; a loja da própria marca é preferida para as Linhas da Mari Maria. Nenhum Tom sem Cor de referência é inventado para completar uma contagem: o coletor informa os códigos que ficaram sem cor.

Uma coleção retornada por um varejista pode incluir Tons indisponíveis, mas não comprova que contém todos os Tons fabricados. A conclusão da #12 exige comparar os códigos com uma lista completa da marca, registrar a fonte e a data e coletar os faltantes. A lista candidata de 30 Linhas também é uma escolha de cobertura inicial, não um ranking nacional de vendas comprovado.

## Limites da Cor de referência

- `cor.confianca` é a confiança da extração da imagem; não é uma probabilidade de acerto na Cliente nem uma validação física.
- `subtom: null` significa desconhecido. Não deve virar `neutro` na API ou no motor.
- `profundidade: null` permanece sem Profundidade; a ordem de um nome não é inferida pela cor extraída.
- `l_fora_da_ordem`, `cor_repetida` e `sem_profundidade` pedem revisão. A presença de fonte e hex não torna um Tom aprovado.
- As convenções de letra marcadas `[I]` são inferências a confirmar na Curadoria de cor da marca.
- `conferencia/pudding.md` compara swatches de lojas e épocas diferentes. Diferenças altas são evidência de divergência entre fontes. Elas não dizem qual fonte está correta nem autorizam recalibrar todas as cores pelo mesmo deslocamento.

O pareamento do The Pudding é exploratório: nomes e códigos podem mudar entre mercados e reformulações. Em particular, SuperStay Active Wear e Super Stay Full Coverage exigem confirmar a versão do produto antes de interpretar o pareamento como equivalência.

## Operação

```sh
pnpm ancoras:coletar --so vult-iconic-matte
pnpm ancoras:indice
pnpm ancoras:validar
pnpm ancoras:conferir
pnpm ancoras:sql
pnpm db:ancoras
```

O coletor usa o importador educado e respeita `robots.txt`. Uma recusa de acesso é registrada; não é contornada. Coletas manuais devem informar a página pública, a data e `coleta: manual`.

O SQL gerado é idempotente e carrega novas Linhas **inativas**, para revisão antes da publicação. Uma carga posterior preserva a decisão de ativação de Linhas já existentes. Ele não apaga Tons antigos que Perfis possam citar. A fonte detalhada e as suspeitas permanecem nos JSONs versionados; o esquema atual do banco guarda só a origem da cor e a URL do swatch. Não use a ausência de suspeitas no banco como aprovação de Curadoria.

`db:ancoras` aponta por padrão ao Supabase local. Uma `DATABASE_URL` externa exige a autorização aplicável ao ambiente; esta entrega não executa carga em produção.
