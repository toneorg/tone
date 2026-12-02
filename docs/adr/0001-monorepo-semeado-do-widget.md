# Monorepo novo semeado do widget de outubro

Em 02/12/2026 a tone virou só B2B ("Sizebay para base"). O `toneorg/widget` (parado desde 10/10) já tinha loader com adapters Shopify/VTEX, jornada em iframe, motor de cor, sorteio de grupo de controle, estatística e ~190 testes, mas carregava foto, um backlog de 46 issues de outro plano e PRs W2 abertos sobre Lambda/Terraform. Decidimos criar `toneorg/tone` do zero e copiar dele, por issue, só o que serve (`core/`, `loader/`, importadores, segurança, testes), arquivando `widget`, `extension` e `mobile`.

## Consequences

- O histórico de git do widget não vem junto: a origem de cada arquivo copiado fica citada no PR que o traz (`toneorg/widget@<commit>:<caminho>`).
- Os PRs #60–#73 do widget morrem com o arquivamento; o que deles ainda vale (Postgres, textos de consentimento, DPA) é refeito aqui a partir deles como referência.
