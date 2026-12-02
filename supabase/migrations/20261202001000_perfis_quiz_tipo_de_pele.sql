-- O check de minimização do Quiz em `perfis` barrava qualquer chave com "pele", inclusive
-- `tipoDePele`, uma das 5 perguntas do Quiz do motor (RF-204: oleosa, mista, seca, normal): o Perfil
-- de quem respondia essa pergunta não era gravado. Tipo de pele não é cor nem escala. O check passa a
-- barrar o que fala de cor ou tom de pele, escala e fototipo, e a chave "pele" ou "skin" sozinha.

alter table public.perfis drop constraint perfis_quiz_check;
alter table public.perfis add constraint perfis_quiz_check check (
  jsonb_typeof(quiz) = 'object'
  and not jsonb_path_exists(
    quiz,
    '$.** ? (@.type() == "object").keyvalue() ? (@.key like_regex "(tom|cor|tone|colou?r)[_ -]?(d[aeo][_ -]?)?(pele|skin)|skin[_ -]?(tone|colou?r)|^(pele|skin)$|escala|fitzpatrick|monk|fototipo" flag "i")'
  )
);
