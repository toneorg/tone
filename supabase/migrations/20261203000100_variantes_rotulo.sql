-- Rótulo da Variante como a Loja mostra ("01 - Magnólia"), gravado pela importação de catálogo do
-- painel (issue #31, RF-902), para o Admin tone reconhecer cada Variante ao mapear Variante → Tom.
alter table public.variantes_loja add column rotulo text check (length(rotulo) <= 200);
