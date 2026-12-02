# Grupo de controle fixo por Visitante desde o MVP

Uma fração fixa dos Visitantes de cada Loja (padrão 15%) nunca vê o Botão nem o Selo inline, sorteada por hash estável do id de Visitante. O painel mostra Uplift contra esse grupo, com intervalo de confiança, em vez de comparar quem usou com quem não usou (o que o Sizebay faz e que mede autosseleção, não efeito). É o argumento de venda e a base do Piloto; mudar depois invalida a comparação histórica.

## Consequences

- Toda Loja abre mão de ~15% da exposição; o percentual é configurável por Loja só pelo Admin tone.
- Eventos e pedidos precisam carregar o grupo do Visitante para que o Uplift seja calculável.
