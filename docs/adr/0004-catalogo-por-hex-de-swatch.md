# Cor de referência vinda do swatch publicado, sem medição física no MVP

Não existe colorimetria pública de bases brasileiras (pesquisa de 02/12/2026 em `docs/pesquisa/dados-de-cor.md`). No MVP a Cor de referência de cada Tom é extraída da imagem de swatch que a marca ou o varejista publica (balanço de branco pelo fundo, mediana robusta, sRGB→Lab), guardada com origem e confiança, e corrigida por um deslocamento de clareza (o hex publicado fica ~9 L* mais claro que a base na pele). Medir amostras com colorímetro (Nix + cartela Leneta, R$3–8k) foi adiado por custo; as Perguntas de acerto e as Devoluções por tom recalibram a relação Âncora→Tom com o tempo.

## Consequences

- Erro esperado da cor por imagem: ΔE de 3 a 6. A Confiança da Recomendação precisa refletir a confiança da Cor de referência.
- O modelo de dados guarda a origem de cada Cor de referência para que uma medição futura substitua a da imagem sem migração.
