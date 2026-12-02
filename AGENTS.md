# Regras para agentes

- Escreva em PT-BR (docs, telas, PRs, commits em conventional commits). A Cliente é "ela".
- Use o vocabulário de `CONTEXT.md`. Se precisar de um termo novo, proponha-o lá antes de usar.
- Antes de mudar comportamento, leia `docs/spec/mvp.md`, `docs/decisoes.md` e os ADRs em `docs/adr/`.
- Proibido no produto, sem decisão nova registrada: foto/selfie ou câmera, escala ou cor de pele em qualquer tela, LLM no caminho da Recomendação, perfil entre lojas, outra categoria além de base.
- Nada da tone pode quebrar a loja: erro ou timeout esconde Botão, Selo e cartão.
- Loader ≤ 15 KB gzip; Recomendação p95 ≤ 300 ms.
- Uma issue por PR, com seção "Contexto". Código copiado do `toneorg/widget` (arquivado) cita a origem (`toneorg/widget@<commit>:<caminho>`).
