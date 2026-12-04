-- Fotos de produto para o Widget, só https e nunca a foto de uma variante (em base, ela costuma ser o
-- tom passado na pele):
--   * `produtos_loja.imagem_url`: a capa da galeria do produto da Loja, gravada pela importação de
--     catálogo. O Widget mostra no Sem tom, quando sugere outra Linha da Loja (RF-303).
--   * `linhas.imagem_url`: a capa da embalagem de uma Linha da Biblioteca de âncoras, vinda da
--     coleta (`pnpm ancoras:fotos`). O Widget só mostra quando a Loja liga "fotos das âncoras" na
--     Aparência (G37).
alter table public.produtos_loja
  add column imagem_url text check (imagem_url ~ '^https://' and length(imagem_url) <= 2000);

alter table public.linhas
  add column imagem_url text check (imagem_url ~ '^https://' and length(imagem_url) <= 2000);
