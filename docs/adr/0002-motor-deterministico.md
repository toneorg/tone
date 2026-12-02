# Recomendação determinística, sem LLM em tempo real

A Recomendação é calculada por código puro em `packages/engine`: distância de cor em CIELAB (ΔE2000) com correção do swatch, compatibilidade de Subtom e regras da Linha; o porquê sai de templates. LLM fica restrito ao trabalho offline de Curadoria de cor. Escolhemos isso em vez de "regras + LLM para o texto" porque cada Recomendação precisa ser rápida (p95 ≤ 300 ms), de custo zero por chamada (a Faixa é cobrada por Recomendação), reproduzível e auditável quando a Loja questiona um Tom.

## Consequences

- O texto do porquê é limitado aos templates; frases novas exigem mudança de código.
- Testes do motor são exatos (mesma entrada, mesma saída), o que permite casos fixos de regressão.
