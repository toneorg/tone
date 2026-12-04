-- Biblioteca de âncoras: 29 Linhas, 664 Tons, de data/ancoras (issue #12).
-- Gerado por `pnpm ancoras:sql`; não edite à mão. Carregue com `pnpm db:ancoras`.

insert into public.marcas (nome) values
  ('MAC'),
  ('Eudora'),
  ('Dior'),
  ('Guerlain'),
  ('Catharine Hill'),
  ('Payot'),
  ('Lancôme'),
  ('Boca Rosa'),
  ('Estée Lauder'),
  ('Shiseido'),
  ('Océane'),
  ('Fran by Franciny Ehlke'),
  ('Bruna Tavares'),
  ('Too Faced'),
  ('Vizzela'),
  ('Bauny'),
  ('Dailus'),
  ('Mari Maria'),
  ('Maybelline'),
  ('Vult'),
  ('Tirtir'),
  ('Ruby Kisses'),
  ('Revlon')
on conflict ((lower(nome))) do nothing;

insert into public.linhas (marca_id, nome, loja_id, ativa)
select m.id, v.nome, null, false
from (values
  ('MAC', 'Studio Fix Fluid'),
  ('Eudora', 'Niina Secrets Hidra Glow'),
  ('Dior', 'Forever Skin Wear'),
  ('Guerlain', 'Terracotta Le Teint'),
  ('Catharine Hill', 'Angel Wings Alta Cobertura'),
  ('Payot', 'Matte Alta Cobertura'),
  ('Lancôme', 'Teint Idole Ultra Wear'),
  ('Boca Rosa', 'Base Líquida Matte'),
  ('Estée Lauder', 'Double Wear'),
  ('Shiseido', 'Synchro Skin Radiant Lifting'),
  ('Océane', 'Skin Foundation'),
  ('Boca Rosa', 'Stick Pele'),
  ('Fran by Franciny Ehlke', 'Base Matte'),
  ('Bruna Tavares', 'BT Skin'),
  ('Too Faced', 'Born This Way'),
  ('Vizzela', 'Fix'),
  ('Vizzela', 'Satin'),
  ('Bruna Tavares', 'BT Air Skin'),
  ('Bauny', 'Be Easy'),
  ('Dailus', 'Cover Fix'),
  ('Mari Maria', 'Cover Up'),
  ('Maybelline', 'SuperStay Active Wear'),
  ('Vult', 'Iconic Matte'),
  ('Mari Maria', 'Hype Up'),
  ('Tirtir', 'Mask Fit Red Cushion'),
  ('Maybelline', 'Fit Me Matte'),
  ('Dailus', 'Ultra Cobertura'),
  ('Ruby Kisses', 'Super Fixo'),
  ('Revlon', 'ColorStay Pele Mista a Oleosa')
) as v (marca, nome)
join public.marcas m on lower(m.nome) = lower(v.marca)
on conflict (loja_id, marca_id, nome) do nothing;

-- MAC Studio Fix Fluid: 68 Tons
insert into public.tons (linha_id, codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
select l.id, v.codigo::text, v.nome::text, v.ean::text, v.posicao::integer, v.profundidade::numeric, v.subtom::text, v.lab_l::real, v.lab_a::real, v.lab_b::real, v.hex::text, v.cor_origem::text, v.cor_confianca::numeric, v.swatch_url::text
from (values
  ('NC10', 'NC10', '0773602643264', 0, 0, 'quente', 75.33, 10.38, 16.91, '#d8b29b', 'swatch', 0.39, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/606221/0773602643264-textura.jpg?v=639305394390470000'),
  ('NW10', 'NW10', '0773602643202', 1, 0, 'frio', 78.72, 12.03, 19.66, '#e6ba9f', 'swatch', 0.39, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/606260/0773602643202-textura.jpg?v=639305394393600000'),
  ('NC12', 'NC12', '0773602643387', 2, 0.031, 'quente', 75.69, 10.53, 14.73, '#d8b3a0', 'swatch', 0.39, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/605604/773602643387_5.jpg?v=639305394398200000'),
  ('NC13', 'NC13', '0773602643394', 3, 0.063, 'quente', 72.17, 14.18, 27.56, '#daa67f', 'swatch', 0.39, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/606229/0773602643394-textura.jpg?v=639305394398500000'),
  ('NW13', 'NW13', '0773602643219', 4, 0.063, 'frio', 75.72, 15.98, 21.98, '#e5af93', 'swatch', 0.39, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/606267/0773602643219-textura.jpg?v=639305394391400000'),
  ('NC15', 'NC15', '773602642861', 5, 0.094, 'quente', 70.56, 14.22, 28.25, '#d6a27a', 'swatch', 0.39, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4228141/773602642861_5.jpg?v=639305398148800000'),
  ('NW15', 'NW15', '0773602642984', 6, 0.094, 'frio', 65.58, 19.74, 28.1, '#d0916e', 'swatch', 0.39, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/606275/0773602642984-textura.jpg?v=639305394389530000'),
  ('NC16', 'NC16', '0773602643417', 7, 0.125, 'quente', 72.87, 10.18, 25.37, '#d5ab85', 'swatch', 0.39, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/605618/773602643417_5.jpg?v=639305394396900000'),
  ('NC17', 'NC17', '0773602643400', 8, 0.156, 'quente', 69.79, 9.91, 23.78, '#cba380', 'swatch', 0.39, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/605625/773602643400_5.jpg?v=639305394394370000'),
  ('NC18', 'NC18', '0773602643424', 9, 0.188, 'quente', 70.34, 20.56, 27.6, '#df9d7b', 'swatch', 0.39, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/606236/0773602643424-textura.jpg?v=639305394388270000'),
  ('NW18', 'NW18', '0773602643127', 10, 0.188, 'frio', 65.42, 21.85, 29.04, '#d38f6c', 'swatch', 0.39, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/606282/0773602643127-textura.jpg?v=639305394395770000'),
  ('NC20', 'NC20', '0773602642878', 11, 0.219, 'quente', 66.3, 20.66, 32.39, '#d59268', 'swatch', 0.39, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4226533/0773602642878-textura.jpg?v=639305395443600000'),
  ('NW20', 'NW20', '0773602642991', 12, 0.219, 'frio', 62.83, 19.57, 25.89, '#c78a6b', 'swatch', 0.39, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/606290/base-matte-mac-studio-fix-fluid--1-.jpg?v=639305394388900000'),
  ('NW22', 'NW22', '0773602643134', 13, 0.25, 'frio', 65.73, 20.07, 31.06, '#d29169', 'swatch', 0.39, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/604446/773602643134_5.jpg?v=639305394396100000'),
  ('NC25', 'NC25', '0773602642885', 14, 0.281, 'quente', 66.3, 20.66, 32.39, '#d59268', 'swatch', 0.39, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4226659/0773602642878-textura.jpg?v=639305396320230000'),
  ('NW25', 'NW25', '0773602643004', 15, 0.281, 'frio', 56.95, 17.92, 26.73, '#b47c5b', 'swatch', 0.39, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/604994/0773602643004-1.jpg?v=639305394391870000'),
  ('NC27', 'NC27', '0773602643431', 16, 0.313, 'quente', 66.69, 18.17, 28.48, '#d19570', 'swatch', 0.39, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/604436/773602643431_5.jpg?v=639305394390930000'),
  ('NC30', 'NC30', '773602642892', 17, 0.344, 'quente', 66.01, 14.29, 25.76, '#c89673', 'swatch', 0.39, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/606252/0773602642892-textura.jpg?v=638496759976070000'),
  ('NW30', 'NW30', '0773602643011', 18, 0.344, 'frio', 60.54, 18.38, 24.38, '#be8568', 'swatch', 0.39, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/604948/0773602643011-textura.jpg?v=638491410107800000'),
  ('NW33', 'NW33', '0773602643141', 19, 0.375, 'frio', 47.57, 20.08, 24.85, '#9c6348', 'swatch', 0.38, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/605006/0773602643141-1.jpg?v=638491476880900000'),
  ('NC35', 'NC35', '0773602642908', 20, 0.406, 'quente', 64.65, 17.98, 23.96, '#c99073', 'swatch', 0.39, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/604429/773602642908_5.jpg?v=638490367871700000'),
  ('NW35', 'NW35', '0773602643028', 21, 0.406, 'frio', 51.88, 25.98, 30.88, '#b26948', 'swatch', 0.38, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/604405/773602643028_5.jpg?v=638489861026370000'),
  ('NC37', 'NC37', '0773602642915', 22, 0.438, 'quente', 61.78, 23.7, 31.8, '#cc845e', 'swatch', 0.39, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/604663/0773602642915-textura.jpg?v=638490691693700000'),
  ('NC38', 'NC38', '0773602643448', 23, 0.469, 'quente', 64.31, 13.37, 28.89, '#c39269', 'swatch', 0.39, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/604777/0773602643448-textura.jpg?v=638491284063330000'),
  ('C40', 'C40', '0773602643523', 24, 0.5, null, 64.99, 21.56, 31.2, '#d28e67', 'swatch', 0.39, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/605582/773602643523_5.jpg?v=639305394392330000'),
  ('NC40', 'NC40', '0773602642922', 25, 0.5, 'quente', 61.48, 21.47, 29.15, '#c78562', 'swatch', 0.39, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/604433/773602642922_5.jpg?v=638490371897800000'),
  ('NW40', 'NW40', '0773602643035', 26, 0.5, 'frio', 46.18, 19.28, 28.15, '#98603f', 'swatch', 0.38, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/604955/0773602643035-textura.jpg?v=638491412829700000'),
  ('NC42', 'NC42', '0773602642939', 27, 0.531, 'quente', 50.54, 21.62, 30.05, '#a86946', 'swatch', 0.38, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/604670/0773602642939-textura.jpg?v=638490695673400000'),
  ('NW43', 'NW43', '0773602643042', 28, 0.563, 'frio', 40.9, 21.03, 25.84, '#8b5237', 'swatch', 0.38, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/604810/0773602643042-textura.jpg?v=638491296524070000'),
  ('NC44', 'NC44', '0773602642946', 29, 0.594, 'quente', 62.52, 23.61, 31.75, '#ce8660', 'swatch', 0.39, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/604390/base-matte-mac-studio-fix-fluid--3-.jpg?v=638489843035100000'),
  ('NW44', 'NW44', '0773602643158', 30, 0.594, 'frio', 34.9, 16.94, 20.62, '#744732', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/604818/0773602643158-textura.jpg?v=638491298944430000'),
  ('C45', 'C45', '0773602643530', 31, 0.625, null, 61.61, 11.8, 29.01, '#b98c62', 'swatch', 0.39, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/604687/0773602643530-textura.jpg?v=638490703133530000'),
  ('NC45', 'NC45', '0773602642953', 32, 0.625, 'quente', 61.05, 26.35, 33.15, '#ce805a', 'swatch', 0.39, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/604397/773602642953_5.jpg?v=638489849213200000'),
  ('NW45', 'NW45', '0773602643059', 33, 0.625, 'frio', 38.26, 19.38, 23.43, '#814d35', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/604677/0773602643059-textura.jpg?v=638490698369730000'),
  ('NC45.5', 'NC45.5', '0773602643455', 34, 0.656, 'quente', 55.43, 18.09, 26.91, '#b07857', 'swatch', 0.38, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/604911/773602643455_5.jpg?v=638491331135200000'),
  ('NC46', 'NC46', '0773602643271', 35, 0.688, 'quente', 51.95, 23.68, 30.88, '#af6b48', 'swatch', 0.38, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/604918/773602643271_5.jpg?v=638491333980270000'),
  ('NW46', 'NW46', '0773602643165', 36, 0.688, 'frio', 35.29, 21.8, 27.93, '#7d4427', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/604825/0773602643165-textura.jpg?v=638491300944270000'),
  ('NC47', 'NC47', '0773602643288', 37, 0.719, 'quente', 55.07, 25.88, 33.99, '#bc714a', 'swatch', 0.38, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/604925/0773602643288-textura.jpg?v=638491335774470000'),
  ('NW47', 'NW47', '0773602643066', 38, 0.719, 'frio', 33.82, 17.22, 26.42, '#734426', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/604832/0773602643066-textura.jpg?v=638491303363730000'),
  ('NW48', 'NW48', '0773602643172', 39, 0.75, 'frio', 36.24, 19.69, 23.68, '#7c4830', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/604870/0773602643172-textura.jpg?v=638491309333000000'),
  ('NC50', 'NC50', '0773602642960', 40, 0.781, 'quente', 42.05, 20.68, 26.78, '#8e5538', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/604933/0773602642960-textura.jpg?v=638491338737630000'),
  ('NW50', 'NW50', '0773602643073', 41, 0.781, 'frio', 37.64, 18.65, 26.08, '#7f4c2f', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/604878/0773602643073-textura.jpg?v=638491311925170000'),
  ('NW53', 'NW53', '773602643462', 42, 0.813, 'frio', 34.69, 17.4, 23.94, '#75462c', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/604885/0773602643462-textura.jpg?v=638491314323800000'),
  ('C55', 'C55', '773602643547', 43, 0.844, null, 37.45, 19.5, 23.55, '#7f4b33', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/604983/0773602643547-textura.jpg?v=638491422314770000'),
  ('NC55', 'NC55', '0773602642977', 44, 0.844, 'quente', 39.25, 18.34, 25.9, '#835033', 'swatch', 0.38, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/604941/0773602642977-textura.jpg?v=638491407809430000'),
  ('NW55', 'NW55', '0773602643080', 45, 0.844, 'frio', 28.87, 17.17, 18.69, '#643928', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/604892/0773602643080-textura.jpg?v=638491315959100000'),
  ('NW57', 'NW57', '773602643479', 46, 0.875, 'frio', 21.39, 13.61, 16.05, '#4c2b1c', 'swatch', 0.36, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/604789/0773602643479-textura.jpg?v=638491287915470000'),
  ('NC58', 'NC58', '0773602643349', 47, 0.906, 'quente', 39.67, 19.75, 25.93, '#865034', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/604796/0773602643349-textura.jpg?v=638491290611230000'),
  ('NW58', 'NW58', '0773602643189', 48, 0.906, 'frio', 23.5, 15.86, 15.71, '#542e21', 'swatch', 0.36, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/604899/0773602643189-textura.jpg?v=638491323308100000'),
  ('NC60', 'NC60', '773602643363', 49, 0.938, 'quente', 16.51, 9.89, 12.21, '#3b2318', 'swatch', 0.36, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/604803/0773602643363-textura.jpg?v=638491292369100000'),
  ('NW60', 'NW60', '773602643356', 50, 0.938, 'frio', 16.92, 13.01, 9.89, '#3f221c', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/605025/0773602643356-textura.jpg?v=638491484256100000'),
  ('NC63', 'NC63', '773602686575', 51, 0.969, 'quente', 22.77, 19.14, 16.22, '#562a1f', 'swatch', 0.36, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/604976/0773602686575-textura.jpg?v=638491420500830000'),
  ('NC65', 'NC65', '773602686551', 52, 1, 'quente', 20.57, 12.62, 12.83, '#482a1f', 'swatch', 0.36, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/604969/0773602686551-textura.jpg?v=638491418737130000'),
  ('NW65', 'NW65', '773602686582', 53, 1, 'frio', 15.19, 9.33, 7.55, '#36211c', 'swatch', 0.47, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/604456/773602686582_1.jpg?v=638490404348730000'),
  ('C3.5', 'C3.5', '0773602643257', 54, null, null, 69.14, 14.91, 23.56, '#d19e7f', 'swatch', 0.39, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/603758/c3--1-.jpg?v=639305394392800000'),
  ('C4', 'C4', '0773602643301', 55, null, null, 69.93, 16.25, 27.48, '#d79f7a', 'swatch', 0.39, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/606202/0773602643301-textura.jpg?v=639305394394830000'),
  ('C4.5', 'C4.5', '0773602643240', 56, null, null, 68.41, 14.96, 23.62, '#cf9c7d', 'swatch', 0.39, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/604455/773602643240_5.jpg?v=638490398329000000'),
  ('C5', 'C5', '0773602643233', 57, null, null, 68.68, 18.4, 30.69, '#d89a71', 'swatch', 0.39, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/604710/0773602643233-textura.jpg?v=638491249684400000'),
  ('C5.5', 'C5.5', '773602643226', 58, null, null, 65.73, 20.03, 31.06, '#d29169', 'swatch', 0.39, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/604730/0773602643226-textura.jpg?v=638491264433270000'),
  ('C8', 'C8', '0773602643318', 59, null, null, 52.22, 21.7, 33.95, '#ae6d43', 'swatch', 0.38, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/604962/0773602643318-textura.jpg?v=638491415130500000'),
  ('N4', 'N4', '0773602643325', 60, null, 'neutro', 74.23, 13.43, 17.03, '#daad98', 'swatch', 0.39, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/605574/773602643325_5.jpg?v=639305394397530000'),
  ('N4.5', 'N4.5', '0773602643486', 61, null, 'neutro', 74.85, 15.75, 19.72, '#e1ad95', 'swatch', 0.39, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/606212/0773602643486-textura.jpg?v=639305394394070000'),
  ('N4.75', 'N4.75', '0773602643493', 62, null, 'neutro', 73.28, 12.31, 20.01, '#d7ab90', 'swatch', 0.39, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/605589/773602643493_5.jpg?v=639305394390170000'),
  ('N5', 'N5', '0773602643332', 63, null, 'neutro', 74.17, 15.23, 27.9, '#e2ab84', 'swatch', 0.39, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/604744/0773602643332-textura.jpg?v=639305394397230000'),
  ('N6', 'N6', '0773602643509', 64, null, 'neutro', 69.26, 17.92, 28.2, '#d89c77', 'swatch', 0.39, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/604445/773602643509_5.jpg?v=639305394395300000'),
  ('N6.5', 'N6.5', '0773602643516', 65, null, 'neutro', 71.11, 17.79, 27.54, '#dda17d', 'swatch', 0.39, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/604451/773602643516_5.jpg?v=639305394396570000'),
  ('NC5', 'NC5', '0773602643370', 66, null, 'quente', 75.33, 10.36, 16.95, '#d8b29b', 'swatch', 0.39, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/605597/773602643370_5.jpg?v=639305394398970000'),
  ('NW5', 'NW5', '0773602686568', 67, null, 'frio', 81.63, 9.16, 16.86, '#e8c4ac', 'swatch', 0.39, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/605643/773602686568_5.jpg?v=639305394399470000')
) as v (codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
join public.linhas l on l.loja_id is null and l.nome = 'Studio Fix Fluid'
join public.marcas m on m.id = l.marca_id and lower(m.nome) = lower('MAC')
on conflict (linha_id, codigo) do update set nome = excluded.nome, ean = excluded.ean, posicao = excluded.posicao, profundidade = excluded.profundidade, subtom = excluded.subtom, lab_l = excluded.lab_l, lab_a = excluded.lab_a, lab_b = excluded.lab_b, hex = excluded.hex, cor_origem = excluded.cor_origem, cor_confianca = excluded.cor_confianca, swatch_url = excluded.swatch_url
where not exists (select 1 from public.linhas a where a.id = tons.linha_id and a.ativa);

-- Eudora Niina Secrets Hidra Glow: 17 Tons
insert into public.tons (linha_id, codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
select l.id, v.codigo::text, v.nome::text, v.ean::text, v.posicao::integer, v.profundidade::numeric, v.subtom::text, v.lab_l::real, v.lab_a::real, v.lab_b::real, v.hex::text, v.cor_origem::text, v.cor_confianca::numeric, v.swatch_url::text
from (values
  ('00', '00', '7891033932740', 0, 0, null, 88.31, 3.24, 12.38, '#eedbc6', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4220788/base-liquida-niina-secrets-by-eudora-hidra-glow-00-2.jpg?v=639305377461930000'),
  ('05', '05', '7891033932757', 1, 0.063, null, 80.65, 7.87, 20.4, '#e5c2a3', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4221648/base-liquida-niina-secrets-by-eudora-hidra-glow-05-2.jpg?v=639305382224830000'),
  ('10', '10', '7891033932771', 2, 0.125, null, 79.66, 8.09, 19.17, '#e2bfa2', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4220884/base-liquida-niina-secrets-by-eudora-hidra-glow-10-3.jpg?v=639305380157300000'),
  ('13', '13', '7891033932788', 3, 0.188, null, 76.39, 8.57, 18.64, '#d9b69b', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4221049/base-liquida-niina-secrets-by-eudora-hidra-glow-13-2.jpg?v=639305381191470000'),
  ('25', '25', '7891033932795', 4, 0.25, null, 76.82, 8.31, 24.67, '#ddb791', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4220843/base-liquida-niina-secrets-by-eudora-hidra-glow-25-2.jpg?v=639305379609870000'),
  ('30', '30', '7891033932801', 5, 0.313, null, 70.94, 11.56, 27.42, '#d3a57c', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/406530/base-liquida-niina-secrets-by-eudora-hidra-glow-30-2.jpg?v=639277721995600000'),
  ('35', '35', '7891033932818', 6, 0.375, null, 71.91, 14.84, 33.13, '#dda574', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4220818/base-liquida-niina-secrets-by-eudora-hidra-glow-35-2.jpg?v=639305378658230000'),
  ('40', '40', '7891033932825', 7, 0.438, null, 72.54, 9.02, 26.32, '#d3ab82', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/406536/base-liquida-niina-secrets-by-eudora-hidra-glow-40-2.jpg?v=639277721996530000'),
  ('45', '45', '7891033932832', 8, 0.5, null, 69.74, 11.52, 24.1, '#cea27f', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/406539/base-liquida-niina-secrets-by-eudora-hidra-glow-45-2.jpg?v=639277721997000000'),
  ('55', '55', '7891033932849', 9, 0.563, null, 66.41, 11.37, 26.54, '#c59972', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/406542/base-liquida-niina-secrets-by-eudora-hidra-glow-55-2.jpg?v=639277721997170000'),
  ('65', '65', '7891033932856', 10, 0.625, null, 61.98, 14.47, 34.32, '#c08b59', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/406545/base-liquida-niina-secrets-by-eudora-hidra-glow-65-2.jpg?v=639277721997630000'),
  ('70', '70', '7891033932863', 11, 0.688, null, 55.39, 14.6, 33.42, '#ad7a4b', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/406548/base-liquida-niina-secrets-by-eudora-hidra-glow-70-2.jpg?v=639277721998400000'),
  ('75', '75', '7891033932870', 12, 0.75, null, 44.89, 19.74, 39.13, '#985c28', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/406551/base-liquida-niina-secrets-by-eudora-hidra-glow-75-2.jpg?v=639277721998730000'),
  ('80', '80', '7891033932887', 13, 0.813, null, 36.57, 21.7, 32.91, '#814721', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/427103/base-liquida-niina-secrets-by-eudora-hidra-glow-80-2.jpg?v=639277721999030000'),
  ('90', '90', '7891033932894', 14, 0.875, null, 30.72, 18.18, 32.62, '#6d3c14', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/427114/base-liquida-niina-secrets-by-eudora-hidra-glow-90-2.jpg?v=639277721999370000'),
  ('95', '95', '7891033934980', 15, 0.938, null, 25.85, 16.97, 31.45, '#5e320b', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/427836/base-liquida-niina-secrets-by-eudora-hidra-glow-95-2.jpg?v=639277721999500000'),
  ('100', '100', '7891033934997', 16, 1, null, 15.99, 14.14, 18.81, '#401f0c', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/427839/base-liquida-niina-secrets-by-eudora-hidra-glow-100-2.jpg?v=639277721999800000')
) as v (codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
join public.linhas l on l.loja_id is null and l.nome = 'Niina Secrets Hidra Glow'
join public.marcas m on m.id = l.marca_id and lower(m.nome) = lower('Eudora')
on conflict (linha_id, codigo) do update set nome = excluded.nome, ean = excluded.ean, posicao = excluded.posicao, profundidade = excluded.profundidade, subtom = excluded.subtom, lab_l = excluded.lab_l, lab_a = excluded.lab_a, lab_b = excluded.lab_b, hex = excluded.hex, cor_origem = excluded.cor_origem, cor_confianca = excluded.cor_confianca, swatch_url = excluded.swatch_url
where not exists (select 1 from public.linhas a where a.id = tons.linha_id and a.ativa);

-- Dior Forever Skin Wear: 17 Tons
insert into public.tons (linha_id, codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
select l.id, v.codigo::text, v.nome::text, v.ean::text, v.posicao::integer, v.profundidade::numeric, v.subtom::text, v.lab_l::real, v.lab_a::real, v.lab_b::real, v.hex::text, v.cor_origem::text, v.cor_confianca::numeric, v.swatch_url::text
from (values
  ('0 Neutral', '0 Neutral', '3348901792585', 0, 0, 'neutro', 89.84, 8.87, 15.35, '#fedbc5', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1541063/2.3348901792585.jpg?v=639084262153870000'),
  ('1 Neutral', '1 Neutral', '3348901792486', 1, 0.091, 'neutro', 86.34, 13.53, 19.98, '#ffceb3', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1541047/2.3348901792486.jpg?v=639084261579100000'),
  ('1.5 Neutral', '1.5 Neutral', '3348901792578', 2, 0.182, 'neutro', 86.63, 11.74, 20.36, '#fdd0b3', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1541055/2.3348901792578.jpg?v=639084261752670000'),
  ('2 Cool Rosy', '2 Cool Rosy', '3348901792516', 3, 0.273, 'frio', 82.63, 11.55, 19, '#f0c5ab', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1541031/2.3348901792516.jpg?v=639084260829430000'),
  ('2 Neutral', '2 Neutral', '3348901792721', 4, 0.273, 'neutro', 82.13, 8.08, 18.6, '#e9c6aa', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4190206/2.3348901792721.jpg?v=639304341393770000'),
  ('2 Warm', '2 Warm', '3348901792707', 5, 0.273, 'quente', 80.65, 10.72, 23.2, '#ebc09e', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1541015/2.3348901792707.jpg?v=639084259671700000'),
  ('2 Warm Peach', '2 Warm Peach', '3348901792745', 6, 0.273, 'quente', 81.83, 11.62, 18.48, '#eec3aa', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1540990/2.3348901792745.jpg?v=639084258800500000'),
  ('2.5 Neutral', '2.5 Neutral', '3348901792684', 7, 0.364, 'neutro', 84, 15.46, 22.42, '#fdc6a8', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4190246/2.3348901792684.jpg?v=639304342691000000'),
  ('3 Neutral', '3 Neutral', '3348901792325', 8, 0.455, 'neutro', 76.29, 11.92, 23.26, '#e1b392', 'swatch', 0.88, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1540998/2.3348901792325.jpg?v=639084258812600000'),
  ('3 Warm', '3 Warm', '3348901792332', 9, 0.455, 'quente', 79.81, 19.66, 29.5, '#fab790', 'swatch', 0.91, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1541006/2.3348901792332.jpg?v=639084258816500000'),
  ('3 Warm Peach', '3 Warm Peach', '3348901792356', 10, 0.455, 'quente', 76.27, 13.38, 22.97, '#e3b292', 'swatch', 0.98, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1540923/2.3348901792356.jpg?v=639084256371900000'),
  ('4 Neutral', '4 Neutral', '3348901792400', 11, 0.545, 'neutro', 75.63, 21.8, 33.8, '#f3aa7d', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1540939/2.3348901792400.jpg?v=639084256373800000'),
  ('4.5 Neutral', '4.5 Neutral', '3348901792363', 12, 0.636, 'neutro', 68.5, 26.92, 42.01, '#e8935c', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1540931/2.3348901792363.jpg?v=639084256373170000'),
  ('5 Neutral', '5 Neutral', '3348901792448', 13, 0.727, 'neutro', 60.54, 30.49, 43.6, '#d57b46', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1540947/2.3348901792448.jpg?v=639084256374570000'),
  ('6 Neutral', '6 Neutral', '3348901793100', 14, 0.818, 'neutro', 52.26, 21.52, 31.24, '#ad6d48', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1540955/2.3348901793100.jpg?v=639084256375200000'),
  ('7 Neutral', '7 Neutral', '3348901793131', 15, 0.909, 'neutro', 49.07, 29.49, 32.95, '#af5f3e', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1540963/2.3348901793131.jpg?v=639084256375830000'),
  ('8 Neutral', '8 Neutral', '3348901793155', 16, 1, 'neutro', 43.45, 28.55, 30.69, '#9d5235', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1540971/2.3348901793155.jpg?v=639084256376430000')
) as v (codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
join public.linhas l on l.loja_id is null and l.nome = 'Forever Skin Wear'
join public.marcas m on m.id = l.marca_id and lower(m.nome) = lower('Dior')
on conflict (linha_id, codigo) do update set nome = excluded.nome, ean = excluded.ean, posicao = excluded.posicao, profundidade = excluded.profundidade, subtom = excluded.subtom, lab_l = excluded.lab_l, lab_a = excluded.lab_a, lab_b = excluded.lab_b, hex = excluded.hex, cor_origem = excluded.cor_origem, cor_confianca = excluded.cor_confianca, swatch_url = excluded.swatch_url
where not exists (select 1 from public.linhas a where a.id = tons.linha_id and a.ativa);

-- Guerlain Terracotta Le Teint: 30 Tons
insert into public.tons (linha_id, codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
select l.id, v.codigo::text, v.nome::text, v.ean::text, v.posicao::integer, v.profundidade::numeric, v.subtom::text, v.lab_l::real, v.lab_a::real, v.lab_b::real, v.hex::text, v.cor_origem::text, v.cor_confianca::numeric, v.swatch_url::text
from (values
  ('0C', '0C', '3346470438392', 0, 0, 'frio', 85.57, 10.4, 19.33, '#f7ceb2', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/714967/base-liquida-guerlain-terracotta-le-teint--9-.jpg?v=638688298248330000'),
  ('0N', '0N', '3346470438422', 1, 0, 'neutro', 86.42, 7.68, 21.54, '#f6d2b0', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/715003/base-liquida-guerlain-terracotta-le-teint--11-.jpg?v=638688298252200000'),
  ('0.5N', '0.5N', '3346470438439', 2, 0.067, 'neutro', 86.38, 7.42, 22.54, '#f6d2ae', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/581778/base-liquida-facial-guerlain-terracotta-le-teint--7-.jpg?v=638881932538200000'),
  ('0.5W', '0.5W', '3346470438583', 3, 0.067, 'quente', 88.85, 7.33, 22.39, '#fdd9b5', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/582284/base-liquida-facial-guerlain-terracotta-le-teint--9-.jpg?v=638881932539000000'),
  ('1C', '1C', '3346470438415', 4, 0.133, 'frio', 84.52, 11.71, 22.63, '#f8caa9', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/714976/base-liquida-guerlain-terracotta-le-teint--9-.jpg?v=638688298249430000'),
  ('1N', '1N', '3346470438446', 5, 0.133, 'neutro', 82.32, 11.46, 24.28, '#f2c4a0', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/715012/base-liquida-guerlain-terracotta-le-teint--11-.jpg?v=638688298253000000'),
  ('1W', '1W', '3346470438606', 6, 0.133, 'quente', 85.82, 9.49, 24.44, '#f9cfa9', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/582295/base-liquida-facial-guerlain-terracotta-le-teint--4-.jpg?v=638881932539300000'),
  ('1.5N', '1.5N', '3346470438453', 7, 0.2, 'neutro', 80.14, 12.51, 29.74, '#f0bd90', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/715021/base-liquida-guerlain-terracotta-le-teint--9-.jpg?v=638688298253600000'),
  ('2C', '2C', '3346470439818', 8, 0.267, 'frio', 78.63, 15.51, 26.64, '#efb792', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/714985/base-liquida-guerlain-terracotta-le-teint--9-.jpg?v=638688298250200000'),
  ('2N', '2N', '3346470438460', 9, 0.267, 'neutro', 81.05, 13.41, 27.31, '#f3bf97', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/715030/base-liquida-guerlain-terracotta-le-teint--11-.jpg?v=638688298254230000'),
  ('2W', '2W', '3346470438613', 10, 0.267, 'quente', 76.15, 14.12, 30.09, '#e7b185', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/715084/base-liquida-guerlain-terracotta-le-teint--9-.jpg?v=638688298259570000'),
  ('2.5N', '2.5N', '3346470439832', 11, 0.333, 'neutro', 78.9, 13.56, 27.49, '#edb991', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/715039/base-liquida-guerlain-terracotta-le-teint--9-.jpg?v=638688298254870000'),
  ('3C', '3C', '3346470439825', 12, 0.4, 'frio', 76.89, 17.24, 27.46, '#edb18c', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/714994/base-liquida-guerlain-terracotta-le-teint--9-.jpg?v=638688298251130000'),
  ('3N', '3N', '3346470438477', 13, 0.4, 'neutro', 74.53, 16.5, 30.06, '#e6ab81', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/715048/base-liquida-guerlain-terracotta-le-teint--11-.jpg?v=638688298256100000'),
  ('3W', '3W', '3346470439849', 14, 0.4, 'quente', 77.02, 16.08, 30.83, '#edb286', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/715093/base-liquida-guerlain-terracotta-le-teint--9-.jpg?v=638688298260330000'),
  ('3.5N', '3.5N', '3346470438484', 15, 0.467, 'neutro', 74.71, 17.09, 31.4, '#e8ab7f', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/715057/base-liquida-guerlain-terracotta-le-teint--9-.jpg?v=638688298257530000'),
  ('3.5W', '3.5W', '3346470438620', 16, 0.467, 'quente', 74.84, 15.88, 35.26, '#e8ac78', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/582306/base-liquida-facial-guerlain-terracotta-le-teint---8-.jpg?v=638881932539770000'),
  ('4N', '4N', '3346470438491', 17, 0.533, 'neutro', 64.82, 20.84, 32.58, '#d18e64', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/715066/base-liquida-guerlain-terracotta-le-teint--11-.jpg?v=638688298258170000'),
  ('4W', '4W', '3346470438637', 18, 0.533, 'quente', 69.35, 19.15, 35.93, '#dd9b69', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/715102/base-liquida-guerlain-terracotta-le-teint--9-.jpg?v=638688298260800000'),
  ('4.5N', '4.5N', '3346470438507', 19, 0.6, 'neutro', 60.46, 22.95, 34.98, '#c88155', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/715075/base-liquida-guerlain-terracotta-le-teint--9-.jpg?v=638688298258930000'),
  ('4.5W', '4.5W', '3346470438644', 20, 0.6, 'quente', 57.27, 22.46, 38.86, '#bf7946', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/715111/base-liquida-guerlain-terracotta-le-teint--9-.jpg?v=638688298262070000'),
  ('5N', '5N', '3346470438514', 21, 0.667, 'neutro', 54.7, 25.94, 34.05, '#bb7049', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/582323/base-liquida-facial-guerlain-terracotta-le-teint--7-.jpg?v=638881932540070000'),
  ('5W', '5W', '3346470438651', 22, 0.667, 'quente', 48.81, 22.39, 33.42, '#a5643c', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/715120/base-liquida-guerlain-terracotta-le-teint--9-.jpg?v=638688298262830000'),
  ('6n', '6n', '3346470438521', 23, 0.733, 'neutro', 50.16, 25.44, 33.63, '#ad653f', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/582343/base-liquida-facial-guerlain-terracotta-le-teint--2-.jpg?v=638881932541000000'),
  ('6W', '6W', '3346470438668', 24, 0.733, 'quente', 46.71, 25.9, 35.29, '#a45c34', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/715129/base-liquida-guerlain-terracotta-le-teint--9-.jpg?v=638688298263600000'),
  ('6.5N', '6.5N', '3346470438538', 25, 0.8, 'neutro', 44.22, 24.86, 28.66, '#9a573a', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/582333/base-liquida-facial-guerlain-terracotta-le-teint--2-.jpg?v=638881932540530000'),
  ('7n', '7n', '3346470438545', 26, 0.867, 'neutro', 38.74, 21.05, 21.73, '#844d39', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/582354/base-liquida-facial-guerlain-terracotta-le-teint--3-.jpg?v=638881932541170000'),
  ('7W', '7W', '3346470438675', 27, 0.867, 'quente', 38.88, 21.18, 27.3, '#864d30', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/715138/base-liquida-guerlain-terracotta-le-teint--9-.jpg?v=638688298264700000'),
  ('8n', '8n', '3346470438569', 28, 0.933, 'neutro', 34.33, 22.95, 24.36, '#7b412b', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/582365/base-liquida-facial-guerlain-terracotta-le-teint--3-.jpg?v=638881932541500000'),
  ('9N', '9N', '3346470438576', 29, 1, 'neutro', 23.81, 18.05, 18.95, '#582d1d', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/582377/base-liquida-facial-guerlain-terracotta-le-teint--2-.jpg?v=638881932541800000')
) as v (codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
join public.linhas l on l.loja_id is null and l.nome = 'Terracotta Le Teint'
join public.marcas m on m.id = l.marca_id and lower(m.nome) = lower('Guerlain')
on conflict (linha_id, codigo) do update set nome = excluded.nome, ean = excluded.ean, posicao = excluded.posicao, profundidade = excluded.profundidade, subtom = excluded.subtom, lab_l = excluded.lab_l, lab_a = excluded.lab_a, lab_b = excluded.lab_b, hex = excluded.hex, cor_origem = excluded.cor_origem, cor_confianca = excluded.cor_confianca, swatch_url = excluded.swatch_url
where not exists (select 1 from public.linhas a where a.id = tons.linha_id and a.ativa);

-- Catharine Hill Angel Wings Alta Cobertura: 21 Tons
insert into public.tons (linha_id, codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
select l.id, v.codigo::text, v.nome::text, v.ean::text, v.posicao::integer, v.profundidade::numeric, v.subtom::text, v.lab_l::real, v.lab_a::real, v.lab_b::real, v.hex::text, v.cor_origem::text, v.cor_confianca::numeric, v.swatch_url::text
from (values
  ('A0', 'A0', '7898600996181', 0, 0, null, 89.74, 5.76, 14.7, '#f8ddc6', 'swatch', 0.42, 'https://tfdidx.vteximg.com.br/arquivos/ids/158118/tom-base-alta-cobertura-angel-wings-catharine-hill-a0.png?v=638990986388370000'),
  ('A0.5', 'A0.5', '7898600996198', 1, 0.05, null, 75.32, 5.44, 5.7, '#c8b6af', 'swatch', 1, 'https://tfdidx.vteximg.com.br/arquivos/ids/158119/base-alta-cobertura-angel-wings-catharine-hill-a0.5.png?v=638990986562530000'),
  ('A1', 'A1', '7898600994125', 2, 0.1, null, 72.79, 10.72, 10.98, '#ceab9f', 'swatch', 0.77, 'https://tfdidx.vteximg.com.br/arquivos/ids/157961/base-alta-cobertura-angel-wings-catharine-hill-a1.png?v=638870626947870000'),
  ('A2', 'A2', '7898600994132', 3, 0.15, null, 69.05, 10.23, 12.74, '#c4a192', 'swatch', 0.78, 'https://tfdidx.vteximg.com.br/arquivos/ids/157966/base-alta-cobertura-angel-wings-catharine-hill-a2.png?v=638870626948170000'),
  ('A3', 'A3', '7898600994149', 4, 0.2, null, 69.19, 11.16, 11.05, '#c5a195', 'swatch', 0.76, 'https://tfdidx.vteximg.com.br/arquivos/ids/157895/base-alta-cobertura-angel-wings-catharine-hill-a3.png?v=638869781401500000'),
  ('A3.5', 'A3.5', '7898600996204', 5, 0.25, null, 72.79, 5.74, 4.51, '#c1afab', 'swatch', 0.58, 'https://tfdidx.vteximg.com.br/arquivos/ids/158123/base-alta-cobertura-angel-wings-catharine-hill-a3.5.png?v=638990986771870000'),
  ('A4', 'A4', '7898600994156', 6, 0.3, null, 65.83, 13.74, 17.77, '#c39681', 'swatch', 0.74, 'https://tfdidx.vteximg.com.br/arquivos/ids/157902/base-alta-cobertura-angel-wings-catharine-hill-a4.png?v=638869781401970000'),
  ('A4.5', 'A4.5', '7898600996211', 7, 0.35, null, 67.35, 8.24, 7.2, '#b89f97', 'swatch', 0.96, 'https://tfdidx.vteximg.com.br/arquivos/ids/158127/base-alta-cobertura-angel-wings-catharine-hill-a4.5.png?v=638990986946630000'),
  ('A5', 'A5', '7898600994163', 8, 0.4, null, 64.28, 14.63, 14.51, '#be9283', 'swatch', 0.71, 'https://tfdidx.vteximg.com.br/arquivos/ids/157909/base-alta-cobertura-angel-wings-catharine-hill-a5.png?v=638869781402270000'),
  ('A5.5', 'A5.5', '7898600996228', 9, 0.45, null, 48.4, 17.42, 22.97, '#9a674d', 'swatch', 0.42, 'https://tfdidx.vteximg.com.br/arquivos/ids/158134/tom-base-alta-cobertura-angel-wings-catharine-hill-a5.5.png?v=639075576450930000'),
  ('A6', 'A6', '7898600994170', 10, 0.5, null, 62.5, 14.05, 9.79, '#b68e86', 'swatch', 0.7, 'https://tfdidx.vteximg.com.br/arquivos/ids/157916/base-alta-cobertura-angel-wings-catharine-hill-a6.png?v=638869781402730000'),
  ('A6.5', 'A6.5', '7898600996235', 11, 0.55, null, 50.35, 15.22, 31.24, '#9f6d43', 'swatch', 0.42, 'https://tfdidx.vteximg.com.br/arquivos/ids/158400/tom-base-alta-cobertura-angel-wings-catharine-hill-a6.5.png?v=639071208442100000'),
  ('A7', 'A7', '7898600994187', 12, 0.6, null, 63.15, 14.25, 15.38, '#bb8f7e', 'swatch', 0.71, 'https://tfdidx.vteximg.com.br/arquivos/ids/158430/base-alta-cobertura-angel-wings-catharine-hill-a7.png?v=639075481669130000'),
  ('A7.5', 'A7.5', '7898600995641', 13, 0.65, null, 57.38, 11.64, 6.31, '#a2827f', 'swatch', 0.48, 'https://tfdidx.vteximg.com.br/arquivos/ids/158439/base-alta-cobertura-angel-wings-catharine-hill-a7.5.png?v=639075573756500000'),
  ('A8', 'A8', '7898600994194', 14, 0.7, null, 41.01, 29.58, 34.38, '#984b29', 'swatch', 0.42, 'https://tfdidx.vteximg.com.br/arquivos/ids/157934/tom-base-alta-cobertura-angel-wings-catharine-hill-a8.png?v=638869781405670000'),
  ('A8.5', 'A8.5', '7898600996273', 15, 0.75, null, 33.45, 26.45, 25.18, '#7d3c28', 'swatch', 0.42, 'https://tfdidx.vteximg.com.br/arquivos/ids/158146/tom-base-alta-cobertura-angel-wings-catharine-hill-a8.5.png?v=638990987706170000'),
  ('A9', 'A9', '7898600994200', 16, 0.8, null, 41.88, 27.34, 35.87, '#984f28', 'swatch', 0.42, 'https://tfdidx.vteximg.com.br/arquivos/ids/157941/tom-base-alta-cobertura-angel-wings-catharine-hill-a9.png?v=638869781406130000'),
  ('A9.5', 'A9.5', '7898600996280', 17, 0.85, null, 27.43, 25.36, 24.02, '#6b2f1d', 'swatch', 0.42, 'https://tfdidx.vteximg.com.br/arquivos/ids/158150/tom-base-alta-cobertura-angel-wings-catharine-hill-a9.5.png?v=638990987868400000'),
  ('A10', 'A10', '7898600994217', 18, 0.9, null, 29.53, 27.09, 31.84, '#743214', 'swatch', 0.42, 'https://tfdidx.vteximg.com.br/arquivos/ids/157948/tom-base-alta-cobertura-angel-wings-catharine-hill-a10.png?v=638869781406930000'),
  ('A10.5', 'A10.5', '7898600996303', 19, 0.95, null, 25.38, 21.25, 19.9, '#602e1f', 'swatch', 0.42, 'https://tfdidx.vteximg.com.br/arquivos/ids/158154/tom-base-alta-cobertura-angel-wings-catharine-hill-a10.5.png?v=638990988083930000'),
  ('A11', 'A11', '7898600996297', 20, 1, null, 20.53, 16.76, 13.8, '#4d271e', 'swatch', 0.42, 'https://tfdidx.vteximg.com.br/arquivos/ids/158158/tom-base-alta-cobertura-angel-wings-catharine-hill-a11.png?v=638990988272930000')
) as v (codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
join public.linhas l on l.loja_id is null and l.nome = 'Angel Wings Alta Cobertura'
join public.marcas m on m.id = l.marca_id and lower(m.nome) = lower('Catharine Hill')
on conflict (linha_id, codigo) do update set nome = excluded.nome, ean = excluded.ean, posicao = excluded.posicao, profundidade = excluded.profundidade, subtom = excluded.subtom, lab_l = excluded.lab_l, lab_a = excluded.lab_a, lab_b = excluded.lab_b, hex = excluded.hex, cor_origem = excluded.cor_origem, cor_confianca = excluded.cor_confianca, swatch_url = excluded.swatch_url
where not exists (select 1 from public.linhas a where a.id = tons.linha_id and a.ativa);

-- Payot Matte Alta Cobertura: 9 Tons
insert into public.tons (linha_id, codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
select l.id, v.codigo::text, v.nome::text, v.ean::text, v.posicao::integer, v.profundidade::numeric, v.subtom::text, v.lab_l::real, v.lab_a::real, v.lab_b::real, v.hex::text, v.cor_origem::text, v.cor_confianca::numeric, v.swatch_url::text
from (values
  ('1', '1', '7896609550250', 0, 0, null, 80.14, 17.94, 16.14, '#f2baaa', 'swatch', 0.38, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/620944/base-matte-payot--2-.jpg?v=639305464183470000'),
  ('2', '2', '7896609550267', 1, 0.125, null, 68.39, 25.67, 27.78, '#e19476', 'swatch', 0.39, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4241799/base-matte-payot--2-.jpg?v=639305464184130000'),
  ('3', '3', '7896609550274', 2, 0.25, null, 66.75, 29.31, 31.35, '#e38d6c', 'swatch', 0.39, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4241801/base-matte-payot--4-.jpg?v=639305466003400000'),
  ('4', '4', '7896609550281', 3, 0.375, null, 66.35, 29.02, 28.36, '#e08c70', 'swatch', 0.39, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/620951/base-matte-payot--2-.jpg?v=639305464184570000'),
  ('5', '5', '7896609550298', 4, 0.5, null, 66.35, 29.02, 28.36, '#e08c70', 'swatch', 0.39, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/620956/base-matte-payot--2-.jpg?v=639305464184570000'),
  ('6', '6', '7896609550304', 5, 0.625, null, 61.44, 31.41, 32.23, '#d67d5d', 'swatch', 0.39, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/620965/base-matte-payot--2-.jpg?v=639305464184700000'),
  ('7', '7', '7896609550311', 6, 0.75, null, 57.21, 31.68, 29.83, '#c97257', 'swatch', 0.39, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/620970/base-matte-payot--2-.jpg?v=639305464184870000'),
  ('8', '8', '7896609550861', 7, 0.875, null, 41.58, 31.27, 30.03, '#9b4b32', 'swatch', 0.38, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/620974/base-matte-payot--2-.jpg?v=639305464184870000'),
  ('9', '9', '7896609550878', 8, 1, null, 32.5, 32.41, 28.71, '#823421', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/620978/base-matte-payot--2-.jpg?v=639305464185030000')
) as v (codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
join public.linhas l on l.loja_id is null and l.nome = 'Matte Alta Cobertura'
join public.marcas m on m.id = l.marca_id and lower(m.nome) = lower('Payot')
on conflict (linha_id, codigo) do update set nome = excluded.nome, ean = excluded.ean, posicao = excluded.posicao, profundidade = excluded.profundidade, subtom = excluded.subtom, lab_l = excluded.lab_l, lab_a = excluded.lab_a, lab_b = excluded.lab_b, hex = excluded.hex, cor_origem = excluded.cor_origem, cor_confianca = excluded.cor_confianca, swatch_url = excluded.swatch_url
where not exists (select 1 from public.linhas a where a.id = tons.linha_id and a.ativa);

-- Lancôme Teint Idole Ultra Wear: 38 Tons
insert into public.tons (linha_id, codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
select l.id, v.codigo::text, v.nome::text, v.ean::text, v.posicao::integer, v.profundidade::numeric, v.subtom::text, v.lab_l::real, v.lab_a::real, v.lab_b::real, v.hex::text, v.cor_origem::text, v.cor_confianca::numeric, v.swatch_url::text
from (values
  ('105W', '105W', '3614273792349', 0, 0, 'quente', 85.37, 13.26, 24.15, '#fecba8', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3018251/3614273792349_02.jpg?v=639232616194500000'),
  ('115C', '115C', '3614273792387', 1, 0.027, 'frio', 83, 11.41, 22.58, '#f3c6a5', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3018341/3614273792387_02--1-.jpg?v=639232644847730000'),
  ('205C', '205C', '3614273792462', 2, 0.054, 'frio', 84.34, 15.11, 26.2, '#ffc7a2', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3018363/3614273792462_02.jpg?v=639232644733370000'),
  ('210C', '210C', '3614273792486', 3, 0.081, 'frio', 79.97, 9.95, 20.96, '#e7bfa0', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4203213/3614273792486_02--1-.jpg?v=639304568677600000'),
  ('220C', '220C', '3614273792493', 4, 0.108, 'frio', 78.8, 11.96, 21.93, '#e7ba9b', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4203200/3614273792493_02.jpg?v=639304568974600000'),
  ('225N', '225N', '3614273792509', 5, 0.135, 'neutro', 81.5, 19.43, 27, '#febc99', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3019841/3614273792509_02.jpg?v=639232808456070000'),
  ('235N', '235N', '3614273792523', 6, 0.162, 'neutro', 79.55, 13.08, 23.54, '#ecbb9a', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3019967/3614273792523_02.jpg?v=639232818306100000'),
  ('245C', '245C', '3614273792547', 7, 0.189, 'frio', 81.11, 13.03, 25.83, '#f2c09a', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3019865/3614273792547_02.jpg?v=639232811386030000'),
  ('250W', '250W', '3614273792554', 8, 0.216, 'quente', 76.76, 11.09, 23.69, '#e1b592', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4203227/3614273792554_02.jpg?v=639304571004770000'),
  ('305N', '305N', '3614273792578', 9, 0.243, 'neutro', 80.4, 12.6, 25.5, '#efbe99', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3019937/3614273792578_02.jpg?v=639232815569570000'),
  ('315C', '315C', '3614273792585', 10, 0.27, 'frio', 73.75, 14.05, 26.22, '#deab86', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3019949/3614273792585_02.jpg?v=639232816047900000'),
  ('320C', '320C', '3614273792592', 11, 0.297, 'frio', 80.72, 18.36, 24.85, '#f9bb9b', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3019955/3614273792592_02.jpg?v=639232816524300000'),
  ('325C', '325C', '3614273792608', 12, 0.324, 'frio', 75.74, 17.78, 28.6, '#ebad87', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3019961/3614273792608_02.jpg?v=639232816949570000'),
  ('330N', '330N', '3614273792615', 13, 0.351, 'neutro', 72.27, 15.29, 23.97, '#dba686', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3019982/3614273792615_02.jpg?v=639232821973030000'),
  ('345N', '345N', '3614273792639', 14, 0.378, 'neutro', 77.02, 13.97, 28.88, '#e9b48a', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3020032/3614273792639_02.jpg?v=639232828837500000'),
  ('350N', '350N', '3614273792646', 15, 0.405, 'neutro', 77.11, 10.89, 26.24, '#e3b68e', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3019988/3614273792646_02.jpg?v=639232822482570000'),
  ('400W', '400W', '3614273792660', 16, 0.432, 'quente', 77.64, 11.06, 29.88, '#e6b789', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3019994/3614273792660_02.jpg?v=639232822917000000'),
  ('405W', '405W', '3614273792677', 17, 0.459, 'quente', 55.9, 19.44, 36.46, '#b67847', 'swatch', 0.98, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3020170/3614273792677_02.jpg?v=639232838606370000'),
  ('410N', '410N', '3614273792684', 18, 0.486, 'neutro', 61.89, 20.35, 38.04, '#c98653', 'swatch', 0.98, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3020176/3614273792684_02.jpg?v=639232839094070000'),
  ('415W', '415W', '3614273792691', 19, 0.514, 'quente', 64.72, 19.06, 32.23, '#ce8f64', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3020268/3614273792691_02.jpg?v=639232844175530000'),
  ('420W', '420W', '3614273792707', 20, 0.541, 'quente', 65.73, 17.2, 32.13, '#ce9367', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3020282/3614273792707_02.jpg?v=639232844590900000'),
  ('425C', '425C', '3614273792714', 21, 0.568, 'frio', 64.7, 19.12, 32.23, '#ce8f64', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3020182/3614273792714_02.jpg?v=639232839553530000'),
  ('430C', '430C', '3614273792721', 22, 0.595, 'frio', 63.41, 18.78, 27.25, '#c88c6a', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3020288/3614273792721_02.jpg?v=639232845093170000'),
  ('435C', '435C', '3614273792738', 23, 0.622, 'frio', 63.41, 18.78, 27.25, '#c88c6a', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3020294/3614273792738_02.jpg?v=639232846618000000'),
  ('440N', '440N', '3614273792745', 24, 0.649, 'neutro', 49, 21.34, 34.75, '#a4653a', 'swatch', 0.98, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3020300/3614273792745_02.jpg?v=639232847190900000'),
  ('445N', '445N', '3614273792752', 25, 0.676, 'neutro', 48.8, 19.68, 32.12, '#a1663e', 'swatch', 0.99, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3020306/3614273792752_02.jpg?v=639232847887070000'),
  ('450W', '450W', '3614273792769', 26, 0.703, 'quente', 53.4, 18.96, 31.46, '#ad724a', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3020312/3614273792769_02.jpg?v=639232848364130000'),
  ('455W', '455W', '3614273792776', 27, 0.73, 'quente', 49.02, 16.16, 26.51, '#9b6948', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3020188/3614273792776_02.jpg?v=639232839995870000'),
  ('500C', '500C', '3614273792783', 28, 0.757, 'frio', 43.07, 21.48, 30.15, '#935735', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1375697/base-liquida-lancome-teint-idole-ultra-wear--5-.jpg?v=639038451505600000'),
  ('505N', '505N', '3614273792790', 29, 0.784, 'neutro', 42.06, 15.22, 24.23, '#86593c', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3020351/3614273792790_02.jpg?v=639232852951300000'),
  ('510N', '510N', '3614273792806', 30, 0.811, 'neutro', 48.89, 21.17, 34.63, '#a4653a', 'swatch', 0.99, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3020397/3614273792806_02.jpg?v=639232853584700000'),
  ('515W', '515W', '3614273792813', 31, 0.838, 'quente', 39.59, 15.39, 26.18, '#805333', 'swatch', 0.99, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3020411/3614273792813_02.jpg?v=639232854255100000'),
  ('520W', '520W', '3614273792820', 32, 0.865, 'quente', 39.59, 15.39, 26.18, '#805333', 'swatch', 0.99, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3020417/3614273792820_02.jpg?v=639232855139200000'),
  ('530W', '530W', '3614273792837', 33, 0.892, 'quente', 36.3, 17.96, 28.13, '#7b4929', 'swatch', 0.99, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3020064/3614273792837_02.jpg?v=639232832210730000'),
  ('535N', '535N', '3614273792844', 34, 0.919, 'neutro', 31.97, 17.49, 23, '#6e4028', 'swatch', 0.98, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3020423/3614273792844_02.jpg?v=639232855835400000'),
  ('540C', '540C', '3614273792851', 35, 0.946, 'frio', 33.47, 13.52, 17.2, '#6b4634', 'swatch', 0.99, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3020429/3614273792851_02.jpg?v=639232856530900000'),
  ('555C', '555C', '3614274213966', 36, 0.973, 'frio', 18.61, 19.95, 20.96, '#4d200f', 'swatch', 0.98, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3020098/3614274213966_02.jpg?v=639232833235530000'),
  ('560C', '560C', '3614274213973', 37, 1, 'frio', 17.78, 14.1, 16.81, '#442314', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3020112/3614274213973_02.jpg?v=639232833705200000')
) as v (codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
join public.linhas l on l.loja_id is null and l.nome = 'Teint Idole Ultra Wear'
join public.marcas m on m.id = l.marca_id and lower(m.nome) = lower('Lancôme')
on conflict (linha_id, codigo) do update set nome = excluded.nome, ean = excluded.ean, posicao = excluded.posicao, profundidade = excluded.profundidade, subtom = excluded.subtom, lab_l = excluded.lab_l, lab_a = excluded.lab_a, lab_b = excluded.lab_b, hex = excluded.hex, cor_origem = excluded.cor_origem, cor_confianca = excluded.cor_confianca, swatch_url = excluded.swatch_url
where not exists (select 1 from public.linhas a where a.id = tons.linha_id and a.ativa);

-- Boca Rosa Base Líquida Matte: 50 Tons
insert into public.tons (linha_id, codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
select l.id, v.codigo::text, v.nome::text, v.ean::text, v.posicao::integer, v.profundidade::numeric, v.subtom::text, v.lab_l::real, v.lab_a::real, v.lab_b::real, v.hex::text, v.cor_origem::text, v.cor_confianca::numeric, v.swatch_url::text
from (values
  ('1', 'Magnólia', '7908847803699', 0, 0, null, 87.92, 8.72, 10.54, '#f5d6c9', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3760439/7908847803699_textura-base-liquida-matte-boca-rosa--1-.jpg?v=639288808249100000'),
  ('2', 'Taina', '7908847803705', 1, 0.02, null, 84.56, 6.46, 21.73, '#efceab', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3761054/base-liquida-matte-boca-rosa7908847803705_textura--1-.jpg?v=639288808888030000'),
  ('3', 'Ivonete', '7908847803712', 2, 0.041, null, 84.34, 8.08, 10.79, '#eacdbf', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3761058/base-liquida-matte-boca-rosa7908847803712_textura--1-.jpg?v=639288808888200000'),
  ('4', 'Marcela', '7908847803729', 3, 0.061, null, 85.14, 6.97, 19.69, '#f0cfb0', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3761062/base-liquida-matte-boca-rosa7908847803729_textura--1-.jpg?v=639288811829330000'),
  ('5', 'Larissa', '7908847803736', 4, 0.082, null, 84.8, 9, 15.52, '#f0cdb7', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3761164/base-liquida-matte-boca-rosa7908847803736_fechado--2-.jpg?v=639288813044770000'),
  ('6', 'Maria', '7908847803743', 5, 0.102, null, 80.96, 13.97, 17.67, '#efbfa9', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3761248/base-liquida-matte-boca-rosa7908847803743_A-D--4-.jpg?v=639288813892730000'),
  ('7', 'Andreza', '7908847803750', 6, 0.122, null, 81.05, 9.75, 24.76, '#ecc29c', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3761752/base-liquida-matte-boca-rosa7908847803750_textura--1-.jpg?v=639288814928770000'),
  ('8', 'Iris', '7908847803767', 7, 0.143, null, 81.31, 11.9, 22.8, '#efc1a0', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3761756/base-liquida-matte-boca-rosa7908847803767_textura--1-.jpg?v=639288816438070000'),
  ('9', 'Ana', '7908847803774', 8, 0.163, null, 80.34, 14.54, 24.5, '#f1bc9a', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3761774/base-liquida-matte-boca-rosa7908847803774_textura--1-.jpg?v=639288817227370000'),
  ('10', 'Beatriz', '7908847803781', 9, 0.184, null, 78.19, 10.63, 27.48, '#e6b98f', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3761778/base-liquida-matte-boca-rosa7908847803781_textura--1-.jpg?v=639288820678600000'),
  ('11', 'Bruna', '7908847803798', 10, 0.204, null, 76.91, 16.1, 24.73, '#eab291', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3762225/base-liquida-matte-boca-rosa7908847803798_A-D--4-.jpg?v=639288830781500000'),
  ('12', 'Alice', '7908847803804', 11, 0.224, null, 77.78, 11.19, 19.75, '#e2b89c', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3762455/base-liquida-matte-boca-rosa7908847803804_textura--1-.jpg?v=639288831556530000'),
  ('13', 'Monica', '7908847803811', 12, 0.245, null, 75.83, 17.44, 24.77, '#e9ae8e', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3762533/base-liquida-matte-boca-rosa7908847803811_A-D--4-.jpg?v=639288833794470000'),
  ('14', 'Francisca', '7908847803828', 13, 0.265, null, 77.33, 18.08, 31.61, '#f1b185', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3762537/base-liquida-matte-boca-rosa7908847803828_textura--1-.jpg?v=639288834193170000'),
  ('15', 'Gabriela', '7908847803835', 14, 0.286, null, 72.63, 25.59, 37.47, '#f19f6f', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3762541/base-liquida-matte-boca-rosa7908847803835_textura--1-.jpg?v=639288842519400000'),
  ('16', 'Antonia', '7908847803842', 15, 0.306, null, 75.03, 18.32, 31.76, '#ebab7f', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3762563/base-liquida-matte-boca-rosa7908847803842_textura--1-.jpg?v=639288843021400000'),
  ('17', 'Bianca', '7908847803859', 16, 0.327, null, 73.36, 20.98, 30.37, '#eaa57e', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3762599/base-liquida-matte-boca-rosa7908847803859_A-D--4-.jpg?v=639288843663030000'),
  ('18', 'Adriana', '7908847803866', 17, 0.347, null, 70.79, 21.27, 35.62, '#e49d6d', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3762605/base-liquida-matte-boca-rosa7908847803866_textura--1-.jpg?v=639288927603800000'),
  ('19', 'Carolina', '7908847803873', 18, 0.367, null, 72, 22.3, 33.34, '#e9a075', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3766752/base-liquida-matte-boca-rosa--3-.jpg?v=639288928105130000'),
  ('20', 'Juliana', '7908847803880', 19, 0.388, null, 70.87, 16.64, 31.42, '#dca175', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3766756/base-liquida-matte-boca-rosa--3-.jpg?v=639288928628800000'),
  ('21', 'Isabela', '7908847803897', 20, 0.408, null, 70.97, 13.65, 18.91, '#d2a48c', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3766760/base-liquida-matte-boca-rosa--3-.jpg?v=639288930042170000'),
  ('22', 'Mayara', '7908847803903', 21, 0.429, null, 63.07, 16.19, 27.16, '#c38d69', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3766764/base-liquida-matte-boca-rosa--3-.jpg?v=639288930101930000'),
  ('23', 'Angelica', '7908847803910', 22, 0.449, null, 62.08, 17.58, 32.2, '#c4895e', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3766768/base-liquida-matte-boca-rosa--4-.jpg?v=639288931382670000'),
  ('24', 'Cris', '7908847803927', 23, 0.469, null, 69.4, 16.82, 31.58, '#d89d71', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3766772/base-liquida-matte-boca-rosa--3-.jpg?v=639288931441530000'),
  ('25', 'Dayane', '7908847803934', 24, 0.49, null, 69.77, 16.74, 31.62, '#d99e72', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3766788/base-liquida-matte-boca-rosa--3-.jpg?v=639288954233200000'),
  ('26', 'Barbara', '7908847803941', 25, 0.51, null, 68.04, 12.68, 34.97, '#cf9c67', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3766792/base-liquida-matte-boca-rosa--4-.jpg?v=639288954974900000'),
  ('27', 'Alessandra', '7908847803958', 26, 0.531, null, 69.61, 18.44, 39.89, '#de9c62', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3766796/base-liquida-matte-boca-rosa--4-.jpg?v=639288956208300000'),
  ('28', 'Mariana', '7908847803965', 27, 0.551, null, 70.89, 19.18, 36.94, '#e29f6b', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3766800/base-liquida-matte-boca-rosa--3-.jpg?v=639288957713400000'),
  ('29', 'Heloisa', '7908847803972', 28, 0.571, null, 74, 15.23, 39.32, '#e6aa6e', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3766804/base-liquida-matte-boca-rosa--3-.jpg?v=639288959158830000'),
  ('30', 'Samanta', '7908847803989', 29, 0.592, null, 62.6, 18.45, 37.94, '#c98a54', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3766824/base-liquida-matte-boca-rosa--3-.jpg?v=639288959823500000'),
  ('31', 'Rafaela', '7908847803996', 30, 0.612, null, 69.73, 17.29, 43.67, '#de9d5b', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3766828/base-liquida-matte-boca-rosa--4-.jpg?v=639288960376870000'),
  ('32', 'Jenifer', '7908847804009', 31, 0.633, null, 66.17, 17.1, 37.47, '#d1945e', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3766832/base-liquida-matte-boca-rosa--3-.jpg?v=639288962222400000'),
  ('33', 'Sabrina', '7908847804016', 32, 0.653, null, 66.52, 22.92, 47.04, '#dd904d', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3766924/base-liquida-matte-boca-rosa--3-.jpg?v=639288963729100000'),
  ('34', 'Marcia', '7908847804023', 33, 0.673, null, 55, 22.83, 39.08, '#b97340', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3767018/base-liquida-matte-boca-rosa--4-.jpg?v=639288964303670000'),
  ('35', 'Carla', '7908847804030', 34, 0.694, null, 65.44, 19.64, 46.52, '#d5904b', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3767022/base-liquida-matte-boca-rosa--3-.jpg?v=639288964786400000'),
  ('36', 'Patricia', '7908847804047', 35, 0.714, null, 64.49, 19.6, 45.51, '#d28d4a', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3767030/base-liquida-matte-boca-rosa--3-.jpg?v=639288965620600000'),
  ('37', 'Amanda', '7908847804054', 36, 0.735, null, 55.92, 22.08, 36.77, '#ba7647', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3767034/base-liquida-matte-boca-rosa--3-.jpg?v=639288973723270000'),
  ('38', 'Giovana', '7908847804061', 37, 0.755, null, 53.12, 20.34, 39.11, '#b0703b', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3767039/base-liquida-matte-boca-rosa--4-.jpg?v=639288975225130000'),
  ('39', 'Jessica', '7908847804078', 38, 0.776, null, 56.64, 24.64, 41.76, '#c1763f', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3767043/base-liquida-matte-boca-rosa--3-.jpg?v=639288976385100000'),
  ('40', 'Vitoria', '7908847804085', 39, 0.796, null, 53.84, 27.82, 42.58, '#bd6c37', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3767047/base-liquida-matte-boca-rosa--3-.jpg?v=639288977532300000'),
  ('41', 'Joana', '7908847804092', 40, 0.816, null, 56.4, 27.16, 43.71, '#c4733b', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3767051/base-liquida-matte-boca-rosa--3-.jpg?v=639288979110830000'),
  ('42', 'Fernanda', '7908847804108', 41, 0.837, null, 48.69, 24.94, 39.16, '#a96231', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3767055/base-liquida-matte-boca-rosa--4-.jpg?v=639288979993970000'),
  ('43', 'Luiza', '7908847804115', 42, 0.857, null, 43.29, 22.94, 33.04, '#965630', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3767059/base-liquida-matte-boca-rosa--3-.jpg?v=639288980765100000'),
  ('44', 'Rosa', '7908847804122', 43, 0.878, null, 42.71, 22.46, 35.42, '#94552a', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3767063/base-liquida-matte-boca-rosa--3-.jpg?v=639288982148430000'),
  ('45', 'Aline', '7908847804139', 44, 0.898, null, 42.84, 23.08, 33.11, '#95552f', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3767071/base-liquida-matte-boca-rosa--3-.jpg?v=639288984007300000'),
  ('46', 'Letcia', '7908847804146', 45, 0.918, null, 33.26, 12.68, 19.42, '#6a4630', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3767075/base-liquida-matte-boca-rosa--4-.jpg?v=639288984568470000'),
  ('47', 'Renata', '7908847804153', 46, 0.939, null, 30.16, 20.7, 23.5, '#6d3923', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3767079/base-liquida-matte-boca-rosa--3-.jpg?v=639288984568630000'),
  ('48', 'Camila', '7908847804160', 47, 0.959, null, 30.11, 13.96, 17.67, '#633e2c', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3767083/base-liquida-matte-boca-rosa--3-.jpg?v=639288984568800000'),
  ('49', 'Julia', '7908847804177', 48, 0.98, null, 25.42, 14.6, 18.33, '#583321', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3767087/base-liquida-matte-boca-rosa--3-.jpg?v=639288984568930000'),
  ('50', 'Priscila', '7908847804184', 49, 1, null, 18.33, 13.2, 8.51, '#422521', 'swatch', 0.6, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3767091/base-liquida-matte-boca-rosa--2-.jpg?v=639288990817330000')
) as v (codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
join public.linhas l on l.loja_id is null and l.nome = 'Base Líquida Matte'
join public.marcas m on m.id = l.marca_id and lower(m.nome) = lower('Boca Rosa')
on conflict (linha_id, codigo) do update set nome = excluded.nome, ean = excluded.ean, posicao = excluded.posicao, profundidade = excluded.profundidade, subtom = excluded.subtom, lab_l = excluded.lab_l, lab_a = excluded.lab_a, lab_b = excluded.lab_b, hex = excluded.hex, cor_origem = excluded.cor_origem, cor_confianca = excluded.cor_confianca, swatch_url = excluded.swatch_url
where not exists (select 1 from public.linhas a where a.id = tons.linha_id and a.ativa);

-- Estée Lauder Double Wear: 30 Tons
insert into public.tons (linha_id, codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
select l.id, v.codigo::text, v.nome::text, v.ean::text, v.posicao::integer, v.profundidade::numeric, v.subtom::text, v.lab_l::real, v.lab_a::real, v.lab_b::real, v.hex::text, v.cor_origem::text, v.cor_confianca::numeric, v.swatch_url::text
from (values
  ('0N1 Alabaster', '0N1 Alabaster', '0887167495555', 0, 0, 'neutro', 82.3, 8.81, 13.55, '#e7c6b4', 'swatch', 0.91, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3015417/887167495555_s.jpg?v=639232162382800000'),
  ('1N0 Porcelain', '1N0 Porcelain', '0887167495463', 1, 0.125, 'neutro', 79.33, 10.62, 15.52, '#e3bda8', 'swatch', 0.91, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3015462/887167495463_s.jpg?v=639232164136130000'),
  ('1N1 Ivory Nude', '1N1 Ivory Nude', '0887167495241', 2, 0.125, 'neutro', 80.02, 11.52, 19.01, '#e9bea4', 'swatch', 0.9, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3015540/887167495241_s.jpg?v=639232169850000000'),
  ('1N2 Ecru', '1N2 Ecru', '0887167495586', 3, 0.125, 'neutro', 76.9, 9.81, 18.54, '#dcb79c', 'swatch', 0.89, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3015322/887167495586_s.jpg?v=639232160007230000'),
  ('1W0 Warm Porcelain', '1W0 Warm Porcelain', '0887167495517', 4, 0.125, 'quente', 79.97, 9.69, 23.32, '#e8bf9b', 'swatch', 0.86, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3015432/887167495517_s.jpg?v=639232162708030000'),
  ('1W1 Bone', '1W1 Bone', '0887167495098', 5, 0.125, 'quente', 78.38, 10.87, 23.49, '#e5ba97', 'swatch', 0.85, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3015329/887167495098_s.jpg?v=639232160380400000'),
  ('1W2 Sand', '1W2 Sand', '0887167495128', 6, 0.125, 'quente', 79.61, 10.08, 22.14, '#e7be9d', 'swatch', 0.86, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3015373/887167495128_s.jpg?v=639232161157600000'),
  ('2C0 Cool Vanilla', '2C0 Cool Vanilla', '0887167495180', 7, 0.25, 'frio', 81.46, 11.32, 18.23, '#ecc2a9', 'swatch', 0.87, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3015555/887167495180_s.jpg?v=639232170209000000'),
  ('2C1 Pure Beige', '2C1 Pure Beige', '0887167495258', 8, 0.25, 'frio', 77.15, 11.81, 20.21, '#e1b69a', 'swatch', 0.83, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3015532/887167495258_s.jpg?v=639232168981600000'),
  ('2N1 Desert Beige', '2N1 Desert Beige', '0887167495074', 9, 0.25, 'neutro', 79.04, 12.27, 22.02, '#e9bb9c', 'swatch', 0.85, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3015315/887167495074_s.jpg?v=639232159192430000'),
  ('2N2 Buff', '2N2 Buff', '0887167495470', 10, 0.25, 'neutro', 74.09, 11.94, 24.41, '#dbad8a', 'swatch', 0.84, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3015455/887167495470_s.jpg?v=639232163772900000'),
  ('2W1 Dawn', '2W1 Dawn', '0887167495173', 11, 0.25, 'quente', 74.45, 12.07, 23.85, '#dcae8c', 'swatch', 0.86, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3015576/887167495173_s.jpg?v=639232170621470000'),
  ('2W2 Rattan', '2W2 Rattan', '0887167495289', 12, 0.25, 'quente', 75.31, 9, 23.24, '#d9b28f', 'swatch', 0.84, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3015525/887167495289_s.jpg?v=639232168481770000'),
  ('3C1 Dusk', '3C1 Dusk', '0887167495111', 13, 0.375, 'frio', 75.29, 14.87, 23.38, '#e3af8f', 'swatch', 0.89, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3015344/887167495111_s.jpg?v=639232160740000000'),
  ('3N1 Ivory Beige', '3N1 Ivory Beige', '0887167495067', 14, 0.375, 'neutro', 71.12, 16.68, 23.78, '#daa284', 'swatch', 0.91, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3015308/887167495067_s.jpg?v=639232158815170000'),
  ('3N2 Wheat', '3N2 Wheat', '0887167495142', 15, 0.375, 'neutro', 70.07, 16.29, 26.48, '#d79f7c', 'swatch', 0.9, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3015410/887167495142_s.jpg?v=639232162093970000'),
  ('3W1 Tawny', '3W1 Tawny', '0887167495135', 16, 0.375, 'quente', 72.07, 16.57, 27.63, '#dea47f', 'swatch', 0.92, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3015380/887167495135_s.jpg?v=639232161603670000'),
  ('3W2 Cashew', '3W2 Cashew', '0887167495319', 17, 0.375, 'quente', 69.37, 15.96, 29.18, '#d69e75', 'swatch', 0.92, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3015518/887167495319_s.jpg?v=639232168060230000'),
  ('4C2 Auburn', '4C2 Auburn', '0887167495043', 18, 0.5, 'frio', 69.59, 19.13, 26.45, '#da9c7b', 'swatch', 0.91, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3015294/887167495043_s.jpg?v=639232156389200000'),
  ('4N1 Shell Beige', '4N1 Shell Beige', '0887167495036', 19, 0.5, 'neutro', 68.8, 17.81, 24.43, '#d59b7d', 'swatch', 0.92, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3015287/887167495036_s.jpg?v=639232155968430000'),
  ('4N2 Spiced Sand', '4N2 Spiced Sand', '0887167495326', 20, 0.5, 'neutro', 66, 17.47, 27.44, '#ce9470', 'swatch', 0.89, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3015511/887167495326_s.jpg?v=639232167679730000'),
  ('4W1 Honey Bronze', '4W1 Honey Bronze', '0887167495333', 21, 0.5, 'quente', 71.3, 15.43, 27.18, '#daa37e', 'swatch', 0.89, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3015504/887167495333_s.jpg?v=639232167087000000'),
  ('5N1.5 Maple', '5N1.5 Maple', '0887167495494', 22, 0.625, 'neutro', 57.95, 20.89, 30.62, '#bc7c57', 'swatch', 0.88, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3015448/887167495494_s.jpg?v=639232163476600000'),
  ('5W1.5 Cinnamon', '5W1.5 Cinnamon', '0887167495500', 23, 0.625, 'quente', 62.55, 20.05, 32.46, '#c9895f', 'swatch', 0.91, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3015440/887167495500_s.jpg?v=639232163124400000'),
  ('6N1 Mocha', '6N1 Mocha', '0887167495371', 24, 0.75, 'neutro', 54.96, 20.79, 25.79, '#b27558', 'swatch', 0.88, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3015490/887167495371_s.jpg?v=639232165981330000'),
  ('6W1 Sandalwood', '6W1 Sandalwood', '0887167495364', 25, 0.75, 'quente', 50.76, 21.6, 26.34, '#a86a4d', 'swatch', 0.87, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3015497/887167495364_s.jpg?v=639232166397030000'),
  ('7C1 Rich Mahogany', '7C1 Rich Mahogany', '0887167495449', 26, 0.875, 'frio', 36.47, 25.14, 22.61, '#834433', 'swatch', 0.94, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3015469/887167495449_s.jpg?v=639232164605400000'),
  ('7N1 Deep Amber', '7N1 Deep Amber', '0887167495418', 27, 0.875, 'neutro', 42.43, 23.57, 24.94, '#92543c', 'swatch', 0.91, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3015483/887167495418_s.jpg?v=639232165427030000'),
  ('8C1 Rich Java', '8C1 Rich Java', '0887167495050', 28, 1, 'frio', 29.7, 22.85, 18.26, '#6d372b', 'swatch', 0.98, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3015301/887167495050_s.jpg?v=639232156978300000'),
  ('8N1 Espresso', '8N1 Espresso', '0887167495425', 29, 1, 'neutro', 37.08, 19.74, 18.37, '#7d4a3b', 'swatch', 0.94, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3015476/887167495425_s.jpg?v=639232165019700000')
) as v (codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
join public.linhas l on l.loja_id is null and l.nome = 'Double Wear'
join public.marcas m on m.id = l.marca_id and lower(m.nome) = lower('Estée Lauder')
on conflict (linha_id, codigo) do update set nome = excluded.nome, ean = excluded.ean, posicao = excluded.posicao, profundidade = excluded.profundidade, subtom = excluded.subtom, lab_l = excluded.lab_l, lab_a = excluded.lab_a, lab_b = excluded.lab_b, hex = excluded.hex, cor_origem = excluded.cor_origem, cor_confianca = excluded.cor_confianca, swatch_url = excluded.swatch_url
where not exists (select 1 from public.linhas a where a.id = tons.linha_id and a.ativa);

-- Shiseido Synchro Skin Radiant Lifting: 19 Tons
insert into public.tons (linha_id, codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
select l.id, v.codigo::text, v.nome::text, v.ean::text, v.posicao::integer, v.profundidade::numeric, v.subtom::text, v.lab_l::real, v.lab_a::real, v.lab_b::real, v.hex::text, v.cor_origem::text, v.cor_confianca::numeric, v.swatch_url::text
from (values
  ('120', '120', '0729238215955', 0, 0, null, 84.41, 6.58, 23.71, '#efcda6', 'swatch', 0.94, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1603564/729238215955---RADIANT_LIFTING-Ivory120---imagem-2.jpg?v=639092927352330000'),
  ('130', '130', '0729238215962', 1, 0.056, null, 79.65, 10.65, 28, '#ebbd92', 'swatch', 0.93, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/2070229/729238215962--1-.jpg?v=639142779356200000'),
  ('160', '160', '0729238215993', 2, 0.111, null, 76.56, 9.6, 28.93, '#e0b588', 'swatch', 0.91, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1603566/729238215993-RADIANT_LIFTING-Shell_160_imagem-2.jpg?v=639117073343730000'),
  ('220', '220', '0729238216426', 3, 0.167, null, 77.05, 10.61, 26, '#e2b68f', 'swatch', 0.95, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1603530/729238216426-RADIANT_LIFTING_Linen_220_imagem-2.jpg?v=639092919575830000'),
  ('230', '230', '0729238216433', 4, 0.222, null, 71.8, 11.6, 29.36, '#d6a77b', 'swatch', 0.9, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1603548/729238216433-RADIANT_LIFTING_Alder_230_imagem-2.jpg?v=639092921175730000'),
  ('240', '240', '0729238216440', 5, 0.278, null, 71.66, 11.33, 24.3, '#d3a784', 'swatch', 0.92, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1603550/729238216440-RADIANT_LIFTING_Quartz_240_imagem-2.jpg?v=639092921954930000'),
  ('250', '250', '0729238216877', 6, 0.333, null, 75.21, 8.88, 31.17, '#dcb280', 'swatch', 0.93, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/2070298/729238216877--1-1.jpg?v=639142781683300000'),
  ('260', '260', '0729238216884', 7, 0.389, null, 71.46, 9.7, 24.39, '#d0a883', 'swatch', 0.94, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1603552/729238216884-RADIANT_LIFTING_Cashmere_260_imagem-2.jpg?v=639092922829670000'),
  ('310', '310', '0729238216891', 8, 0.444, null, 71.22, 11.03, 26.34, '#d2a67f', 'swatch', 0.94, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/2070307/729238216891.jpg?v=639142786733630000'),
  ('320', '320', '0729238216976', 9, 0.5, null, 70.15, 11.5, 30.32, '#d1a375', 'swatch', 0.91, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1603554/729238216976-RADIANT_LIFTING_Pine_320_imagem-2.jpg?v=639092923685630000'),
  ('330', '330', '0729238216983', 10, 0.556, null, 68.17, 10.28, 27.67, '#c99e75', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1603556/729238216983-RADIANT_LIFTING_Bamboo_330_imagem-2.jpg?v=639092924315200000'),
  ('350', '350', '0729238217003', 11, 0.611, null, 62.63, 13.99, 29.83, '#bf8d63', 'swatch', 0.88, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1603558/729238217003-RADIANT_LIFTING_Maple_350_imagem-2.jpg?v=639092925007770000'),
  ('410', '410', '0729238217638', 12, 0.667, null, 53.31, 18.51, 30.37, '#ac724c', 'swatch', 0.8, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1603560/729238217638-RADIANT_LIFTING_Sunstone_410_imagem-2.jpg?v=639092925649870000'),
  ('430', '430', '0729238217669', 13, 0.722, null, 49.47, 21.48, 31.3, '#a56641', 'swatch', 0.78, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/2070396/729238217669--1-.jpg?v=639142790619100000'),
  ('440', '440', '0729238217676', 14, 0.778, null, 48.65, 19.13, 34.36, '#a0663a', 'swatch', 0.75, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1603562/729238217676-RADIANT_LIFTING_Amber_440_imagem-2.jpg?v=639092926641370000'),
  ('450', '450', '0729238217683', 15, 0.833, null, 45.93, 25.97, 28.65, '#a05a3e', 'swatch', 0.77, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/2070405/729238217683-1--2-.jpg?v=639142792293500000'),
  ('510', '510', '0729238217805', 16, 0.889, null, 42.72, 18.24, 30.77, '#8e5832', 'swatch', 0.73, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/2070419/729238217805--2-.jpg?v=639142795338330000'),
  ('530', '530', '0729238217836', 17, 0.944, null, 33.33, 20.8, 24.39, '#764029', 'swatch', 0.64, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/2070472/729238217836-1--1-.jpg?v=639142799887300000'),
  ('550', '550', '0729238217850', 18, 1, null, 27.18, 25.71, 22.99, '#6b2e1e', 'swatch', 0.66, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1603511/729238217850-RADIANT_LIFTING_Jasper_550_imagem-2.jpg?v=639092918489230000')
) as v (codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
join public.linhas l on l.loja_id is null and l.nome = 'Synchro Skin Radiant Lifting'
join public.marcas m on m.id = l.marca_id and lower(m.nome) = lower('Shiseido')
on conflict (linha_id, codigo) do update set nome = excluded.nome, ean = excluded.ean, posicao = excluded.posicao, profundidade = excluded.profundidade, subtom = excluded.subtom, lab_l = excluded.lab_l, lab_a = excluded.lab_a, lab_b = excluded.lab_b, hex = excluded.hex, cor_origem = excluded.cor_origem, cor_confianca = excluded.cor_confianca, swatch_url = excluded.swatch_url
where not exists (select 1 from public.linhas a where a.id = tons.linha_id and a.ativa);

-- Océane Skin Foundation: 11 Tons
insert into public.tons (linha_id, codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
select l.id, v.codigo::text, v.nome::text, v.ean::text, v.posicao::integer, v.profundidade::numeric, v.subtom::text, v.lab_l::real, v.lab_a::real, v.lab_b::real, v.hex::text, v.cor_origem::text, v.cor_confianca::numeric, v.swatch_url::text
from (values
  ('110F', '110F', '7908725500016', 0, 0, null, 58.9, 9.73, 14.98, '#a88774', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/576735/base-liquida-oceane-skin-foundation--3-.jpg?v=638621828075130000'),
  ('210L', '210L', '7908725500023', 1, 0.1, null, 55.65, 10.5, 18.41, '#a27e66', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/576741/base-liquida-oceane-skin-foundation1--3-.jpg?v=638621828075600000'),
  ('230L', '230L', '7908725500030', 2, 0.2, null, 63.64, 10.03, 17.84, '#b7937b', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/576747/base-liquida-oceane-skin-foundation2--3-.jpg?v=638621828075770000'),
  ('300M', '300M', '7908725500047', 3, 0.3, null, 52.02, 14.75, 19.77, '#9f725b', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/576753/base-liquida-oceane-skin-foundation3--3-.jpg?v=638621828075930000'),
  ('315M', '315M', '7908725500054', 4, 0.4, null, 60.83, 10.39, 15.57, '#af8c78', 'swatch', 0.91, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/576760/7908725500054-BASE-315M_-1-textura.jpg?v=638621828076530000'),
  ('340M', '340M', '7908725501891', 5, 0.5, null, 63.85, 15.91, 29.1, '#c68f68', 'swatch', 0.41, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/652851/base-liquida-oceane-skin-foundation-20-3-.jpg.jpg?v=638621828077970000'),
  ('400M', '400M', '7908725500061', 6, 0.6, null, 43.36, 17.08, 20.73, '#8b5b45', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/576765/base-liquida-oceane-skin-foundation5--3-.jpg?v=638621828076870000'),
  ('420T', '420T', '7908725500078', 7, 0.7, null, 36.69, 19.88, 21.94, '#7d4934', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/576789/base-liquida-oceane-skin-foundation6--5-.jpg?v=638621828077000000'),
  ('440T', '440T', '7908725500085', 8, 0.8, null, 41.29, 20.96, 25.78, '#8c5338', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/576799/base-liquida-oceane-skin-foundation7--3-.jpg?v=638621828077170000'),
  ('500D', '500D', '7908725500092', 9, 0.9, null, 38.17, 19.49, 17.71, '#7f4d3e', 'swatch', 0.47, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/579207/base-liquida-oceane-skin-foundation--2-.jpg?v=638621828077330000'),
  ('550D', '550D', '7908725500108', 10, 1, null, 28.45, 11.67, 12.13, '#5a3c31', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/576824/base-liquida-oceane-skin-foundation8--2-.jpg?v=638621828077500000')
) as v (codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
join public.linhas l on l.loja_id is null and l.nome = 'Skin Foundation'
join public.marcas m on m.id = l.marca_id and lower(m.nome) = lower('Océane')
on conflict (linha_id, codigo) do update set nome = excluded.nome, ean = excluded.ean, posicao = excluded.posicao, profundidade = excluded.profundidade, subtom = excluded.subtom, lab_l = excluded.lab_l, lab_a = excluded.lab_a, lab_b = excluded.lab_b, hex = excluded.hex, cor_origem = excluded.cor_origem, cor_confianca = excluded.cor_confianca, swatch_url = excluded.swatch_url
where not exists (select 1 from public.linhas a where a.id = tons.linha_id and a.ativa);

-- Boca Rosa Stick Pele: 50 Tons
insert into public.tons (linha_id, codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
select l.id, v.codigo::text, v.nome::text, v.ean::text, v.posicao::integer, v.profundidade::numeric, v.subtom::text, v.lab_l::real, v.lab_a::real, v.lab_b::real, v.hex::text, v.cor_origem::text, v.cor_confianca::numeric, v.swatch_url::text
from (values
  ('BR01', 'BR01', '7908847800001', 0, 0, null, 81.96, 7.71, 17.14, '#e7c6ac', 'swatch', 0.39, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729283/STICKPELE-BR01-7908847800001-TXT-jpg.jpg?v=638724519985500000'),
  ('BR02', 'BR02', '7908847800018', 1, 0.02, null, 76.12, 15.53, 25.59, '#e7b08d', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729294/BOCAROSA-MURACA4904-jpg.jpg?v=639193145511800000'),
  ('BR03', 'BR03', '7908847800025', 2, 0.041, null, 76.16, 15.57, 25.29, '#e7b08e', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4194652/base-multifuncional-boca-rosa-stick-pele--8--jpg.jpg?v=639304447673500000'),
  ('BR04', 'BR04', '7908847800032', 3, 0.061, null, 76.12, 15.53, 25.59, '#e7b08d', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729310/base-multifuncional-boca-rosa-stick-pele--8--jpg.jpg?v=639193145512430000'),
  ('BR05', 'BR05', '7908847800049', 4, 0.082, null, 76.12, 15.53, 25.59, '#e7b08d', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729318/base-multifuncional-boca-rosa-stick-pele--8--jpg.jpg?v=639193145512730000'),
  ('BR06', 'BR06', '7908847800056', 5, 0.102, null, 76.12, 15.53, 25.59, '#e7b08d', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729326/base-multifuncional-boca-rosa-stick-pele--8--jpg.jpg?v=639193145513030000'),
  ('BR07', 'BR07', '7908847800063', 6, 0.122, null, 76.12, 15.53, 25.59, '#e7b08d', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729334/base-multifuncional-boca-rosa-stick-pele--8--jpg.jpg?v=639193145513670000'),
  ('BR08', 'BR08', '7908847800070', 7, 0.143, null, 76.12, 15.53, 25.59, '#e7b08d', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729342/base-multifuncional-boca-rosa-stick-pele--8--jpg.jpg?v=639193145514130000'),
  ('BR09', 'BR09', '7908847800087', 8, 0.163, null, 76.12, 15.53, 25.59, '#e7b08d', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729350/base-multifuncional-boca-rosa-stick-pele--8--jpg.jpg?v=639193145514470000'),
  ('BR10', 'BR10', '7908847800094', 9, 0.184, null, 76.12, 15.53, 25.59, '#e7b08d', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729358/base-multifuncional-boca-rosa-stick-pele--8--jpg.jpg?v=639193145514600000'),
  ('BR11', 'BR11', '7908847800100', 10, 0.204, null, 76.12, 15.53, 25.59, '#e7b08d', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729366/base-multifuncional-boca-rosa-stick-pele--8--jpg.jpg?v=639193145514930000'),
  ('BR12', 'BR12', '7908847800117', 11, 0.224, null, 76.12, 15.53, 25.59, '#e7b08d', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729374/base-multifuncional-boca-rosa-stick-pele--8--jpg.jpg?v=639193145515230000'),
  ('BR13', 'BR13', '7908847800124', 12, 0.245, null, 76.12, 15.53, 25.59, '#e7b08d', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729382/base-multifuncional-boca-rosa-stick-pele--8--jpg.jpg?v=639193145515530000'),
  ('BR14', 'BR14', '7908847800131', 13, 0.265, null, 76.12, 15.53, 25.59, '#e7b08d', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729390/base-multifuncional-boca-rosa-stick-pele--8--jpg.jpg?v=639193145515870000'),
  ('BR15', 'BR15', '7908847800148', 14, 0.286, null, 76.12, 15.53, 25.59, '#e7b08d', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729398/base-multifuncional-boca-rosa-stick-pele--8--jpg.jpg?v=639193145516170000'),
  ('BR16', 'BR16', '7908847800155', 15, 0.306, null, 76.12, 15.53, 25.59, '#e7b08d', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729406/base-multifuncional-boca-rosa-stick-pele--8--jpg.jpg?v=639193145516330000'),
  ('BR17', 'BR17', '7908847800162', 16, 0.327, null, 76.12, 15.53, 25.59, '#e7b08d', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729414/base-multifuncional-boca-rosa-stick-pele--8--jpg.jpg?v=639193145516630000'),
  ('BR18', 'BR18', '7908847800179', 17, 0.347, null, 76.12, 15.53, 25.59, '#e7b08d', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729422/base-multifuncional-boca-rosa-stick-pele--8--jpg.jpg?v=639193145516970000'),
  ('BR19', 'BR19', '7908847800186', 18, 0.367, null, 76.12, 15.53, 25.59, '#e7b08d', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729430/base-multifuncional-boca-rosa-stick-pele--8--jpg.jpg?v=639193145517900000'),
  ('BR20', 'BR20', '7908847800193', 19, 0.388, null, 76.12, 15.53, 25.59, '#e7b08d', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729438/base-multifuncional-boca-rosa-stick-pele--8--jpg.jpg?v=639193145518200000'),
  ('BR21', 'BR21', '7908847800209', 20, 0.408, null, 76.12, 15.53, 25.59, '#e7b08d', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729446/base-multifuncional-boca-rosa-stick-pele--8--jpg.jpg?v=639193145518500000'),
  ('BR22', 'BR22', '7908847800216', 21, 0.429, null, 76.12, 15.53, 25.59, '#e7b08d', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729454/base-multifuncional-boca-rosa-stick-pele--8--jpg.jpg?v=639193145518670000'),
  ('BR23', 'BR23', '7908847800223', 22, 0.449, null, 76.12, 15.53, 25.59, '#e7b08d', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729462/base-multifuncional-boca-rosa-stick-pele--8--jpg.jpg?v=639193145519500000'),
  ('BR24', 'BR24', '7908847800230', 23, 0.469, null, 76.12, 15.53, 25.59, '#e7b08d', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729470/base-multifuncional-boca-rosa-stick-pele--8--jpg.jpg?v=639193145519800000'),
  ('BR25', 'BR25', '7908847800247', 24, 0.49, null, 76.12, 15.53, 25.59, '#e7b08d', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729478/base-multifuncional-boca-rosa-stick-pele--8--jpg.jpg?v=639193145520430000'),
  ('BR26', 'BR26', '7908847800254', 25, 0.51, null, 76.12, 15.53, 25.59, '#e7b08d', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729486/base-multifuncional-boca-rosa-stick-pele--8--jpg.jpg?v=639193145520730000'),
  ('BR27', 'BR27', '7908847800261', 26, 0.531, null, 76.12, 15.53, 25.59, '#e7b08d', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729494/base-multifuncional-boca-rosa-stick-pele--8--jpg.jpg?v=639193145521070000'),
  ('BR28', 'BR28', '7908847800278', 27, 0.551, null, 76.12, 15.53, 25.59, '#e7b08d', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729502/base-multifuncional-boca-rosa-stick-pele--8--jpg.jpg?v=639193145521200000'),
  ('BR29', 'BR29', '7908847800285', 28, 0.571, null, 76.12, 15.53, 25.59, '#e7b08d', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729510/base-multifuncional-boca-rosa-stick-pele--8--jpg.jpg?v=639193145521530000'),
  ('BR30', 'BR30', '7908847800292', 29, 0.592, null, 76.12, 15.53, 25.59, '#e7b08d', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729518/base-multifuncional-boca-rosa-stick-pele--8--jpg.jpg?v=639193145522300000'),
  ('BR31', 'BR31', '7908847800308', 30, 0.612, null, 76.12, 15.53, 25.59, '#e7b08d', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729526/base-multifuncional-boca-rosa-stick-pele--8--jpg.jpg?v=639193145522600000'),
  ('BR32', 'BR32', '7908847800315', 31, 0.633, null, 76.12, 15.53, 25.59, '#e7b08d', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729534/base-multifuncional-boca-rosa-stick-pele--8--jpg.jpg?v=639193145522930000'),
  ('BR33', 'BR33', '7908847800322', 32, 0.653, null, 76.12, 15.53, 25.59, '#e7b08d', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729542/base-multifuncional-boca-rosa-stick-pele--8--jpg.jpg?v=639193145523230000'),
  ('BR34', 'BR34', '7908847800339', 33, 0.673, null, 76.12, 15.53, 25.59, '#e7b08d', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729550/base-multifuncional-boca-rosa-stick-pele--8--jpg.jpg?v=639193145523570000'),
  ('BR35', 'BR35', '7908847800346', 34, 0.694, null, 76.12, 15.53, 25.59, '#e7b08d', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729558/base-multifuncional-boca-rosa-stick-pele--8--jpg.jpg?v=639193145524030000'),
  ('BR36', 'BR36', '7908847800353', 35, 0.714, null, 76.12, 15.53, 25.59, '#e7b08d', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729566/base-multifuncional-boca-rosa-stick-pele--8--jpg.jpg?v=639193145524330000'),
  ('BR37', 'BR37', '7908847800360', 36, 0.735, null, 76.12, 15.53, 25.59, '#e7b08d', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729574/base-multifuncional-boca-rosa-stick-pele--8--jpg.jpg?v=639193145524500000'),
  ('BR38', 'BR38', '7908847800377', 37, 0.755, null, 76.12, 15.53, 25.59, '#e7b08d', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729582/base-multifuncional-boca-rosa-stick-pele--8--jpg.jpg?v=639193145524800000'),
  ('BR39', 'BR39', '7908847800384', 38, 0.776, null, 76.12, 15.53, 25.59, '#e7b08d', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729590/base-multifuncional-boca-rosa-stick-pele--8--jpg.jpg?v=639193145525100000'),
  ('BR40', 'BR40', '7908847800391', 39, 0.796, null, 76.12, 15.53, 25.59, '#e7b08d', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729598/base-multifuncional-boca-rosa-stick-pele--8--jpg.jpg?v=639193145525270000'),
  ('BR41', 'BR41', '7908847800407', 40, 0.816, null, 76.12, 15.53, 25.59, '#e7b08d', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729606/base-multifuncional-boca-rosa-stick-pele--8--jpg.jpg?v=639193145525600000'),
  ('BR42', 'BR42', '7908847800414', 41, 0.837, null, 76.12, 15.53, 25.59, '#e7b08d', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729614/base-multifuncional-boca-rosa-stick-pele--8--jpg.jpg?v=639193145525900000'),
  ('BR43', 'BR43', '7908847800421', 42, 0.857, null, 76.12, 15.53, 25.59, '#e7b08d', 'swatch', 0.37, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729622/base-multifuncional-boca-rosa-stick-pele--8--jpg.jpg?v=639193145526070000'),
  ('BR44', 'BR44', '7908847800438', 43, 0.878, null, 30.56, 25.17, 33.34, '#753613', 'swatch', 0.39, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729627/STICKPELE-BR44-7908847800438-TXT-jpg.jpg?v=638724520010030000'),
  ('BR45', 'BR45', '7908847800445', 44, 0.898, null, 27.69, 25.84, 28.29, '#6d2f16', 'swatch', 0.38, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729635/STICKPELE-BR45-7908847800445-TXT-jpg.jpg?v=638724520010500000'),
  ('BR46', 'BR46', '7908847800452', 45, 0.918, null, 11.81, 13.76, 10.47, '#341711', 'swatch', 0.4, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729643/STICKPELE-BR46-7908847800452-TXT-jpg.jpg?v=638724520011130000'),
  ('BR47', 'BR47', '7908847800469', 46, 0.939, null, 13.55, 19.29, 14.32, '#3f160f', 'swatch', 0.4, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729651/STICKPELE-BR47-7908847800469-TXT-jpg.jpg?v=638724520011600000'),
  ('BR48', 'BR48', '7908847800476', 47, 0.959, null, 14.24, 14.74, 16.25, '#3c1b0c', 'swatch', 0.4, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729659/STICKPELE-BR48-7908847800476-TXT-jpg.jpg?v=638724520011900000'),
  ('BR49', 'BR49', '7908847800483', 48, 0.98, null, 14.36, 12.34, 12.89, '#391d13', 'swatch', 0.39, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729667/STICKPELE-BR49-7908847800483-TXT-jpg.jpg?v=638724520012370000'),
  ('BR50', 'BR50', '7908847800490', 49, 1, null, 13.09, 8.81, 6.48, '#301d19', 'swatch', 0.4, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729675/STICKPELE_BR50_7908847800490-TXT.jpg.jpg?v=638724520013000000')
) as v (codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
join public.linhas l on l.loja_id is null and l.nome = 'Stick Pele'
join public.marcas m on m.id = l.marca_id and lower(m.nome) = lower('Boca Rosa')
on conflict (linha_id, codigo) do update set nome = excluded.nome, ean = excluded.ean, posicao = excluded.posicao, profundidade = excluded.profundidade, subtom = excluded.subtom, lab_l = excluded.lab_l, lab_a = excluded.lab_a, lab_b = excluded.lab_b, hex = excluded.hex, cor_origem = excluded.cor_origem, cor_confianca = excluded.cor_confianca, swatch_url = excluded.swatch_url
where not exists (select 1 from public.linhas a where a.id = tons.linha_id and a.ativa);

-- Fran by Franciny Ehlke Base Matte: 12 Tons
insert into public.tons (linha_id, codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
select l.id, v.codigo::text, v.nome::text, v.ean::text, v.posicao::integer, v.profundidade::numeric, v.subtom::text, v.lab_l::real, v.lab_a::real, v.lab_b::real, v.hex::text, v.cor_origem::text, v.cor_confianca::numeric, v.swatch_url::text
from (values
  ('C-01', 'C-01', '7898969501248', 0, 0, null, 88.2, 10.69, 17.88, '#fed5bc', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/471822/base-matte-fran-by-franciny-ehlke-c-01-3.jpg?v=637776146490000000'),
  ('C-02', 'C-02', '7898969501279', 1, 0.091, null, 85.74, 11.26, 29.14, '#fecda0', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/471829/base-matte-fran-by-franciny-ehlke-c-02-3.jpg?v=637776150817470000'),
  ('C-03', 'C-03', '7898969501286', 2, 0.182, null, 82.69, 13.09, 43.11, '#fec37d', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/471834/base-matte-fran-by-franciny-ehlke-c-03-3.jpg?v=637776162535030000'),
  ('C-04', 'C-04', '7898969501293', 3, 0.273, null, 77.5, 22.26, 46.26, '#feae6a', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/471839/base-matte-fran-by-franciny-ehlke-c-04-3.jpg?v=637776164525530000'),
  ('M-01', 'M-01', '7898969501316', 4, 0.364, null, 77.55, 17.06, 46.56, '#f6b269', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/471846/base-matte-fran-by-franciny-ehlke-m-01-3.jpg?v=637776169829030000'),
  ('M-02', 'M-02', '7898969501323', 5, 0.455, null, 66.92, 23.64, 41.17, '#de9159', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/471855/base-matte-fran-by-franciny-ehlke-m-02-3.jpg?v=637776189958200000'),
  ('M-03', 'M-03', '7898969501330', 6, 0.545, null, 64.94, 28.56, 49.81, '#e18844', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/471875/base-matte-fran-by-franciny-ehlke-m-03-3.jpg?v=637776695233200000'),
  ('M-04', 'M-04', '7898969501354', 7, 0.636, null, 58.6, 32.22, 49.15, '#d37436', 'swatch', 0.6, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/471880/base-matte-fran-by-franciny-ehlke-m-04-4.jpg?v=637776696900530000'),
  ('E-01', 'E-01', '7898969501361', 8, 0.727, null, 48.6, 34.7, 45.93, '#b75925', 'swatch', 0.17, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/471885/base-matte-fran-by-franciny-ehlke-e-01-3.jpg?v=637776700623230000'),
  ('E-02', 'E-02', '7898969501385', 9, 0.818, null, 58.96, 32.25, 49.87, '#d47535', 'swatch', 0.6, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/471934/base-matte-fran-by-franciny-ehlke-e-02-3.jpg?v=637776977822430000'),
  ('E-03', 'E-03', '7898969501392', 10, 0.909, null, 42.23, 26.79, 46.65, '#9a5011', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/589647/base-matte-fran-by-franciny-ehlke-e-03--3-.jpg?v=638411780674200000'),
  ('E-04', 'E-04', '7898969501408', 11, 1, null, 22.54, 28.37, 26.72, '#61210f', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/471895/base-matte-fran-by-franciny-ehlke-e-04-3.jpg?v=637776706441530000')
) as v (codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
join public.linhas l on l.loja_id is null and l.nome = 'Base Matte'
join public.marcas m on m.id = l.marca_id and lower(m.nome) = lower('Fran by Franciny Ehlke')
on conflict (linha_id, codigo) do update set nome = excluded.nome, ean = excluded.ean, posicao = excluded.posicao, profundidade = excluded.profundidade, subtom = excluded.subtom, lab_l = excluded.lab_l, lab_a = excluded.lab_a, lab_b = excluded.lab_b, hex = excluded.hex, cor_origem = excluded.cor_origem, cor_confianca = excluded.cor_confianca, swatch_url = excluded.swatch_url
where not exists (select 1 from public.linhas a where a.id = tons.linha_id and a.ativa);

-- Bruna Tavares BT Skin: 16 Tons
insert into public.tons (linha_id, codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
select l.id, v.codigo::text, v.nome::text, v.ean::text, v.posicao::integer, v.profundidade::numeric, v.subtom::text, v.lab_l::real, v.lab_a::real, v.lab_b::real, v.hex::text, v.cor_origem::text, v.cor_confianca::numeric, v.swatch_url::text
from (values
  ('F10', 'F10', '7908985912215', 0, 0, null, 84.64, 10.49, 7.89, '#edccc5', 'swatch', 0.35, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/429857/base-liquida-bt-skin-f10--3-.jpg?v=638897518491000000'),
  ('F20', 'F20', '7908985911850', 1, 0.067, null, 91.99, 6.22, 10.22, '#fce3d5', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/429859/base-liquida-bt-skin-f20--1-.jpg?v=638897518491130000'),
  ('F30', 'F30', '7908985911881', 2, 0.133, null, 86.9, 9.91, 20.88, '#fbd2b3', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/429839/base-liquida-bt-skin-f30--3-.jpg?v=638897518489600000'),
  ('F40', 'F40', '7908985911874', 3, 0.2, null, 89.97, 3.97, 28.78, '#fedeac', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/429843/base-liquida-bt-skin-f40--2-.jpg?v=638897518490070000'),
  ('F50', 'F50', '7908985912253', 4, 0.267, null, 87.58, 9.26, 26.59, '#ffd4aa', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/429863/base-liquida-bt-skin-f50--1-.jpg?v=638897518491300000'),
  ('F60', 'F60', '7908985912208', 5, 0.333, null, 88.49, 6.98, 30.5, '#ffd8a4', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/429847/base-liquida-bt-skin-f60--1-.jpg?v=638897518490530000'),
  ('L10', 'L10', '7908985911867', 6, 0.4, null, 88.69, 7.72, 24.18, '#fed8b1', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/429851/base-liquida-bt-skin-l10--1-.jpg?v=638897518490700000'),
  ('L20', 'L20', '7908985912284', 7, 0.467, null, 83.46, 15.9, 28.58, '#ffc49b', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/429997/base-liquida-bt-skin-l20--2-.jpg?v=637549005837770000'),
  ('L30', 'L30', '7908985912314', 8, 0.533, null, 84.89, 12.94, 31.62, '#ffca99', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/430001/base-liquida-bt-skin-l30--2-.jpg?v=637549006565700000'),
  ('L40', 'L40', '7908985911904', 9, 0.6, null, 80.54, 17.26, 43.41, '#feba77', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/430005/base-liquida-bt-skin-l40--2-.jpg?v=637549007214730000'),
  ('L50', 'L50', '7908985912307', 10, 0.667, null, 77.97, 23.26, 43.71, '#ffaf70', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/430029/base-liquida-bt-skin-l50--2-.jpg?v=637549012635200000'),
  ('L60', 'L60', '7908985911898', 11, 0.733, null, 74.1, 22.76, 37.14, '#f1a573', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/430009/base-liquida-bt-skin-l60--2-.jpg?v=637549008387700000'),
  ('M10', 'M10', '7908985912222', 12, 0.8, null, 72.64, 21.67, 36.79, '#eba270', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/430013/base-liquida-bt-skin-m10--2-.jpg?v=637549009109500000'),
  ('M20', 'M20', '7908985911935', 13, 0.867, null, 68.16, 26.92, 36.44, '#e59266', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/430017/base-liquida-bt-skin-m20--2-.jpg?v=637549009797170000'),
  ('M30', 'M30', '7908985912260', 14, 0.933, null, 67.45, 25.9, 40.22, '#e3915d', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/430021/base-liquida-bt-skin-m30--2-.jpg?v=637549010456030000'),
  ('M40', 'M40', '7908985911911', 15, 1, null, 58.9, 32.48, 44.88, '#d3753f', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/430025/base-liquida-bt-skin-m40--2-.jpg?v=637549011775770000')
) as v (codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
join public.linhas l on l.loja_id is null and l.nome = 'BT Skin'
join public.marcas m on m.id = l.marca_id and lower(m.nome) = lower('Bruna Tavares')
on conflict (linha_id, codigo) do update set nome = excluded.nome, ean = excluded.ean, posicao = excluded.posicao, profundidade = excluded.profundidade, subtom = excluded.subtom, lab_l = excluded.lab_l, lab_a = excluded.lab_a, lab_b = excluded.lab_b, hex = excluded.hex, cor_origem = excluded.cor_origem, cor_confianca = excluded.cor_confianca, swatch_url = excluded.swatch_url
where not exists (select 1 from public.linhas a where a.id = tons.linha_id and a.ativa);

-- Too Faced Born This Way: 20 Tons
insert into public.tons (linha_id, codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
select l.id, v.codigo::text, v.nome::text, v.ean::text, v.posicao::integer, v.profundidade::numeric, v.subtom::text, v.lab_l::real, v.lab_a::real, v.lab_b::real, v.hex::text, v.cor_origem::text, v.cor_confianca::numeric, v.swatch_url::text
from (values
  ('Almond', 'Almond', '0651986027286', 0, null, null, 78.87, 16.35, 27.39, '#f1b791', 'swatch', 0.64, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1375839/base-liquida-hidratante-too-faced-born-this-way-30ml--3-.jpg?v=639038510150700000'),
  ('Caramel', 'Caramel', '0651986027491', 1, null, null, 41.88, 23.66, 33.11, '#93522d', 'swatch', 0.84, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1376369/651986027491_14.jpg?v=639039060189400000'),
  ('Chai', 'Chai', '0651986027545', 2, null, null, 31.18, 24.57, 34.04, '#763813', 'swatch', 0.83, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1376415/base-liquida-hidratante-too-faced-born-this-way-30ml.jpg?v=639039067169930000'),
  ('Cocoa', 'Cocoa', '0651986027583', 3, null, null, 24.11, 19.56, 24.47, '#5c2c15', 'swatch', 0.8, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1376456/651986027583_14.jpg?v=639039070299230000'),
  ('Golden Beige', 'Golden Beige', '0651986027354', 4, null, null, 63.94, 20.09, 37.84, '#cf8c58', 'swatch', 0.89, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1376249/651986027354_14.jpg?v=639039048423100000'),
  ('Honey', 'Honey', '0651986027484', 5, null, null, 47.17, 22.29, 32.34, '#a0603a', 'swatch', 0.81, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1376347/base-liquida-hidratante-too-faced-born-this-way-30ml.jpg?v=639039058872030000'),
  ('Ivory', 'Ivory', '0651986027279', 6, null, null, 80.39, 13.63, 28.42, '#f2bd93', 'swatch', 0.63, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1375827/base-liquida-hidratante-too-faced-born-this-way-30ml--3-.jpg?v=639038508292900000'),
  ('Light Beige', 'Light Beige', '0651986027408', 7, null, null, 64.59, 19.46, 31.79, '#ce8e65', 'swatch', 0.89, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1376273/base-liquida-hidratante-too-faced-born-this-way-30ml.jpg?v=639039050348130000'),
  ('Maple', 'Maple', '0651986027521', 8, null, null, 32.68, 23.38, 30.67, '#783d1d', 'swatch', 0.83, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1376436/base-liquida-hidratante-too-faced-born-this-way-30ml--2-.jpg?v=639039068190530000'),
  ('Mocha', 'Mocha', '0651986027507', 9, null, null, 39.21, 24.46, 30.69, '#8c4b2b', 'swatch', 0.83, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1376448/base-liquida-hidratante-too-faced-born-this-way-30ml.jpg?v=639039068851700000'),
  ('Natural Beige', 'Natural Beige', '0651986027422', 10, null, null, 58.12, 20.24, 33.94, '#bd7d51', 'swatch', 0.88, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1376283/651986027422_14.jpg?v=639039052067630000'),
  ('Nude', 'Nude', '0651986027330', 11, null, null, 70.27, 20.4, 26.36, '#de9d7d', 'swatch', 0.59, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1375863/base-liquida-hidratante-too-faced-born-this-way-30ml--3-.jpg?v=639038515894200000'),
  ('Porcelain', 'Porcelain', '0651986027316', 12, null, null, 76.29, 15.03, 25.8, '#e7b18d', 'swatch', 0.56, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1375847/base-liquida-hidratante-too-faced-born-this-way-30ml---1-.jpg?v=639038512066300000'),
  ('Praline', 'Praline', '0651986027477', 13, null, null, 49.1, 24.58, 36.73, '#aa6337', 'swatch', 0.86, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1376331/651986027477_14.jpg?v=639039057921630000'),
  ('Sand', 'Sand', '0651986027460', 14, null, null, 52.58, 19.66, 33.95, '#ac6f44', 'swatch', 0.84, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1376309/651986027460_14.jpg?v=639039056755130000'),
  ('Snow', 'Snow', '0651986027262', 15, null, null, 79.79, 13.1, 18.39, '#eabca4', 'swatch', 0.72, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1375819/base-liquida-hidratante-too-faced-born-this-way-30ml--8-.jpg?v=639038505783600000'),
  ('Swan', 'Swan', '0651986027231', 16, null, null, 83.24, 10.1, 18.29, '#efc8ae', 'swatch', 0.85, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1375811/base-liquida-hidratante-too-faced-born-this-way-30ml--5-.jpg?v=639038505782970000'),
  ('Vanilla', 'Vanilla', '0651986027323', 17, null, null, 72.28, 15.82, 26.46, '#dda682', 'swatch', 0.56, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1375855/base-liquida-hidratante-too-faced-born-this-way-30ml--3-.jpg?v=639038513995970000'),
  ('Warm Beige', 'Warm Beige', '0651986027439', 18, null, null, 55.99, 23.56, 35.55, '#bc7549', 'swatch', 0.83, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1376296/651986027439_14.jpg?v=639039054593870000'),
  ('Warm Nude', 'Warm Nude', '0651986027347', 19, null, null, 64.01, 19.15, 31, '#cc8d65', 'swatch', 0.58, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1375871/base-liquida-hidratante-too-faced-born-this-way-30ml---1-.jpg?v=639039047388230000')
) as v (codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
join public.linhas l on l.loja_id is null and l.nome = 'Born This Way'
join public.marcas m on m.id = l.marca_id and lower(m.nome) = lower('Too Faced')
on conflict (linha_id, codigo) do update set nome = excluded.nome, ean = excluded.ean, posicao = excluded.posicao, profundidade = excluded.profundidade, subtom = excluded.subtom, lab_l = excluded.lab_l, lab_a = excluded.lab_a, lab_b = excluded.lab_b, hex = excluded.hex, cor_origem = excluded.cor_origem, cor_confianca = excluded.cor_confianca, swatch_url = excluded.swatch_url
where not exists (select 1 from public.linhas a where a.id = tons.linha_id and a.ativa);

-- Vizzela Fix: 18 Tons
insert into public.tons (linha_id, codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
select l.id, v.codigo::text, v.nome::text, v.ean::text, v.posicao::integer, v.profundidade::numeric, v.subtom::text, v.lab_l::real, v.lab_a::real, v.lab_b::real, v.hex::text, v.cor_origem::text, v.cor_confianca::numeric, v.swatch_url::text
from (values
  ('01', '01', '7908517901731', 0, 0, null, 76.74, 5.24, 18.28, '#d4b99c', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/579954/base-liquida-vizzela-soft-matte-fix--5-.jpg?v=638355765043130000'),
  ('02', '02', '7908517901748', 1, 0.059, null, 76.93, 8.63, 25.12, '#deb790', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/579962/base-liquida-vizzela-soft-matte-fix--3-.jpg?v=638355768018830000'),
  ('03', '03', '7908517901755', 2, 0.118, null, 73.97, 9.68, 31.22, '#daae7d', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/579966/base-liquida-vizzela-soft-matte-fix--3-.jpg?v=638355769638470000'),
  ('04', '04', '7908517901762', 3, 0.176, null, 71.79, 14.49, 30.52, '#dba579', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/579972/base-liquida-vizzela-soft-matte-fix--3-.jpg?v=638355772827970000'),
  ('05', '05', '7908517901779', 4, 0.235, null, 71.45, 10.07, 30.44, '#d3a778', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/579979/base-liquida-vizzela-soft-matte-fix--3-.jpg?v=638355774548230000'),
  ('06', '06', '7908517901786', 5, 0.294, null, 68.39, 13.02, 28.48, '#ce9d74', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/579987/base-liquida-vizzela-soft-matte-fix--3-.jpg?v=638355776007330000'),
  ('07', '07', '7908517901793', 6, 0.353, null, 66.25, 14.8, 32.14, '#cc9668', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/579993/base-liquida-vizzela-soft-matte-fix--3-.jpg?v=638355777798800000'),
  ('08', '08', '7908517901809', 7, 0.412, null, 68.34, 17.09, 30.71, '#d59a70', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/579917/base-liquida-vizzela-soft-matte-fix--3-.jpg?v=638355729722500000'),
  ('09', '09', '7908517901816', 8, 0.471, null, 64.84, 18.36, 28.68, '#cc906b', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/580003/base-liquida-vizzela-soft-matte-fix--4-.jpg?v=638355779139470000'),
  ('10', '10', '7908517901823', 9, 0.529, null, 63.73, 18.23, 32.64, '#ca8d61', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/579921/base-liquida-vizzela-soft-matte-fix--3-.jpg?v=638355731280230000'),
  ('11', '11', '7908517901830', 10, 0.588, null, 63.73, 18.23, 32.64, '#ca8d61', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/580008/base-liquida-vizzela-soft-matte-fix--3-.jpg?v=638355780858370000'),
  ('12', '12', '7908517901847', 11, 0.647, null, 62.39, 17.53, 32.44, '#c58a5e', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/580015/base-liquida-vizzela-soft-matte-fix--3-.jpg?v=638355783392100000'),
  ('13', '13', '7908517901854', 12, 0.706, null, 61.82, 19.58, 34.48, '#c78759', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/580019/base-liquida-vizzela-soft-matte-fix--3-.jpg?v=638355784790970000'),
  ('14', '14', '7908517901861', 13, 0.765, null, 59.04, 20.89, 31.91, '#c07f57', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/579807/base-liquida-vizzela-soft-matte-fix--3-.jpg?v=638355681147230000'),
  ('15', '15', '7908517901878', 14, 0.824, null, 47.69, 21.74, 26.23, '#9f6246', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/579913/base-liquida-vizzela-soft-matte-fix--3-.jpg?v=638355726909330000'),
  ('16', '16', '7908517901885', 15, 0.882, null, 40.73, 24.39, 26.35, '#8f4f36', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/580025/base-liquida-vizzela-soft-matte-fix--3-.jpg?v=638355786432730000'),
  ('17', '17', '7908517901892', 16, 0.941, null, 31.88, 22.12, 22.91, '#733c28', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/579927/base-liquida-vizzela-soft-matte-fix--3-.jpg?v=638355733398170000'),
  ('18', '18', '7908517901908', 17, 1, null, 27.85, 17.95, 21.74, '#633621', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/579803/base-liquida-vizzela-soft-matte-fix--3-.jpg?v=638355678350230000')
) as v (codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
join public.linhas l on l.loja_id is null and l.nome = 'Fix'
join public.marcas m on m.id = l.marca_id and lower(m.nome) = lower('Vizzela')
on conflict (linha_id, codigo) do update set nome = excluded.nome, ean = excluded.ean, posicao = excluded.posicao, profundidade = excluded.profundidade, subtom = excluded.subtom, lab_l = excluded.lab_l, lab_a = excluded.lab_a, lab_b = excluded.lab_b, hex = excluded.hex, cor_origem = excluded.cor_origem, cor_confianca = excluded.cor_confianca, swatch_url = excluded.swatch_url
where not exists (select 1 from public.linhas a where a.id = tons.linha_id and a.ativa);

-- Vizzela Satin: 18 Tons
insert into public.tons (linha_id, codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
select l.id, v.codigo::text, v.nome::text, v.ean::text, v.posicao::integer, v.profundidade::numeric, v.subtom::text, v.lab_l::real, v.lab_a::real, v.lab_b::real, v.hex::text, v.cor_origem::text, v.cor_confianca::numeric, v.swatch_url::text
from (values
  ('01', '01', '7908517900109', 0, 0, null, 92.29, 6.29, 12.65, '#ffe4d1', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/485479/base-liquida-vizzela-satin-01-2.jpg?v=637866664649500000'),
  ('02', '02', '7908517900116', 1, 0.059, null, 92.42, 5.05, 15.44, '#ffe5cc', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/485482/base-liquida-vizzela-satin-02-2.jpg?v=637866665882870000'),
  ('03', '03', '7908517900123', 2, 0.118, null, 87.24, 6.5, 22.69, '#f7d5b0', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/485485/base-liquida-vizzela-satin-03-2.jpg?v=637866666954900000'),
  ('04', '04', '7908517900130', 3, 0.176, null, 84.98, 10.32, 26.43, '#f9cca3', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/485488/base-liquida-vizzela-satin-04-2.jpg?v=637866667928700000'),
  ('05', '05', '7908517900147', 4, 0.235, null, 78.83, 10.6, 23.57, '#e6bb98', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/485491/base-liquida-vizzela-satin-05-2.jpg?v=637866669068930000'),
  ('06', '06', '7908517900154', 5, 0.294, null, 73.85, 12.38, 28.98, '#ddac81', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/485494/base-liquida-vizzela-satin-06-2.jpg?v=637866670181270000'),
  ('07', '07', '7908517900161', 6, 0.353, null, 77.08, 17.16, 38.85, '#f2b177', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/485497/base-liquida-vizzela-satin-07-2.jpg?v=637866671333530000'),
  ('08', '08', '7908517900178', 7, 0.412, null, 74.07, 14.4, 34.17, '#e3ab78', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/485501/base-liquida-vizzela-satin-08-2.jpg?v=637866672257170000'),
  ('09', '09', '7908517900185', 8, 0.471, null, 71.26, 16.8, 30.4, '#dda278', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/485505/base-liquida-vizzela-satin-09-2.jpg?v=637866673500570000'),
  ('10', '10', '7908517900192', 9, 0.529, null, 70.3, 15.96, 30.67, '#d9a075', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/485508/base-liquida-vizzela-satin-10-2.jpg?v=637866674547500000'),
  ('11', '11', '7908517900208', 10, 0.588, null, 69.45, 21.13, 32.37, '#df9a70', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/485511/base-liquida-vizzela-satin-11-2.jpg?v=637866677730730000'),
  ('12', '12', '7908517900215', 11, 0.647, null, 68.91, 15.8, 39.98, '#d89c60', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/485514/base-liquida-vizzela-satin-12-2.jpg?v=637866679034570000'),
  ('13', '13', '7908517900222', 12, 0.706, null, 56.6, 21.15, 46.58, '#bd7835', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/485517/base-liquida-vizzela-satin-13-2.jpg?v=637866680685430000'),
  ('14', '14', '7908517900239', 13, 0.765, null, 50.86, 27.34, 40, '#b36535', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/485520/base-liquida-vizzela-satin-14-2.jpg?v=637866682156630000'),
  ('15', '15', '7908517900246', 14, 0.824, null, 41.09, 28.39, 41.97, '#984c1a', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/485523/base-liquida-vizzela-satin-15-2.jpg?v=637866686568900000'),
  ('16', '16', '7908517900253', 15, 0.882, null, 36.23, 27.93, 32.81, '#884121', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/485526/base-liquida-vizzela-satin-16-2.jpg?v=637866688218870000'),
  ('17', '17', '7908517900260', 16, 0.941, null, 23.58, 19.89, 21.28, '#5a2b19', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/485529/base-liquida-vizzela-satin-17-2.jpg?v=637866690007370000'),
  ('18', '18', '7908517900277', 17, 1, null, 15.07, 17.2, 13.84, '#401b13', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/485535/base-liquida-vizzela-satin-18-2.jpg?v=637866700015730000')
) as v (codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
join public.linhas l on l.loja_id is null and l.nome = 'Satin'
join public.marcas m on m.id = l.marca_id and lower(m.nome) = lower('Vizzela')
on conflict (linha_id, codigo) do update set nome = excluded.nome, ean = excluded.ean, posicao = excluded.posicao, profundidade = excluded.profundidade, subtom = excluded.subtom, lab_l = excluded.lab_l, lab_a = excluded.lab_a, lab_b = excluded.lab_b, hex = excluded.hex, cor_origem = excluded.cor_origem, cor_confianca = excluded.cor_confianca, swatch_url = excluded.swatch_url
where not exists (select 1 from public.linhas a where a.id = tons.linha_id and a.ativa);

-- Bruna Tavares BT Air Skin: 30 Tons
insert into public.tons (linha_id, codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
select l.id, v.codigo::text, v.nome::text, v.ean::text, v.posicao::integer, v.profundidade::numeric, v.subtom::text, v.lab_l::real, v.lab_a::real, v.lab_b::real, v.hex::text, v.cor_origem::text, v.cor_confianca::numeric, v.swatch_url::text
from (values
  ('F10', 'F10', '7908985915339', 0, 0, null, 84.43, 2.57, 16.44, '#e4d0b4', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4439736/bt-airskin-f10-7908985915339-BBF10B_2.webp?v=639312364010300000'),
  ('F20', 'F20', '7908985915346', 1, 0.034, null, 81.02, 8.23, 15.9, '#e4c3ac', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4439740/bt-airskin-f20-7908985915346-BBF20B_2.webp?v=639312341956130000'),
  ('F30', 'F30', '7908985915353', 2, 0.069, null, 77.88, 8.42, 20.55, '#deba9b', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4439744/bt-airskin-f30-7908985915353-BBF30B_2.webp?v=639312364180700000'),
  ('F40', 'F40', '7908985915360', 3, 0.103, null, 77.16, 8.45, 20.59, '#dcb899', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4439748/bt-airskin-f40-7908985915360-BBF40B_2.webp?v=639312364450730000'),
  ('F50', 'F50', '7908985915377', 4, 0.138, null, 76.05, 8.29, 26.56, '#dcb58b', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4439752/bt-airskin-f50-7908985915377-BBF50B_2.webp?v=639312364785730000'),
  ('F60', 'F60', '7908985915384', 5, 0.172, null, 70.13, 7.79, 29.1, '#cba577', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4439756/bt-airskin-f60-7908985915384-BBF60B_2.webp?v=639312365104570000'),
  ('L10', 'L10', '7908985915391', 6, 0.207, null, 66.03, 11.21, 27.35, '#c49870', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4439760/bt-airskin-l10-7908985915391-BBL10B_2.webp?v=639312365357670000'),
  ('L20', 'L20', '7908985915407', 7, 0.241, null, 63.04, 11.44, 27.64, '#bc9068', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4439763/bt-airskin-l20-7908985915407-BBL20B_2.webp?v=639312365659470000'),
  ('L30', 'L30', '7908985915414', 8, 0.276, null, 63.83, 10.9, 31.22, '#bf9263', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4439767/bt-airskin-l30-7908985915414-BBL30B_2.webp?v=639312365873200000'),
  ('L40', 'L40', '7908985915421', 9, 0.31, null, 63.42, 9.55, 32.47, '#bc9260', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4439771/bt-airskin-l40-7908985915421-BBL40B_2.webp?v=639312349471500000'),
  ('L50', 'L50', '7908985915438', 10, 0.345, null, 59.54, 11.33, 27.83, '#b2875f', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4439664/bt-airskin-l50-7908985915438-BBL50B_2.webp?v=639312325592330000'),
  ('L60', 'L60', '7908985915445', 11, 0.379, null, 60.11, 10.73, 30.23, '#b4895c', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4439644/bt-airskin-l60-7908985915445-BBL60B_2.webp?v=639312324321730000'),
  ('M10', 'M10', '7908985915452', 12, 0.414, null, 60.23, 12.21, 32.64, '#b78858', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4439640/bt-airskin-m10-7908985915452-BBM10B_2.webp?v=639312322342500000'),
  ('M20', 'M20', '7908985915469', 13, 0.448, null, 54.4, 11.2, 30.87, '#a47a4d', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4439633/bt-airskin-m20-7908985915469-BBM20B_2.webp?v=639312337036270000'),
  ('M30', 'M30', '7908985915476', 14, 0.483, null, 55.28, 7.89, 26.83, '#a17e56', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4439611/bt-airskin-m30-7908985915476-BBM30B_2.webp?v=639312336864730000'),
  ('M40', 'M40', '7908985915483', 15, 0.517, null, 53.71, 16.86, 38.82, '#ad743d', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4439775/bt-airskin-m40-7908985915483-BBM40B_2.webp?v=639312366302300000'),
  ('M50', 'M50', '7908985915490', 16, 0.552, null, 54.98, 12.77, 35.31, '#aa7a46', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4439841/bt-airskin-m50-7908985915490-BBM50B_2--1-.png?v=639312361559900000'),
  ('M60', 'M60', '7908985915506', 17, 0.586, null, 50.6, 15.84, 36.55, '#a26d3a', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4439868/bt-airskin-m60-7908985915506-BBM60B_2.png?v=639312366734070000'),
  ('T10', 'T10', '7908985915513', 18, 0.621, null, 47.15, 17.95, 40.23, '#9c632b', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4442882/bt-airskin-t10-7908985915513-BBT10B_2.webp?v=639313094092400000'),
  ('T20', 'T20', '7908985915520', 19, 0.655, null, 49.21, 20.57, 38.07, '#a56634', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4442886/bt-airskin-t20-7908985915520-BBT20B_2.webp?v=639313096591870000'),
  ('T30', 'T30', '7908985915537', 20, 0.69, null, 39.95, 12.74, 23.84, '#7d5638', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4442891/bt-airskin-t30-7908985915537-BBT30B_2.webp?v=639313099417530000'),
  ('T40', 'T40', '7908985915544', 21, 0.724, null, 45.77, 22.91, 32.31, '#9d5c37', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4442942/bt-airskin-t40-7908985915544-BBT40B_2.webp?v=639313104898600000'),
  ('T50', 'T50', '7908985915551', 22, 0.759, null, 42.32, 21.98, 35.54, '#925429', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4442947/bt-airskin-t50-7908985915551-BBT50B_2.webp?v=639313107484730000'),
  ('T60', 'T60', '7908985915568', 23, 0.793, null, 40.99, 16.66, 35.03, '#885526', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4442951/bt-airskin-t60-7908985915568-BBT60B_2.webp?v=639313109438670000'),
  ('D10', 'D10', '7908985915575', 24, 0.828, null, 36.62, 21.71, 36.05, '#82471b', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4441968/bt-airskin-d10-7908985915575-BBD10B_2.webp?v=639312943761970000'),
  ('D20', 'D20', '7908985915582', 25, 0.862, null, 34.83, 25.03, 34.2, '#81401b', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4441999/bt-airskin-d20-7908985915582-BBD20B_2.webp?v=639312944397100000'),
  ('D30', 'D30', '7908985915599', 26, 0.897, null, 32.07, 25.71, 34.63, '#7a3914', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4442042/bt-airskin-d30-7908985915599-BBD30B_2.webp?v=639312953662570000'),
  ('D40', 'D40', '7908985915605', 27, 0.931, null, 18.54, 19.09, 21.92, '#4c210d', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4442054/bt-airskin-d40-7908985915605-BBD40B_2.webp?v=639312955082600000'),
  ('D50', 'D50', '7908985915612', 28, 0.966, null, 18.15, 16.21, 21.3, '#48220d', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4442164/bt-airskin-d50-7908985915612-BBD50B_2.webp?v=639312961492800000'),
  ('D60', 'D60', '7908985915629', 29, 1, null, 14.78, 10.66, 13.2, '#381f13', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4442176/bt-airskin-d60-7908985915629-BBD60B_2.webp?v=639312962675970000')
) as v (codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
join public.linhas l on l.loja_id is null and l.nome = 'BT Air Skin'
join public.marcas m on m.id = l.marca_id and lower(m.nome) = lower('Bruna Tavares')
on conflict (linha_id, codigo) do update set nome = excluded.nome, ean = excluded.ean, posicao = excluded.posicao, profundidade = excluded.profundidade, subtom = excluded.subtom, lab_l = excluded.lab_l, lab_a = excluded.lab_a, lab_b = excluded.lab_b, hex = excluded.hex, cor_origem = excluded.cor_origem, cor_confianca = excluded.cor_confianca, swatch_url = excluded.swatch_url
where not exists (select 1 from public.linhas a where a.id = tons.linha_id and a.ativa);

-- Bauny Be Easy: 12 Tons
insert into public.tons (linha_id, codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
select l.id, v.codigo::text, v.nome::text, v.ean::text, v.posicao::integer, v.profundidade::numeric, v.subtom::text, v.lab_l::real, v.lab_a::real, v.lab_b::real, v.hex::text, v.cor_origem::text, v.cor_confianca::numeric, v.swatch_url::text
from (values
  ('10', '10', '7898713922794', 0, 0, null, 69.96, 17.14, 15.2, '#d39f90', 'swatch', 0.45, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/852596/7898713922794-7898713922800-7898713922817-7898713922824-7898713922831-7898713922848-7898713922855-7898713922862-7898713922879-7898713922886-7898713922893-7898713922909.jpg?v=638836237512100000'),
  ('20', '20', '7898713922800', 1, 0.091, null, 69.96, 17.14, 15.2, '#d39f90', 'swatch', 0.45, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/852663/7898713922794-7898713922800-7898713922817-7898713922824-7898713922831-7898713922848-7898713922855-7898713922862-7898713922879-7898713922886-7898713922893-7898713922909.jpg?v=638836253443570000'),
  ('30', '30', '7898713922817', 2, 0.182, null, 69.96, 17.14, 15.2, '#d39f90', 'swatch', 0.45, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/852659/7898713922794-7898713922800-7898713922817-7898713922824-7898713922831-7898713922848-7898713922855-7898713922862-7898713922879-7898713922886-7898713922893-7898713922909.jpg?v=638836252313370000'),
  ('40', '40', '7898713922824', 3, 0.273, null, 69.96, 17.14, 15.2, '#d39f90', 'swatch', 0.45, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/852655/7898713922794-7898713922800-7898713922817-7898713922824-7898713922831-7898713922848-7898713922855-7898713922862-7898713922879-7898713922886-7898713922893-7898713922909.jpg?v=638836248413230000'),
  ('50', '50', '7898713922831', 4, 0.364, null, 69.96, 17.14, 15.2, '#d39f90', 'swatch', 0.45, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/852648/7898713922794-7898713922800-7898713922817-7898713922824-7898713922831-7898713922848-7898713922855-7898713922862-7898713922879-7898713922886-7898713922893-7898713922909.jpg?v=638836247499230000'),
  ('60', '60', '7898713922848', 5, 0.455, null, 69.96, 17.14, 15.2, '#d39f90', 'swatch', 0.45, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/852626/7898713922794-7898713922800-7898713922817-7898713922824-7898713922831-7898713922848-7898713922855-7898713922862-7898713922879-7898713922886-7898713922893-7898713922909.jpg?v=638836246889770000'),
  ('70', '70', '7898713922855', 6, 0.545, null, 69.96, 17.14, 15.2, '#d39f90', 'swatch', 0.45, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/852622/7898713922794-7898713922800-7898713922817-7898713922824-7898713922831-7898713922848-7898713922855-7898713922862-7898713922879-7898713922886-7898713922893-7898713922909.jpg?v=638836246357530000'),
  ('80', '80', '7898713922862', 7, 0.636, null, 69.96, 17.14, 15.2, '#d39f90', 'swatch', 0.45, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/852618/7898713922794-7898713922800-7898713922817-7898713922824-7898713922831-7898713922848-7898713922855-7898713922862-7898713922879-7898713922886-7898713922893-7898713922909.jpg?v=638836245673000000'),
  ('90', '90', '7898713922879', 8, 0.727, null, 69.96, 17.14, 15.2, '#d39f90', 'swatch', 0.45, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/852614/7898713922794-7898713922800-7898713922817-7898713922824-7898713922831-7898713922848-7898713922855-7898713922862-7898713922879-7898713922886-7898713922893-7898713922909.jpg?v=638836245028570000'),
  ('100', '100', '7898713922886', 9, 0.818, null, 69.96, 17.14, 15.2, '#d39f90', 'swatch', 0.45, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/852610/7898713922794-7898713922800-7898713922817-7898713922824-7898713922831-7898713922848-7898713922855-7898713922862-7898713922879-7898713922886-7898713922893-7898713922909.jpg?v=638836244117900000'),
  ('110', '110', '7898713922893', 10, 0.909, null, 69.96, 17.14, 15.2, '#d39f90', 'swatch', 0.45, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/852606/7898713922794-7898713922800-7898713922817-7898713922824-7898713922831-7898713922848-7898713922855-7898713922862-7898713922879-7898713922886-7898713922893-7898713922909.jpg?v=638836243501030000'),
  ('120', '120', '7898713922909', 11, 1, null, 69.96, 17.14, 15.2, '#d39f90', 'swatch', 0.45, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/852600/7898713922794-7898713922800-7898713922817-7898713922824-7898713922831-7898713922848-7898713922855-7898713922862-7898713922879-7898713922886-7898713922893-7898713922909.jpg?v=638836242666870000')
) as v (codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
join public.linhas l on l.loja_id is null and l.nome = 'Be Easy'
join public.marcas m on m.id = l.marca_id and lower(m.nome) = lower('Bauny')
on conflict (linha_id, codigo) do update set nome = excluded.nome, ean = excluded.ean, posicao = excluded.posicao, profundidade = excluded.profundidade, subtom = excluded.subtom, lab_l = excluded.lab_l, lab_a = excluded.lab_a, lab_b = excluded.lab_b, hex = excluded.hex, cor_origem = excluded.cor_origem, cor_confianca = excluded.cor_confianca, swatch_url = excluded.swatch_url
where not exists (select 1 from public.linhas a where a.id = tons.linha_id and a.ativa);

-- Dailus Cover Fix: 12 Tons
insert into public.tons (linha_id, codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
select l.id, v.codigo::text, v.nome::text, v.ean::text, v.posicao::integer, v.profundidade::numeric, v.subtom::text, v.lab_l::real, v.lab_a::real, v.lab_b::real, v.hex::text, v.cor_origem::text, v.cor_confianca::numeric, v.swatch_url::text
from (values
  ('D1', 'Claro', '7894222041032', 0, 0, null, 82.68, 7.8, 18.46, '#eac8ac', 'swatch', 0.97, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/682281/base-liquida-dailus-cover-fix-fps-30-20-3-.jpg.jpg?v=638640834184900000'),
  ('D2', 'Claro', '7894222041049', 1, 0.091, null, 82.68, 7.8, 18.46, '#eac8ac', 'swatch', 0.97, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/682285/base-liquida-dailus-cover-fix-fps-30-20-3-.jpg.jpg?v=638640834184930000'),
  ('D3', 'Claro', '7894222041056', 2, 0.182, null, 79.67, 10.42, 25.66, '#e9bd96', 'swatch', 0.99, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/682294/base-liquida-dailus-cover-fix-fps-30-20-2-.jpg.jpg?v=638640836062170000'),
  ('D4', 'Claro', '7894222041063', 3, 0.273, null, 78.48, 10.63, 25.38, '#e6ba94', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/682306/base-liquida-dailus-cover-fix-fps-30-20-2-.jpg.jpg?v=638640837741500000'),
  ('D5', 'Médio', '7894222041070', 4, 0.364, null, 73.71, 13.42, 27.71, '#deab83', 'swatch', 0.93, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/682310/base-liquida-dailus-cover-fix-fps-30-20-2-.jpg.jpg?v=638640838657700000'),
  ('D6', 'Médio', '7894222041087', 5, 0.455, null, 69.67, 13.71, 26.84, '#d2a07a', 'swatch', 0.98, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/682322/base-liquida-dailus-cover-fix-fps-30-20-1-.jpg.jpg?v=638640839518670000'),
  ('D7', 'Médio', '7894222041094', 6, 0.545, null, 64.03, 15.07, 30.06, '#c59066', 'swatch', 0.94, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/682331/base-liquida-dailus-cover-fix-fps-30-20-3-.jpg.jpg?v=638640843222170000'),
  ('D8', 'Médio', '7894222041100', 7, 0.636, null, 55.88, 16.3, 30.83, '#b07a51', 'swatch', 0.98, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/690457/base-liquida-dailus-cover-fix-fps-30--2-.jpg?v=638652837076400000'),
  ('D9', 'Escura', '7894222041117', 8, 0.727, null, 53.44, 18.17, 25.79, '#aa7354', 'swatch', 0.98, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/690461/base-liquida-dailus-cover-fix-fps-30--3-.jpg?v=638652838315770000'),
  ('D10', 'Escura', '7894222041124', 9, 0.818, null, 42.05, 23.4, 24.46, '#91533c', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/682355/base-liquida-dailus-cover-fix-fps-30-20-2-.jpg.jpg?v=638640846543670000'),
  ('D11', 'Escura', '7894222041131', 10, 0.909, null, 34.22, 19.07, 17.27, '#744436', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/682367/base-liquida-dailus-cover-fix-fps-30-20-2-.jpg.jpg?v=638640846982900000'),
  ('D12', 'Escura', '7894222041148', 11, 1, null, 26.13, 15.71, 14.25, '#5a3429', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/682371/base-liquida-dailus-cover-fix-fps-30-20-3-.jpg.jpg?v=638640846983500000')
) as v (codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
join public.linhas l on l.loja_id is null and l.nome = 'Cover Fix'
join public.marcas m on m.id = l.marca_id and lower(m.nome) = lower('Dailus')
on conflict (linha_id, codigo) do update set nome = excluded.nome, ean = excluded.ean, posicao = excluded.posicao, profundidade = excluded.profundidade, subtom = excluded.subtom, lab_l = excluded.lab_l, lab_a = excluded.lab_a, lab_b = excluded.lab_b, hex = excluded.hex, cor_origem = excluded.cor_origem, cor_confianca = excluded.cor_confianca, swatch_url = excluded.swatch_url
where not exists (select 1 from public.linhas a where a.id = tons.linha_id and a.ativa);

-- Mari Maria Cover Up: 41 Tons
insert into public.tons (linha_id, codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
select l.id, v.codigo::text, v.nome::text, v.ean::text, v.posicao::integer, v.profundidade::numeric, v.subtom::text, v.lab_l::real, v.lab_a::real, v.lab_b::real, v.hex::text, v.cor_origem::text, v.cor_confianca::numeric, v.swatch_url::text
from (values
  ('01', '01', '7898964681204', 0, 0, null, 85.17, 14.25, 24.15, '#ffcaa8', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/536414/base-liquida-matte-mari-maria-cover-up--3-.jpg?v=638865563952800000'),
  ('02', '02', '7898964681211', 1, 0.025, null, 82.53, 16.1, 32.12, '#fec192', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/536418/base-liquida-matte-mari-maria-cover-up--3-.jpg?v=638865563953430000'),
  ('03', '03', '7898964681228', 2, 0.05, null, 82.03, 17.18, 29.33, '#fdbf96', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/536422/base-liquida-matte-mari-maria-cover-up--3-.jpg?v=638865563953600000'),
  ('04', '04', '7898964681235', 3, 0.075, null, 78.76, 22.56, 32.36, '#fdb288', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/536426/base-liquida-matte-mari-maria-cover-up--3-.jpg?v=638865563953730000'),
  ('05', '05', '7898964681242', 4, 0.1, null, 81.41, 18.8, 32.22, '#ffbc8f', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/536430/base-liquida-matte-mari-maria-cover-up--3-.jpg?v=638865563953900000'),
  ('06', '06', '7898964681259', 5, 0.125, null, 76.05, 19.31, 32.79, '#f0ad80', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/536434/base-liquida-matte-mari-maria-cover-up--3-.jpg?v=638865563954200000'),
  ('07', '07', '7898964681266', 6, 0.15, null, 71.27, 22.35, 31.67, '#e69e76', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/536438/base-liquida-matte-mari-maria-cover-up--3-.jpg?v=638865563954370000'),
  ('08', '08', '7898964681273', 7, 0.175, null, 75.07, 24.96, 36.41, '#f7a677', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/536442/base-liquida-matte-mari-maria-cover-up--3-.jpg?v=638865563954530000'),
  ('09', '09', '7898964681280', 8, 0.2, null, 75.53, 18.85, 30.98, '#edac82', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/536446/base-liquida-matte-mari-maria-cover-up--3-.jpg?v=638865563954700000'),
  ('10', '10', '7898964681297', 9, 0.225, null, 69.46, 22.56, 31.89, '#e19971', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/536458/base-liquida-matte-mari-maria-cover-up--3-.jpg?v=638865563954830000'),
  ('11', '11', '7898964681303', 10, 0.25, null, 70.59, 24.79, 38.85, '#ea9a67', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/536462/base-liquida-matte-mari-maria-cover-up--3-.jpg?v=638865563955170000'),
  ('12', '12', '7898964681310', 11, 0.275, null, 66.51, 23.83, 37.65, '#dc905f', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/536469/base-liquida-matte-mari-maria-cover-up--3-.jpg?v=638865563955300000'),
  ('13', '13', '7898964681327', 12, 0.3, null, 67.68, 26.12, 45.51, '#e59153', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/536473/base-liquida-matte-mari-maria-cover-up--3-.jpg?v=638865563955470000'),
  ('14', '14', '7898964681334', 13, 0.325, null, 61.47, 29.6, 45.51, '#d77e44', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/536477/base-liquida-matte-mari-maria-cover-up--3-.jpg?v=638865563955630000'),
  ('15', '15', '7898964681341', 14, 0.35, null, 59.49, 27.33, 37.66, '#cc7b4e', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/536481/base-liquida-matte-mari-maria-cover-up--3-.jpg?v=638865563955770000'),
  ('16', '16', '7898964681358', 15, 0.375, null, 62.65, 32.08, 45.58, '#de7f47', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/536485/base-liquida-matte-mari-maria-cover-up--3-.jpg?v=638865563955930000'),
  ('17', '17', '7898964681365', 16, 0.4, null, 52.71, 35.86, 47.66, '#c5622b', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/536489/base-liquida-matte-mari-maria-cover-up--3-.jpg?v=638865563956100000'),
  ('18', '18', '7898964681372', 17, 0.425, null, 51.17, 29.39, 42.03, '#b76432', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/536493/base-liquida-matte-mari-maria-cover-up--3-.jpg?v=638865563956230000'),
  ('19', '19', '7898964681389', 18, 0.45, null, 45.53, 30.42, 44.74, '#a8551f', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/536497/base-liquida-matte-mari-maria-cover-up--3-.jpg?v=638865563956870000'),
  ('20', '20', '7898964681396', 19, 0.475, null, 44.61, 22.99, 39.41, '#9b5927', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/536501/base-liquida-matte-mari-maria-cover-up--3-.jpg?v=638865563957200000'),
  ('21', '21', '7898964681402', 20, 0.5, null, 36.13, 22.7, 36.54, '#824519', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/536505/base-liquida-matte-mari-maria-cover-up--3-.jpg?v=638865563957330000'),
  ('22', '22', '7898964681419', 21, 0.525, null, 36.81, 26.16, 30.07, '#874427', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/536509/base-liquida-matte-mari-maria-cover-up--3-.jpg?v=638865563957500000'),
  ('23', '23', '7898964681426', 22, 0.55, null, 29.5, 20.01, 27.52, '#6b381b', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/536513/base-liquida-matte-mari-maria-cover-up--3-.jpg?v=638865563957670000'),
  ('24', '24', '7898964681433', 23, 0.575, null, 18.61, 16.24, 20.34, '#492310', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/536518/base-liquida-matte-mari-maria-cover-up--3-.jpg?v=638865563957800000'),
  ('MM25A', 'MM25A', '7898964681440', 24, 0.6, 'quente', 46.24, 26.81, 35.23, '#a45a33', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/829726/base-liquida-matte-mari-maria-cover-up-35g--2-.jpg.jpg?v=638804228436300000'),
  ('MM26V', 'MM26V', '7898964681457', 25, 0.625, 'quente', 31.68, 25.5, 34.96, '#793812', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/829728/base-liquida-matte-mari-maria-cover-up-35g--2-.jpg.jpg?v=638804228436470000'),
  ('MM27O', 'MM27O', '7898964681464', 26, 0.65, null, 41.46, 23.15, 32.84, '#91512c', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/829730/base-liquida-matte-mari-maria-cover-up-35g--2-.jpg.jpg?v=638804228436470000'),
  ('MM28R', 'MM28R', '7898964681471', 27, 0.675, 'frio', 40.49, 27.84, 36.07, '#954b25', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/829732/base-liquida-matte-mari-maria-cover-up-35g--2-.jpg.jpg?v=638804228436470000'),
  ('MM29A', 'MM29A', '7898964681488', 28, 0.7, 'quente', 40.49, 25.6, 36.21, '#924d24', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/829734/base-liquida-matte-mari-maria-cover-up-35g--2-.jpg.jpg?v=638804228436600000'),
  ('MM30O', 'MM30O', '7898964681495', 29, 0.725, null, 39.85, 19.15, 30.25, '#87512d', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/829736/base-liquida-matte-mari-maria-cover-up-35g--2-.jpg.jpg?v=638804228436600000'),
  ('MM31A', 'MM31A', '7898964681501', 30, 0.75, 'quente', 28.87, 23.3, 35.48, '#6e340a', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/829738/base-liquida-matte-mari-maria-cover-up-35g--2-.jpg.jpg?v=638804228436770000'),
  ('MM32V', 'MM32V', '7898964681518', 31, 0.775, 'quente', 32.15, 26.27, 29.9, '#7a391d', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/829750/base-liquida-matte-mari-maria-cover-up-35g--2-.jpg.jpg?v=638804251141670000'),
  ('MM33V', 'MM33V', '7898964681525', 32, 0.8, 'quente', 28.45, 29.44, 33.27, '#742d0f', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/829752/base-liquida-matte-mari-maria-cover-up-35g--2-.jpg.jpg?v=638804251141670000'),
  ('MM34N', 'MM34N', '7898964681532', 33, 0.825, 'neutro', 24.4, 25.57, 32.24, '#642807', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/829754/base-liquida-matte-mari-maria-cover-up-35g--2-.jpg.jpg?v=638804251141830000'),
  ('MM35N', 'MM35N', '7898964681549', 34, 0.85, 'neutro', 21.85, 28.24, 30.71, '#601f03', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/829756/base-liquida-matte-mari-maria-cover-up-35g--2-.jpg.jpg?v=638804251141830000'),
  ('MM36O', 'MM36O', '7898964681556', 35, 0.875, null, 31.17, 18.24, 25.75, '#6d3d21', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/829758/base-liquida-matte-mari-maria-cover-up-35g--2-.jpg.jpg?v=638804251141830000'),
  ('MM37N', 'MM37N', '7898964681563', 36, 0.9, 'neutro', 14.6, 20.15, 19.18, '#431707', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/829760/base-liquida-matte-mari-maria-cover-up-35g--2-.jpg.jpg?v=638804251142000000'),
  ('MM38V', 'MM38V', '7898964681570', 37, 0.925, 'quente', 9.52, 16.52, 11.48, '#321008', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/829762/base-liquida-matte-mari-maria-cover-up-35g--2-.jpg.jpg?v=638804251142000000'),
  ('MM39O', 'MM39O', '7898964681587', 38, 0.95, null, 12.21, 15.94, 13.18, '#38160d', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/829764/base-liquida-matte-mari-maria-cover-up-35g--2-.jpg.jpg?v=638804251142000000'),
  ('MM40V', 'MM40V', '7898964681594', 39, 0.975, 'quente', 13.91, 11.71, 7.99, '#361d19', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/829766/base-liquida-matte-mari-maria-cover-up-35g--2-.jpg.jpg?v=638804251142130000'),
  ('MM41N', 'MM41N', '7898964681600', 40, 1, 'neutro', 14.93, 11.46, 8.55, '#381f1a', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/829768/base-liquida-matte-mari-maria-cover-up-35g--2-.jpg.jpg?v=638804251142130000')
) as v (codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
join public.linhas l on l.loja_id is null and l.nome = 'Cover Up'
join public.marcas m on m.id = l.marca_id and lower(m.nome) = lower('Mari Maria')
on conflict (linha_id, codigo) do update set nome = excluded.nome, ean = excluded.ean, posicao = excluded.posicao, profundidade = excluded.profundidade, subtom = excluded.subtom, lab_l = excluded.lab_l, lab_a = excluded.lab_a, lab_b = excluded.lab_b, hex = excluded.hex, cor_origem = excluded.cor_origem, cor_confianca = excluded.cor_confianca, swatch_url = excluded.swatch_url
where not exists (select 1 from public.linhas a where a.id = tons.linha_id and a.ativa);

-- Maybelline SuperStay Active Wear: 14 Tons
insert into public.tons (linha_id, codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
select l.id, v.codigo::text, v.nome::text, v.ean::text, v.posicao::integer, v.profundidade::numeric, v.subtom::text, v.lab_l::real, v.lab_a::real, v.lab_b::real, v.hex::text, v.cor_origem::text, v.cor_confianca::numeric, v.swatch_url::text
from (values
  ('Fair Ivory', 'Fair Ivory', '0041554559392', 0, 0, null, 91.5, 7.87, 8.89, '#fde1d6', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1095151/base-matte-maybelline-superstay-fair-ivory--3-.jpg?v=638949483670930000'),
  ('Porcelain', 'Porcelain', '0041554541403', 1, 0.077, null, 91.48, 7.72, 9.38, '#fde1d5', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1095134/base-matte-maybelline-superstay-pocelain--1---1---3-.jpg?v=638949483668730000'),
  ('NaturaL Ivory', 'NaturaL Ivory', '0041554541410', 2, 0.154, null, 88.1, 11.28, 11.35, '#fbd5c8', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1100139/base-matte-maybelline-superstay-natural-ivory---1---3-.jpg?v=638950885196030000'),
  ('Classic Ivory', 'Classic Ivory', '0041554541427', 3, 0.231, null, 85.13, 10.53, 14.44, '#f3cdba', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1095054/base-matte-maybelline-ny-superstay-classic-ivory--1---3-.jpg?v=638949483656630000'),
  ('Warm Nude', 'Warm Nude', '0041554541434', 4, 0.308, null, 79.71, 15.43, 26.55, '#f2ba95', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4237919/base-matte-maybelline-superstay-warm-nude--1---3-.jpg?v=639305442186200000'),
  ('Buff Beige', 'Buff Beige', '41554541441', 5, 0.385, null, 78.95, 18.5, 22.88, '#f3b69a', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1095072/base-matte-maybelline-superstay-buff-beige--3---3-.jpg?v=638949483659000000'),
  ('Natural Beige', 'Natural Beige', '0041554541458', 6, 0.462, null, 82.38, 11.83, 22.77, '#f2c4a3', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4238016/base-matte-maybelline-superstay-natural-beige--1---3-.jpg?v=639305443309730000'),
  ('Sun Beige', 'Sun Beige', '0041554541465', 7, 0.538, null, 75.82, 17.44, 27.05, '#eaae8a', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1095090/base-matte-maybelline-superstay-sun-beige--1---3-.jpg?v=638949483661500000'),
  ('Golden', 'Golden', '0041554541472', 8, 0.615, null, 68.98, 23.81, 27.99, '#e09777', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1095099/base-matte-maybelline-superstay-golden--1---3-.jpg?v=638949483662500000'),
  ('Toffee', 'Toffee', '0041554541496', 9, 0.692, null, 74.21, 18.54, 24.81, '#e6a98a', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1095117/base-matte-maybelline-superstay-toffee--1---3-.jpg?v=638949483665730000'),
  ('Golden Caramel', 'Golden Caramel', '041554559422', 10, 0.769, null, 69.37, 17.8, 35.91, '#db9c69', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1095159/base-matte-maybelline-superstay-golden-caramel--3-.jpg?v=638949483671700000'),
  ('Mocha', 'Mocha', '41554541533', 11, 0.846, null, 52.25, 28.97, 43.8, '#ba6731', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1095143/base-matte-maybelline-ny-superstay-24h-mocha--3-.jpg?v=638949483669830000'),
  ('Deep Bronze', 'Deep Bronze', '0041554559446', 12, 0.923, null, 48.68, 24.72, 30.54, '#a76241', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1095167/base-matte-maybelline-superstay-deep--3-.jpg?v=638949483672970000'),
  ('Java', 'Java', '0041554559453', 13, 1, null, 42.85, 23.13, 29.09, '#945536', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1095175/base-matte-maybelline-superstay-java--3-.jpg?v=638949483673730000')
) as v (codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
join public.linhas l on l.loja_id is null and l.nome = 'SuperStay Active Wear'
join public.marcas m on m.id = l.marca_id and lower(m.nome) = lower('Maybelline')
on conflict (linha_id, codigo) do update set nome = excluded.nome, ean = excluded.ean, posicao = excluded.posicao, profundidade = excluded.profundidade, subtom = excluded.subtom, lab_l = excluded.lab_l, lab_a = excluded.lab_a, lab_b = excluded.lab_b, hex = excluded.hex, cor_origem = excluded.cor_origem, cor_confianca = excluded.cor_confianca, swatch_url = excluded.swatch_url
where not exists (select 1 from public.linhas a where a.id = tons.linha_id and a.ativa);

-- Vult Iconic Matte: 20 Tons
insert into public.tons (linha_id, codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
select l.id, v.codigo::text, v.nome::text, v.ean::text, v.posicao::integer, v.profundidade::numeric, v.subtom::text, v.lab_l::real, v.lab_a::real, v.lab_b::real, v.hex::text, v.cor_origem::text, v.cor_confianca::numeric, v.swatch_url::text
from (values
  ('110F', '110F', '7899852025902', 0, 0, 'frio', 82.37, 6.5, 15.78, '#e5c8b0', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3254272/7899852025902_Imagem-2_1000x1000.jpg?v=639260482415870000'),
  ('120N', '120N', '7899852025674', 1, 0.053, 'neutro', 82.82, 5.71, 18.71, '#e6c9ac', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3254275/7899852025674_Imagem-3_1000x1000.jpg?v=639260482483630000'),
  ('140Q', '140Q', '7899852033273', 2, 0.105, 'quente', 79.55, 7.03, 23.1, '#e2bf9b', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3254289/7899852033273_Imagem-2_1000x1000.jpg?v=639260483263400000'),
  ('170Q', '170Q', '7899852025650', 3, 0.158, 'quente', 76.49, 8.45, 26.98, '#ddb68b', 'swatch', 0.94, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3254278/7899852025650-.jpg?v=639260482776600000'),
  ('200N', '200N', '7899852025643', 4, 0.211, 'neutro', 72.35, 11.31, 32.32, '#d8a977', 'swatch', 0.95, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3254428/7899852025643_Imagem-3_1000x1000.jpg?v=639260502648470000'),
  ('205N', '205N', '7899852025612', 5, 0.263, 'neutro', 73.61, 10.13, 30.2, '#d9ad7e', 'swatch', 0.96, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3254411/7899852025612_Imagem-3_1000x1000.jpg?v=639260501171570000'),
  ('210Q', '210Q', '7899852025636', 6, 0.316, 'quente', 77.77, 9.89, 27.42, '#e4b88e', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3254481/7899852025636_Imagem-3_1000x1000.jpg?v=639260503951470000'),
  ('215N', '215N', '7899852025605', 7, 0.368, 'neutro', 77.77, 9.89, 27.42, '#e4b88e', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3254312/7899852025605_Imagem-3_1000x1000.jpg?v=639260484193500000'),
  ('220Q', '220Q', '7899852025599', 8, 0.421, 'quente', 76.91, 9.72, 29.88, '#e2b687', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3254439/7899852025599_Imagem-3_1000x1000.jpg?v=639260503013070000'),
  ('225N', '225N', '7899852025629', 9, 0.474, 'neutro', 72.82, 12.79, 31.59, '#dca97a', 'swatch', 0.97, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3254269/7899852025629_Imagem-2_1000x1000.jpg?v=639260481739330000'),
  ('235N', '235N', '7899852025681', 10, 0.526, 'neutro', 74.77, 10.4, 36.83, '#e0af74', 'swatch', 0.98, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3254495/7899852025681_Imagem-3_1000x1000.jpg?v=639260504958330000'),
  ('250N', '250N', '7899852025667', 11, 0.579, 'neutro', 71.45, 11.06, 32.15, '#d5a675', 'swatch', 0.93, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3254492/7899852025667_Imagem-3_1000x1000.jpg?v=639260504411770000'),
  ('260N', '260N', '7899852030715', 12, 0.632, 'neutro', 68.97, 13.78, 39.69, '#d59e61', 'swatch', 0.93, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3254498/7899852030715_Imagem-3_1000x1000.jpg?v=639260505435000000'),
  ('270Q', '270Q', '7899852030722', 13, 0.684, 'quente', 69.95, 13.99, 39.29, '#d8a064', 'swatch', 0.97, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3254329/7899852030722_Imagem-3_1000x1000.jpg?v=639260484617600000'),
  ('275N', '275N', '7899852030739', 14, 0.737, 'neutro', 67.96, 17.96, 43.44, '#d99857', 'swatch', 0.98, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3254414/7899852030739_Imagem-2_1000x1000.jpg?v=639260501781970000'),
  ('290N', '290N', '7899852030746', 15, 0.789, 'neutro', 50.23, 19.84, 36.53, '#a66939', 'swatch', 0.74, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3254456/7899852030746_Imagem-3_1000x1000.jpg?v=639260503402770000'),
  ('300Q', '300Q', '7899852030753', 16, 0.842, 'quente', 48.2, 20.21, 37.48, '#a16433', 'swatch', 0.73, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3254425/7899852030753_Imagem-3_1000x1000.jpg?v=639260502281200000'),
  ('320N', '320N', '7899852030760', 17, 0.895, 'neutro', 45.28, 23.94, 39.3, '#9e5a29', 'swatch', 0.72, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3254408/7899852030760_Imagem-3_1000x1000--1-.jpg?v=639260500779400000'),
  ('325F', '325F', '7899852030777', 18, 0.947, 'frio', 37.03, 21.99, 27.41, '#82482c', 'swatch', 0.74, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3254309/7899852030777_Imagem-1_1000x1000.jpg?v=639260483881830000'),
  ('330Q', '330Q', '7899852033280', 19, 1, 'quente', 29.97, 17.9, 18.82, '#683b2a', 'swatch', 0.73, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3254292/7899852033280_Imagem-2_1000x1000.jpg?v=639260483560030000')
) as v (codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
join public.linhas l on l.loja_id is null and l.nome = 'Iconic Matte'
join public.marcas m on m.id = l.marca_id and lower(m.nome) = lower('Vult')
on conflict (linha_id, codigo) do update set nome = excluded.nome, ean = excluded.ean, posicao = excluded.posicao, profundidade = excluded.profundidade, subtom = excluded.subtom, lab_l = excluded.lab_l, lab_a = excluded.lab_a, lab_b = excluded.lab_b, hex = excluded.hex, cor_origem = excluded.cor_origem, cor_confianca = excluded.cor_confianca, swatch_url = excluded.swatch_url
where not exists (select 1 from public.linhas a where a.id = tons.linha_id and a.ativa);

-- Mari Maria Hype Up: 11 Tons
insert into public.tons (linha_id, codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
select l.id, v.codigo::text, v.nome::text, v.ean::text, v.posicao::integer, v.profundidade::numeric, v.subtom::text, v.lab_l::real, v.lab_a::real, v.lab_b::real, v.hex::text, v.cor_origem::text, v.cor_confianca::numeric, v.swatch_url::text
from (values
  ('H1', 'H1', '7898767911751', 0, 0, null, 80.3, 18.29, 28.91, '#f9b992', 'swatch', 0.92, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1399076/base-multifuncional-matte-mari-maria-makeup-hype-up--7-.jpg?v=639050431060170000'),
  ('H2', 'H2', '7898767911768', 1, 0.1, null, 71.07, 27.24, 35.51, '#ee9a6f', 'swatch', 0.97, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1399112/base-multifuncional-matte-mari-maria-makeup-hype-up--2-.jpg?v=639050433913770000'),
  ('H3', 'H3', '7898767911775', 2, 0.2, null, 76.95, 21.63, 39.73, '#f9ad75', 'swatch', 0.97, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1399118/base-multifuncional-matte-mari-maria-makeup-hype-up--2-.jpg?v=639050434737030000'),
  ('H4', 'H4', '7898767911782', 3, 0.3, null, 71.66, 27.77, 46.43, '#f49a5b', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1399124/base-multifuncional-matte-mari-maria-makeup-hype-up--2-.jpg?v=639050435685200000'),
  ('H5', 'H5', '7898767911799', 4, 0.4, null, 47.13, 28.75, 43.22, '#aa5a26', 'swatch', 0.94, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1399130/base-multifuncional-matte-mari-maria-makeup-hype-up--5-.jpg?v=639050436469100000'),
  ('H6', 'H6', '7898767911805', 5, 0.5, null, 41.67, 29.48, 38.91, '#9b4d22', 'swatch', 0.67, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1399138/base-multifuncional-matte-mari-maria-makeup-hype-up--3-.jpg?v=639050437864270000'),
  ('H7', 'H7', '7898767911812', 6, 0.6, null, 43, 28.06, 43.65, '#9d511b', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1403161/base-multifuncional-matte-mari-maria-makeup-hype-up--2-.jpg?v=639053006654630000'),
  ('H8', 'H8', '7898767911829', 7, 0.7, null, 28.34, 31.32, 38.61, '#762b03', 'swatch', 0.93, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1399144/base-multifuncional-matte-mari-maria-makeup-hype-up--4-.jpg?v=639050438534500000'),
  ('H9', 'H9', '7898767911836', 8, 0.8, null, 8.7, 26.32, 12.82, '#3a0302', 'swatch', 0.6, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1399150/base-multifuncional-matte-mari-maria-makeup-hype-up--7-.jpg?v=639050439185470000'),
  ('H10', 'H10', '7898767911843', 9, 0.9, null, 74.13, 14.54, 14.65, '#daac9c', 'swatch', 0.2, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1399158/base-multifuncional-matte-mari-maria-makeup-hype-up--5-.jpg?v=639050439186570000'),
  ('H11', 'H11', '7898767911850', 10, 1, null, 5.48, 15.8, 8.21, '#280701', 'swatch', 0.54, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1399162/base-multifuncional-matte-mari-maria-makeup-hype-up--13-.jpg?v=639053006271000000')
) as v (codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
join public.linhas l on l.loja_id is null and l.nome = 'Hype Up'
join public.marcas m on m.id = l.marca_id and lower(m.nome) = lower('Mari Maria')
on conflict (linha_id, codigo) do update set nome = excluded.nome, ean = excluded.ean, posicao = excluded.posicao, profundidade = excluded.profundidade, subtom = excluded.subtom, lab_l = excluded.lab_l, lab_a = excluded.lab_a, lab_b = excluded.lab_b, hex = excluded.hex, cor_origem = excluded.cor_origem, cor_confianca = excluded.cor_confianca, swatch_url = excluded.swatch_url
where not exists (select 1 from public.linhas a where a.id = tons.linha_id and a.ativa);

-- Tirtir Mask Fit Red Cushion: 29 Tons
insert into public.tons (linha_id, codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
select l.id, v.codigo::text, v.nome::text, v.ean::text, v.posicao::integer, v.profundidade::numeric, v.subtom::text, v.lab_l::real, v.lab_a::real, v.lab_b::real, v.hex::text, v.cor_origem::text, v.cor_confianca::numeric, v.swatch_url::text
from (values
  ('13N Fair Ivory', '13N Fair Ivory', '8809928134840', 0, 0, 'neutro', 33.66, 52.96, 23.95, '#9c162d', 'swatch', 0.42, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/904864/8809928134840--1--2.jpg?v=638876599783900000'),
  ('15C Fair Porcelain', '15C Fair Porcelain', '8809928134857', 1, 0.05, 'frio', 87.17, 8.59, 13.67, '#f5d4c1', 'swatch', 0.42, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/904874/8809928134857--1-.jpg?v=638876601272830000'),
  ('17C Porcelain', '17C Porcelain', '8809679696444', 2, 0.1, 'frio', 33.95, 53.06, 23.96, '#9d172d', 'swatch', 0.43, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/904883/8809679696444--1--2.jpg?v=638876615656900000'),
  ('17N Vanilla', '17N Vanilla', '8809928134864', 3, 0.1, 'neutro', 87.49, 6.46, 18.3, '#f5d6b9', 'swatch', 0.42, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/904890/8809928134864--1-.jpg?v=638876617987530000'),
  ('17W French Vanilla', '17W French Vanilla', '8809928134871', 4, 0.1, 'quente', 88.7, 4.04, 18.39, '#f4dbbc', 'swatch', 0.42, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/904898/8809928134871--2-.jpg?v=638876623621500000'),
  ('21C Cool Ivory', '21C Cool Ivory', '8809928134888', 5, 0.15, 'frio', 81.81, 11.33, 18.19, '#edc3aa', 'swatch', 0.42, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/904906/8809928134888--1-.jpg?v=638876624256900000'),
  ('21N Ivory', '21N Ivory', '8809679696451', 6, 0.15, 'neutro', 34.24, 53.19, 23.98, '#9e182e', 'swatch', 0.44, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4238544/8809679696451--1--2.jpg?v=639305446672730000'),
  ('21W Natural Ivory', '21W Natural Ivory', '8809928133867', 7, 0.15, 'quente', 83.54, 4.34, 23.68, '#e9cca4', 'swatch', 0.42, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/904950/8809928133867--2-.jpg?v=638876634736730000'),
  ('22N Shell Beige', '22N Shell Beige', '8809928137414', 8, 0.2, 'neutro', 34.27, 53.22, 24.02, '#9e182e', 'swatch', 0.45, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/904959/8809928137414--1--2.jpg?v=638876635877730000'),
  ('23N Sand', '23N Sand', '8809679696468', 9, 0.25, 'neutro', 34.27, 53.19, 24.02, '#9e182e', 'swatch', 0.44, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4281665/8809679696468--1-0-2.jpg?v=639306866668900000'),
  ('24N Latte', '24N Latte', '8809928133249', 10, 0.3, 'neutro', 76.38, 12.27, 28.72, '#e4b388', 'swatch', 0.42, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/904974/8809928133249--2-.jpg?v=638876637594370000'),
  ('24Ww Soft Beige', '24Ww Soft Beige', '8809928133874', 11, 0.3, 'quente', 34.28, 53.21, 23.91, '#9e182e', 'swatch', 0.44, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/904983/8809928133874--1--2.jpg?v=638876640584700000'),
  ('25N Mocha', '25N Mocha', '8809928133263', 12, 0.35, 'neutro', 34.25, 53.2, 23.91, '#9e182e', 'swatch', 0.44, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/904994/8809928133263--1--2.jpg?v=638876641312200000'),
  ('27C Cool Beige', '27C Cool Beige', '8809928135830', 13, 0.4, 'frio', 34.25, 53.19, 23.93, '#9e182e', 'swatch', 0.44, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/905002/8809928135830--1--2.jpg?v=638876642041300000'),
  ('27N Camel', '27N Camel', '8809928133287', 14, 0.4, 'neutro', 33.83, 53.01, 24.03, '#9d172d', 'swatch', 0.43, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/905010/8809928133287--2-.jpg?v=638876642752330000'),
  ('28N Oat', '28N Oat', '8809928137438', 15, 0.45, 'neutro', 34.13, 53.1, 24.1, '#9e182d', 'swatch', 0.44, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/905018/8809928137438--1--2.jpg?v=638876643466300000'),
  ('29N Natural Beige', '29N Natural Beige', '8809928133881', 16, 0.5, 'neutro', 33.93, 53.04, 24.04, '#9d172d', 'swatch', 0.43, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/905049/8809928133881--1--2.jpg?v=638876644617130000'),
  ('30N Rich Honey', '30N Rich Honey', '8809928135847', 17, 0.55, 'neutro', 33.89, 53.04, 24.02, '#9d172d', 'swatch', 0.43, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/905060/8809928135847--1--2.jpg?v=638876645304400000'),
  ('31N French Beige', '31N French Beige', '8809928135854', 18, 0.6, 'neutro', 33.9, 53.04, 24.02, '#9d172d', 'swatch', 0.43, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/905068/8809928135854--1--2.jpg?v=638876645961370000'),
  ('33N Macchiato', '33N Macchiato', '8809928134901', 19, 0.65, 'neutro', 69.28, 14.41, 29.61, '#d39e74', 'swatch', 0.42, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/905075/8809928134901--2-.jpg?v=638876646792500000'),
  ('33W Ginger', '33W Ginger', '8809928135861', 20, 0.65, 'quente', 68.17, 11.92, 31.98, '#cd9d6d', 'swatch', 0.42, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/905083/8809928135861--2-.jpg?v=638876648298370000'),
  ('34N Pecan', '34N Pecan', '8809928135885', 21, 0.7, 'neutro', 67.32, 14.85, 29.38, '#ce9970', 'swatch', 0.42, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/905094/8809928135885--2-.jpg?v=638876649055100000'),
  ('34W Toffee', '34W Toffee', '8809928135892', 22, 0.7, 'quente', 67.13, 13.77, 32.13, '#cd996a', 'swatch', 0.42, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/905152/8809928135892--2-.jpg?v=638876651597170000'),
  ('35N Walnut', '35N Walnut', '8809928134918', 23, 0.75, 'neutro', 65.36, 17.12, 32.17, '#cd9266', 'swatch', 0.42, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/905144/8809928134918--2-.jpg?v=638876650900330000'),
  ('37C Almond', '37C Almond', '8809928135908', 24, 0.8, 'frio', 33.73, 52.8, 23.93, '#9c172d', 'swatch', 0.43, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/905164/8809928135908--1--2.jpg?v=638876652353630000'),
  ('40N Cinnamon', '40N Cinnamon', '8809928134925', 25, 0.85, 'neutro', 61.27, 17.66, 32.58, '#c2875b', 'swatch', 0.42, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/905174/8809928134925--2-.jpg?v=638876653502070000'),
  ('43N Deep Cocoa', '43N Deep Cocoa', '8809928134932', 26, 0.9, 'neutro', 52.2, 19.17, 31.84, '#aa6f47', 'swatch', 0.42, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/905185/8809928134932--2-.jpg?v=638876654807500000'),
  ('47N Ebony', '47N Ebony', '8809928137476', 27, 0.95, 'neutro', 27.96, 18.19, 23.74, '#64361e', 'swatch', 0.42, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/905133/8809928137476--2-.jpg?v=638876650258300000'),
  ('51N Fudge', '51N Fudge', '8809928135915', 28, 1, 'neutro', 23.76, 17.82, 20.79, '#582d1a', 'swatch', 0.42, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/905102/8809928135915--1-.jpg?v=638876649592570000')
) as v (codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
join public.linhas l on l.loja_id is null and l.nome = 'Mask Fit Red Cushion'
join public.marcas m on m.id = l.marca_id and lower(m.nome) = lower('Tirtir')
on conflict (linha_id, codigo) do update set nome = excluded.nome, ean = excluded.ean, posicao = excluded.posicao, profundidade = excluded.profundidade, subtom = excluded.subtom, lab_l = excluded.lab_l, lab_a = excluded.lab_a, lab_b = excluded.lab_b, hex = excluded.hex, cor_origem = excluded.cor_origem, cor_confianca = excluded.cor_confianca, swatch_url = excluded.swatch_url
where not exists (select 1 from public.linhas a where a.id = tons.linha_id and a.ativa);

-- Maybelline Fit Me Matte: 15 Tons
insert into public.tons (linha_id, codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
select l.id, v.codigo::text, v.nome::text, v.ean::text, v.posicao::integer, v.profundidade::numeric, v.subtom::text, v.lab_l::real, v.lab_a::real, v.lab_b::real, v.hex::text, v.cor_origem::text, v.cor_confianca::numeric, v.swatch_url::text
from (values
  ('110', '110', '7899706201414', 0, 0, null, 93.03, 5.24, 11.96, '#ffe7d4', 'swatch', 0.56, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3879723/textura-fit-me-fps-110.jpg?v=639293426023400000'),
  ('118', '118', '7899706200943', 1, 0.071, null, 84.46, 8.27, 24.54, '#f3cca5', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3879812/textura-fit-me-fps-118.jpg?v=639293430359700000'),
  ('120', '120', '7899706200974', 2, 0.143, null, 82.05, 11.93, 20.62, '#f0c3a6', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3879875/textura-fit-me-fps-120.jpg?v=639293430667400000'),
  ('133', '133', '7899706201032', 3, 0.214, null, 77.23, 16.93, 31.03, '#efb286', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3880122/textura-fit-me-fps-133.jpg?v=639293432017700000'),
  ('135', '135', '7899706201001', 4, 0.286, null, 75.98, 16.44, 29.88, '#eaaf85', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3879998/textura-fit-me-fps-135.jpg?v=639293431291270000'),
  ('220', '220', '7899706200851', 5, 0.357, null, 72.59, 15, 25.31, '#dca785', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3879731/textura-fit-me-fps-220.jpg?v=639293426733970000'),
  ('230', '230', '7899706201247', 6, 0.429, null, 75.51, 13.29, 25.91, '#e2b08b', 'swatch', 0.9, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3880138/Gemini_Generated_Image_kh84jgkh84jgkh84.jpg?v=639293436875900000'),
  ('235', '235', '7899706200912', 7, 0.5, null, 71.27, 18.27, 29.5, '#dfa17a', 'swatch', 0.96, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3341889/textura-fit-me-fps-235.jpg?v=639271666699570000'),
  ('246', '246', '7899706200882', 8, 0.571, null, 72.18, 21.5, 33.13, '#e8a176', 'swatch', 0.96, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3879739/textura-fit-me-fps-246.jpg?v=639293427667530000'),
  ('326', '326', '7899706201261', 9, 0.643, null, 68.93, 21.5, 33.15, '#de986d', 'swatch', 0.96, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3880130/textura-fit-me-fps-326.jpg?v=639293432932930000'),
  ('330', '330', '7899706200790', 10, 0.714, null, 57.16, 19.75, 32.16, '#b97b52', 'swatch', 0.95, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3879707/textura-fit-me-fps-330.jpg?v=639293425310370000'),
  ('332', '332', '7899706200820', 11, 0.786, null, 57.92, 18.3, 32.27, '#b97e53', 'swatch', 0.95, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3879715/textura-fit-me-fps-332.jpg?v=639293425661300000'),
  ('341', '341', '7899706200769', 12, 0.857, null, 56.63, 31.61, 29.11, '#c77157', 'swatch', 0.86, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3879699/textura-fit-me-fps-341.jpg?v=639293424932330000'),
  ('351', '351', '7899706200738', 13, 0.929, null, 48.27, 30.54, 24.72, '#ac5d4b', 'swatch', 0.86, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3879656/textura-fit-me-fps-351.jpg?v=639293424584400000'),
  ('361', '361', '7899706200684', 14, 1, null, 40.58, 21.13, 18.06, '#885243', 'swatch', 0.83, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3879567/textura-fit-me-fps-361.jpg?v=639293423991770000')
) as v (codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
join public.linhas l on l.loja_id is null and l.nome = 'Fit Me Matte'
join public.marcas m on m.id = l.marca_id and lower(m.nome) = lower('Maybelline')
on conflict (linha_id, codigo) do update set nome = excluded.nome, ean = excluded.ean, posicao = excluded.posicao, profundidade = excluded.profundidade, subtom = excluded.subtom, lab_l = excluded.lab_l, lab_a = excluded.lab_a, lab_b = excluded.lab_b, hex = excluded.hex, cor_origem = excluded.cor_origem, cor_confianca = excluded.cor_confianca, swatch_url = excluded.swatch_url
where not exists (select 1 from public.linhas a where a.id = tons.linha_id and a.ativa);

-- Dailus Ultra Cobertura: 12 Tons
insert into public.tons (linha_id, codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
select l.id, v.codigo::text, v.nome::text, v.ean::text, v.posicao::integer, v.profundidade::numeric, v.subtom::text, v.lab_l::real, v.lab_a::real, v.lab_b::real, v.hex::text, v.cor_origem::text, v.cor_confianca::numeric, v.swatch_url::text
from (values
  ('D1 Claro', 'D1 Claro', '7894222029634', 0, 0, null, 84.49, 7.06, 13.39, '#eaceba', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/460819/base-matte-dailus-ultra-cobertura-d1-claro-2.jpg?v=637711340376130000'),
  ('D2 Claro', 'D2 Claro', '7894222029641', 1, 0.091, null, 86.84, 2.49, 13.71, '#e9d7c0', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/460827/base-matte-dailus-ultra-cobertura-d2-claro-2.jpg?v=637711342401500000'),
  ('D3 Claro', 'D3 Claro', '7894222029658', 2, 0.182, null, 82.32, 9.06, 18.73, '#ebc6aa', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/460836/base-matte-dailus-ultra-cobertura-d3-claro-2.jpg?v=637711344499830000'),
  ('D4 Claro', 'D4 Claro', '7894222029665', 3, 0.273, null, 83.96, 6.11, 15.28, '#e8cdb5', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/460840/base-matte-dailus-ultra-cobertura-d4-claro-2.jpg?v=637711346557200000'),
  ('D5 Médio', 'D5 Médio', '7894222029672', 4, 0.364, null, 75.43, 7.83, 19.73, '#d6b496', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/460845/base-matte-dailus-ultra-cobertura-d5-medio-2.jpg?v=637711348557770000'),
  ('D6 Médio', 'D6 Médio', '7894222029689', 5, 0.455, null, 75.43, 7.83, 19.73, '#d6b496', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/460851/base-matte-dailus-ultra-cobertura-d6-medio-2.jpg?v=637711350568570000'),
  ('D7 Médio', 'D7 Médio', '7894222029696', 6, 0.545, null, 70.1, 14.25, 24.06, '#d3a180', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/460856/base-matte-dailus-ultra-cobertura-d7-medio-2.jpg?v=637711352452770000'),
  ('D8 Médio', 'D8 Médio', '7894222029702', 7, 0.636, null, 56.21, 18.86, 33.7, '#b5794d', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/460954/base-matte-dailus-ultra-cobertura-d8-2.jpg?v=637713625730030000'),
  ('D9 Escuro', 'D9 Escuro', '7894222029719', 8, 0.727, null, 68.6, 16.47, 29.61, '#d49b73', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/460958/base-matte-dailus-ultra-cobertura-d9-2.jpg?v=637713627703670000'),
  ('D10 Escuro', 'D10 Escuro', '7894222029726', 9, 0.818, null, 56.07, 24.41, 31.46, '#bc7551', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/460961/base-matte-dailus-ultra-cobertura-d10-2.jpg?v=637713629603730000'),
  ('D11 Escuro', 'D11 Escuro', '7894222029733', 10, 0.909, null, 51.94, 23.9, 26.13, '#ae6b50', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/460965/base-matte-dailus-ultra-cobertura-d11-2.jpg?v=637713631683730000'),
  ('D12 Escuro', 'D12 Escuro', '7894222029740', 11, 1, null, 35.41, 20.42, 14.26, '#78463e', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/460969/base-matte-dailus-ultra-cobertura-d12-2.jpg?v=637713633478430000')
) as v (codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
join public.linhas l on l.loja_id is null and l.nome = 'Ultra Cobertura'
join public.marcas m on m.id = l.marca_id and lower(m.nome) = lower('Dailus')
on conflict (linha_id, codigo) do update set nome = excluded.nome, ean = excluded.ean, posicao = excluded.posicao, profundidade = excluded.profundidade, subtom = excluded.subtom, lab_l = excluded.lab_l, lab_a = excluded.lab_a, lab_b = excluded.lab_b, hex = excluded.hex, cor_origem = excluded.cor_origem, cor_confianca = excluded.cor_confianca, swatch_url = excluded.swatch_url
where not exists (select 1 from public.linhas a where a.id = tons.linha_id and a.ativa);

-- Ruby Kisses Super Fixo: 14 Tons
insert into public.tons (linha_id, codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
select l.id, v.codigo::text, v.nome::text, v.ean::text, v.posicao::integer, v.profundidade::numeric, v.subtom::text, v.lab_l::real, v.lab_a::real, v.lab_b::real, v.hex::text, v.cor_origem::text, v.cor_confianca::numeric, v.swatch_url::text
from (values
  ('105', '105', '7908985904746', 0, 0, null, 55.9, 5.44, 5.17, '#93827d', 'swatch', 0.5, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/972116/base-liquida-ruby-kisses-super-fixo-28ml--4-.jpg?v=638908864605100000'),
  ('118', '118', '7908985904753', 1, 0.077, null, 64.83, 12.19, 32.3, '#c49464', 'swatch', 0.42, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/972151/base-liquida-ruby-kisses-super-fixo-28ml--10-.jpg?v=638908868035430000'),
  ('122', '122', '7908985904760', 2, 0.154, null, 57.6, 4.85, 4.83, '#978782', 'swatch', 0.42, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/972155/base-liquida-ruby-kisses-super-fixo-28ml--1-.jpg?v=638908869579330000'),
  ('130', '130', '7908985904777', 3, 0.231, null, 63.47, 17.51, 30.31, '#c78d65', 'swatch', 0.42, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/972164/base-liquida-ruby-kisses-super-fixo-28ml--2-.jpg?v=638908871972930000'),
  ('131', '131', '7908985904784', 4, 0.308, null, 57.02, 4.85, 4.82, '#958681', 'swatch', 0.43, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/972171/base-liquida-ruby-kisses-super-fixo-28ml--2-.jpg?v=638908875061230000'),
  ('220', '220', '7908985904791', 5, 0.385, null, 56.39, 4.86, 4.83, '#93847f', 'swatch', 0.43, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/972196/base-liquida-ruby-kisses-super-fixo-28ml--4-.jpg?v=638908877691930000'),
  ('230', '230', '7908985904807', 6, 0.462, null, 57.05, 4.86, 4.83, '#958681', 'swatch', 0.43, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/972206/base-liquida-ruby-kisses-super-fixo-28ml--2-.jpg?v=638908880140330000'),
  ('240', '240', '7908985904814', 7, 0.538, null, 55.55, 4.86, 4.84, '#91827d', 'swatch', 0.44, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/972219/base-liquida-ruby-kisses-super-fixo-28ml--6-.jpg?v=638908882576930000'),
  ('315', '315', '7908985904821', 8, 0.615, null, 47.64, 19.86, 32.35, '#9e633b', 'swatch', 0.42, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/972382/base-liquida-ruby-kisses-super-fixo-28ml--5-.jpg?v=638909554663600000'),
  ('335', '335', '7908985904838', 9, 0.692, null, 40.39, 24.46, 30.69, '#8f4e2e', 'swatch', 0.42, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/975382/base-liquida-ruby-kisses-super-fixo-28ml--6-.jpg?v=638909558651430000'),
  ('340', '340', '7908985904845', 10, 0.769, null, 30.34, 19.98, 26.25, '#6d3a1f', 'swatch', 0.42, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/975391/base-liquida-ruby-kisses-super-fixo-28ml--5-.jpg?v=638909559480970000'),
  ('347', '347', '7908985904852', 11, 0.846, null, 18.79, 16.42, 27.59, '#4b2300', 'swatch', 0.42, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/975400/base-liquida-ruby-kisses-super-fixo-28ml--8-.jpg?v=638909560268900000'),
  ('350', '350', '7908985904869', 12, 0.923, null, 12.59, 13.97, 18.64, '#381801', 'swatch', 0.42, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/975433/base-liquida-ruby-kisses-super-fixo-28ml--14-.jpg?v=638909563199330000'),
  ('435', '435', '7908985904876', 13, 1, null, 10.17, 13.12, 11.82, '#301409', 'swatch', 0.42, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/975446/base-liquida-ruby-kisses-super-fixo-28ml%20-2-.jpg?v=638909563199970000')
) as v (codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
join public.linhas l on l.loja_id is null and l.nome = 'Super Fixo'
join public.marcas m on m.id = l.marca_id and lower(m.nome) = lower('Ruby Kisses')
on conflict (linha_id, codigo) do update set nome = excluded.nome, ean = excluded.ean, posicao = excluded.posicao, profundidade = excluded.profundidade, subtom = excluded.subtom, lab_l = excluded.lab_l, lab_a = excluded.lab_a, lab_b = excluded.lab_b, hex = excluded.hex, cor_origem = excluded.cor_origem, cor_confianca = excluded.cor_confianca, swatch_url = excluded.swatch_url
where not exists (select 1 from public.linhas a where a.id = tons.linha_id and a.ativa);

-- Revlon ColorStay Pele Mista a Oleosa: 10 Tons
insert into public.tons (linha_id, codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
select l.id, v.codigo::text, v.nome::text, v.ean::text, v.posicao::integer, v.profundidade::numeric, v.subtom::text, v.lab_l::real, v.lab_a::real, v.lab_b::real, v.hex::text, v.cor_origem::text, v.cor_confianca::numeric, v.swatch_url::text
from (values
  ('180', '180', '309974700030', 0, 0, null, 72.9, 9.8, 24.04, '#d4ab88', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/942134/17539095699062.jpg?v=638896222008000000'),
  ('200', '200', '309974700047', 1, 0.111, null, 75.28, 10.84, 23.28, '#dcb18f', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/756017/17391361674198.jpg?v=638749727245330000'),
  ('220', '220', '309974700054', 2, 0.222, null, 68.69, 14.78, 27.34, '#d19d77', 'swatch', 0.55, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/824107/17440540104509.jpg?v=638797378182970000'),
  ('250', '250', '309974700078', 3, 0.333, null, 72.02, 11.08, 26.15, '#d4a881', 'swatch', 0.56, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/660356/17268389221995.jpg?v=638624587466730000'),
  ('300', '300', '309974700085', 4, 0.444, null, 72.44, 14.34, 26.53, '#dba782', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/987480/17561415780081.jpg?v=638919238576830000'),
  ('310', '310', '309974700092', 5, 0.556, null, 57.39, 10.65, 25.44, '#aa825e', 'swatch', 0.42, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/998987/17571271708480.jpg?v=638929566165000000'),
  ('320', '320', '309974700108', 6, 0.667, null, 63.19, 17.82, 30.35, '#c78c64', 'swatch', 1, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1161925/17571271625083.jpg?v=638972215436400000'),
  ('330', '330', '309974700115', 7, 0.778, null, 58.94, 18.28, 36.1, '#bd804f', 'swatch', 0.54, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3120651/17879919761488.jpg?v=639245664962030000'),
  ('360', '360', '309974700146', 8, 0.889, null, 57.69, 17.17, 34.99, '#b87e4e', 'swatch', 0.53, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3120645/17879919293494.jpg?v=639245664956670000'),
  ('400', '400', '309974700177', 9, 1, null, 51.88, 17.74, 36.96, '#a86f3c', 'swatch', 0.51, 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3120642/17879919184349.jpg?v=639245664956200000')
) as v (codigo, nome, ean, posicao, profundidade, subtom, lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
join public.linhas l on l.loja_id is null and l.nome = 'ColorStay Pele Mista a Oleosa'
join public.marcas m on m.id = l.marca_id and lower(m.nome) = lower('Revlon')
on conflict (linha_id, codigo) do update set nome = excluded.nome, ean = excluded.ean, posicao = excluded.posicao, profundidade = excluded.profundidade, subtom = excluded.subtom, lab_l = excluded.lab_l, lab_a = excluded.lab_a, lab_b = excluded.lab_b, hex = excluded.hex, cor_origem = excluded.cor_origem, cor_confianca = excluded.cor_confianca, swatch_url = excluded.swatch_url
where not exists (select 1 from public.linhas a where a.id = tons.linha_id and a.ativa);

-- Capas das embalagens (G37): o Widget só mostra quando a Loja liga "fotos das âncoras".
update public.linhas l set imagem_url = v.url
from (values
  ('MAC', 'Studio Fix Fluid', 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4228140-450-450/base-matte-mac-studio-fix-fluid--1-.jpg?v=639305397936130000'),
  ('Eudora', 'Niina Secrets Hidra Glow', 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/427835-450-450/base-liquida-niina-secrets-by-eudora-hidra-glow-95.jpg?v=637538339365500000'),
  ('Dior', 'Forever Skin Wear', 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1541062-450-450/1.3348901792585.jpg?v=639084262149330000'),
  ('Guerlain', 'Terracotta Le Teint', 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/582294-450-450/base-liquida-facial-guerlain-terracotta-le-teint--5-.jpg?v=638366940171300000'),
  ('Catharine Hill', 'Angel Wings Alta Cobertura', 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4212170-450-450/7898600994149_2.jpg?v=639305187144870000'),
  ('Payot', 'Matte Alta Cobertura', 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4241800-450-450/base-matte-payot--3-.jpg?v=639305466003230000'),
  ('Lancôme', 'Teint Idole Ultra Wear', 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3019840-450-450/3614273792509_01.jpg?v=639232808455770000'),
  ('Boca Rosa', 'Base Líquida Matte', 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3766795-450-450/base-liquida-matte-boca-rosa--1-.jpg?v=639288956207500000'),
  ('Estée Lauder', 'Double Wear', 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3015496-450-450/887167495364_1.jpg?v=639232166490400000'),
  ('Shiseido', 'Synchro Skin Radiant Lifting', 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/821065-450-450/base-liquida-shiseido-synchro-skin-radiant-lifting-foundation-fps30-30ml--2-.jpg.jpg?v=638792265483730000'),
  ('Océane', 'Skin Foundation', 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/576734-450-450/base-liquida-oceane-skin-foundation--5-.jpg?v=638621828075000000'),
  ('Boca Rosa', 'Stick Pele', 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/729650-450-450/STICKPELE-BR47-7908847800469-jpg.jpg?v=638724520011430000'),
  ('Fran by Franciny Ehlke', 'Base Matte', 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/471827-450-450/base-matte-fran-by-franciny-ehlke-c-02.jpg?v=637776150550200000'),
  ('Bruna Tavares', 'BT Skin', 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/429846-450-450/base-liquida-bt-skin-f60--4-.jpg?v=637548928234730000'),
  ('Too Faced', 'Born This Way', 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1375854-450-450/base-liquida-hidratante-too-faced-born-this-way-30ml--4-.jpg?v=639038513995800000'),
  ('Vizzela', 'Fix', 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/579992-450-450/base-liquida-vizzela-soft-matte-fix--1-.jpg?v=638355777709370000'),
  ('Vizzela', 'Satin', 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/485484-450-450/base-liquida-vizzela-satin-03.jpg?v=637866666826630000'),
  ('Bruna Tavares', 'BT Air Skin', 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4439610-450-450/bt-airskin-m30-7908985915476-BBM30B_1.webp?v=639312336863930000'),
  ('Bauny', 'Be Easy', 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/852598-450-450/base-tint-liquida-bauny-be-easy-fps20-35g--2-.jpg?v=638836243501500000'),
  ('Dailus', 'Cover Fix', 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/682369-450-450/base-liquida-dailus-cover-fix-fps-30-20-1-.jpg.jpg?v=638640846983330000'),
  ('Mari Maria', 'Cover Up', 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/536504-450-450/base-liquida-matte-mari-maria-cover-up--1-.jpg?v=638119875980300000'),
  ('Maybelline', 'SuperStay Active Wear', 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/4238015-450-450/base-matte-maybelline-superstay-natural-beige--1---1-.jpg?v=639305443309600000'),
  ('Vult', 'Iconic Matte', 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3254311-450-450/7899852025605_Imagem-2_1000x1000.jpg?v=639260484193500000'),
  ('Mari Maria', 'Hype Up', 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/1399149-450-450/base-multifuncional-matte-mari-maria-makeup-hype-up--9-.jpg?v=639050439185470000'),
  ('Tirtir', 'Mask Fit Red Cushion', 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/904889-450-450/8809928134864--2-.jpg?v=638876617987370000'),
  ('Maybelline', 'Fit Me Matte', 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/3880118-450-450/base-liquida-maybelline-fit-me-matte-fps22-133.jpg?v=639293432017400000'),
  ('Dailus', 'Ultra Cobertura', 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/460960-450-450/base-matte-dailus-ultra-cobertura-d10.jpg?v=637713629434300000'),
  ('Ruby Kisses', 'Super Fixo', 'https://epocacosmeticos.vteximg.com.br/arquivos/ids/972171-450-450/base-liquida-ruby-kisses-super-fixo-28ml--2-.jpg?v=638908875061230000'),
  ('Revlon', 'ColorStay Pele Mista a Oleosa', 'https://www.epocacosmeticos.com.br/default-og-image.png')
) as v (marca, nome, url), public.marcas m
where l.loja_id is null and l.nome = v.nome and m.id = l.marca_id and lower(m.nome) = lower(v.marca)
  and l.imagem_url is distinct from v.url;
