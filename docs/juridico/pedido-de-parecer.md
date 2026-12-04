# Pedido de parecer jurídico (issue #36): rascunho do e-mail

Pronto para o Gabriel enviar a um advogado de proteção de dados. **Nada foi enviado.** O RNF-08 exige o parecer antes do 1º Piloto.

## A quem pedir

Advogado ou escritório com prática em LGPD e e-commerce. Pedir orçamento de: parecer escrito sobre as 6 perguntas, revisão dos 4 textos e uma reunião de 1 hora.

## E-mail

> **Assunto:** Parecer LGPD: recomendação de tom de base para lojas online (operadora)
>
> Olá, [Nome].
>
> Sou o Gabriel, fundador da tone ([RAZÃO SOCIAL]). Oferecemos a lojas online de maquiagem um recomendador de tom de base: a cliente informa a base que já usa (ex.: "Maybelline Fit Me 220") ou responde 5 perguntas, e recebe o tom indicado na loja. Não usamos foto nem câmera e não guardamos cor de pele. Atuamos como operadora; a loja é a controladora.
>
> Antes do primeiro cliente, preciso de:
> 1. um parecer escrito sobre 6 pontos (abaixo), sendo o principal se a base que a cliente cita pode ser tratada como dado sensível (art. 11);
> 2. a revisão de 4 rascunhos: frase de consentimento, política de privacidade do recomendador, contrato do Piloto e DPA.
>
> Pode me passar prazo e orçamento? Envio os rascunhos e o inventário de dados assim que você confirmar.
>
> Pontos do parecer:
> 1. A base citada (marca, linha e tom) pode ser lida como dado que revela origem racial ou étnica? O consentimento atual (uma linha, caixa desmarcada) basta?
> 2. Sem consentimento, mantemos um id pseudônimo, eventos e a recomendação para medir o resultado contra um grupo de controle. Qual a base legal, e de quem é o teste de legítimo interesse?
> 3. Ocultar o recomendador de parte das clientes (grupo de controle) precisa estar na política?
> 4. Prazo de retenção para pedidos e eventos agregados (o perfil já tem 180 dias)?
> 5. Relatórios de erro no Sentry (EUA), sem IP: precisa de cláusula de transferência internacional?
> 6. O IP da cliente chega ao nosso servidor ao carregar a fonte da loja (proxy do Google Fonts): precisa constar?
>
> Obrigado,
> Gabriel
>
> [telefone] · heytone.app

## Anexos para mandar depois da confirmação

`docs/juridico/README.md` (perguntas e base factual), `consentimento.md`, `politica-do-widget.md`, `contrato-piloto.md`, `dpa.md`, e o trecho de tabelas de `docs/arquitetura.md` como inventário de dados.
