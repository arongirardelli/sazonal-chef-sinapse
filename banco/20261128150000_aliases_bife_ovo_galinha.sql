-- Achados no teste de 5 dietas (2026-11-28): termos comuns em dieta que não resolviam.
-- "Bife grelhado" sem resolver fazia o almoço sugerir feijoada vegana em vez de carne.
-- "bife" sozinho no Brasil é carne bovina; "bife de frango" continua indo para frango
-- pelo passo de embrulho do resolve_food.
insert into public.food_aliases (alias_raw, canonical, parent, food_kind)
select v.raw, v.canonical, v.parent, v.kind
from (values
  ('Bife',            'carne_bovina', 'carne_bovina', 'proteina'),
  ('Bife bovino',     'carne_bovina', 'carne_bovina', 'proteina'),
  ('Ovo de galinha',  'ovo',          null,           'proteina'),
  ('Ovos de galinha', 'ovo',          null,           'proteina'),
  ('Ovos inteiros',   'ovo',          null,           'proteina')
) as v(raw, canonical, parent, kind)
where not exists (
  select 1 from public.food_aliases fa where fa.alias_norm = public.normalize_food_term(v.raw)
);

-- O passo de prefixo do resolve_food acharia "bife" em "bife de frango": explícitos.
insert into public.food_aliases (alias_raw, canonical, parent, food_kind)
select v.raw, v.canonical, v.parent, v.kind
from (values
  ('Bife de frango',          'frango', null, 'proteina'),
  ('Bife de peito de frango', 'frango', null, 'proteina'),
  ('Bife de peru',            'peru',   null, 'proteina')
) as v(raw, canonical, parent, kind)
where not exists (
  select 1 from public.food_aliases fa where fa.alias_norm = public.normalize_food_term(v.raw)
);
