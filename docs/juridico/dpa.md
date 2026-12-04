# Acordo de Tratamento de Dados (DPA): rascunho

*Anexo III do contrato. Rascunho para revisão jurídica (#36). Papéis: Loja **controladora**, tone **operadora** (RNF-07, G26).*

## 1. Objeto e instruções

1.1. A tone trata dados pessoais das Clientes da Loja **só** para: (a) recomendar o tom de base; (b) lembrar o Perfil de quem consentiu; (c) medir o resultado com Grupo de controle; (d) fazer a Pergunta de acerto pós-compra; (e) atender pedidos de titulares encaminhados pela Loja.

1.2. Qualquer outro uso depende de instrução escrita da Loja.

## 2. Dados e titulares

| Categoria | Dados | Origem |
|---|---|---|
| Visitante | id pseudônimo aleatório (por Loja), grupo sorteado (tone/controle), datas | navegador da Cliente |
| Perfil (só com consentimento) | Âncora (Linha + Tom de outra marca), respostas do Quiz, correções pós-compra, data do consentimento | Widget |
| Uso | eventos (exibição, abertura, Recomendação, carrinho), Recomendações | Widget e loader |
| Pedido | id do pedido e do cliente na plataforma, itens, valores, data de entrega | webhooks da Shopify, lidos com escopo só de leitura |

Nunca: foto, imagem, cor de pele, nome, e-mail, telefone ou endereço da Cliente. O app pede só os dados protegidos de nível 1 da Shopify.

## 3. Segurança

- Banco (Supabase) e API (Fly.io) em São Paulo. TLS em trânsito, criptografia em repouso e backups criptografados pelo provedor.
- Isolamento por Loja com RLS no banco. Tokens da Shopify cifrados. HMAC nos webhooks.
- Acesso da equipe tone restrito aos administradores.
- Retenção do Perfil: 180 dias desde o último uso, apagado por rotina diária.

## 4. Suboperadores

| Suboperador | Para quê | Onde |
|---|---|---|
| Fly.io | API | São Paulo |
| Supabase | banco e autenticação do painel | São Paulo |
| Sentry | erros técnicos (sem IP, amostra de 10%) | EUA |
| Vercel | painel do Lojista (sem dados de Clientes) | EUA / global |

A tone avisa a Loja com [30] dias de antecedência antes de incluir ou trocar um suboperador. A Loja pode se opor e encerrar sem multa.

## 5. Titulares

5.1. A tone atende em até [5] dias úteis os pedidos que a Loja encaminhar. Pela Shopify, isso é automático: `customers/data_request` monta a cópia e `customers/redact` apaga.

5.2. A Cliente também pode apagar seus dados direto no Widget.

## 6. Incidentes

A tone comunica à Loja qualquer incidente de segurança com dados pessoais em até [48 horas] da ciência, com o que se sabe e as medidas tomadas, e apoia a Loja na comunicação à ANPD e às titulares (art. 48).

## 7. Fim do contrato

7.1. Em até [30] dias do encerramento, a tone apaga os dados pessoais das Clientes da Loja e confirma por escrito. Depois do contrato, a tone mantém só dados agregados e anonimizados.

## 8. Auditoria

A tone fornece, a pedido e no máximo [uma vez por ano], as informações necessárias para demonstrar o cumprimento deste DPA.
