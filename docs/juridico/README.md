# Textos jurídicos: rascunhos para o advogado (issue #35)

**Rascunhos**, não são textos finais nem aconselhamento jurídico. Seguem para o parecer de um advogado de proteção de dados (#36), que é obrigatório antes do 1º Piloto (RNF-08). Os campos entre colchetes (`[RAZÃO SOCIAL]`, `[CNPJ]`…) dependem da constituição da empresa.

| Arquivo | Para quem | Onde aparece |
|---|---|---|
| `consentimento.md` | Cliente | 1º passo do Widget (RF-201), `apps/widget/src/textos.ts` |
| `politica-do-widget.md` | Cliente | `https://heytone.app/privacidade` (link do Widget) |
| `contrato-piloto.md` | Lojista | assinado antes do Piloto de 30 dias (G17) |
| `dpa.md` | Lojista | anexo do contrato: tone operadora, Loja controladora (RNF-07) |

Base factual (conferida no código em 04/12/2026): o inventário de dados vem de `docs/arquitetura.md` (tabelas) e a retenção de `apps/api/src/runtime/retencao.ts`. Mudou o que a tone guarda? Mude estes textos no mesmo PR.

## Perguntas para o parecer (#36)

1. **Dado sensível?** A tone guarda a Âncora (ex.: "Fit Me 220") e as respostas do Quiz, e nunca um rótulo de cor de pele (G26). A Âncora pode ser lida como dado que revela origem racial ou étnica (art. 5º, II, e art. 11 da LGPD)? Se sim, o consentimento atual (uma linha, desmarcado) basta como "específico e destacado"?
2. **Sem consentimento** a Recomendação acontece e nada do Perfil é guardado, mas ficam Visitante pseudônimo, eventos e Recomendação, para medir o Grupo de controle (ADR 0006). A base legal é o legítimo interesse da Loja (art. 7º, IX), com a tone como operadora? O LIA (teste de legítimo interesse) fica com a Loja ou com a tone?
3. **Grupo de controle:** ocultar o Botão de parte das Clientes para medir o Uplift precisa constar na política? Na redação atual, consta.
4. **Retenção** de 180 dias desde o último uso, para o Perfil. Pedidos e eventos agregados não têm prazo definido no código: qual prazo recomendar?
5. **Transferência internacional:** os erros vão ao Sentry (EUA), com IP descartado e amostra de 10%. O painel roda na Vercel, que guarda dados de Lojistas, não de Clientes. Precisa de cláusula específica (art. 33)?
6. **Proxy de fontes** (G31): o IP da Cliente chega à API da tone para baixar a fonte. Os logs do Fly guardam o IP? Isso precisa estar na política?
