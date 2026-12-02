# Perfil por Loja, sem foto e sem perfil entre lojas

O Perfil da Cliente existe só dentro de uma Loja: id pseudônimo em cookie + localStorage no domínio da Loja, ligado ao id da cliente logada quando houver. Não existe conta tone, nem perfil que siga a Cliente entre lojas (como faz o True Fit), nem foto/selfie (como Perfect Corp e Revieve). Motivos: LGPD (tom de pele pode ser lido como dado sensível; a Loja é controladora e a tone operadora), erro de selfie com luz e câmera e viés em peles escuras, e simplicidade de venda.

## Consequences

- Safari/iOS limita armazenamento escrito por script a 7 dias sem visita, e o App Proxy da Shopify remove cookies: parte das clientes de iPhone que compram como visitante perde o Perfil e a Pergunta de acerto. Aceito em 02/12/2026.
- Rever esta decisão exige nova base legal e mudança de contrato com as Lojas.
