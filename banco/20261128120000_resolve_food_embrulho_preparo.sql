-- Leitura de dieta: alimentos escritos como preparação ("Filé de peito de frango
-- grelhado", "Espetinho de alcatra", "Salada de alface e tomate") não casavam
-- com a ontologia. Nas dietas reais salvas, 23 de 106 alimentos distintos (22%)
-- ficavam fora, e o motor tratava o alimento como não autorizado.
--
-- 1) resolve_food ganha um 5º passo, só alcançado quando os 4 anteriores falham:
--    tira o "embrulho" do preparo (filé de, espetinho de, hambúrguer caseiro de,
--    pasta de, mingau de, salada de, omelete de...) e tenta exato e prefixo de novo.
--    Como vem por último, nenhum termo que já resolvia muda de resultado.
--    "creme de", "caldo de" e "sopa de" ficam de fora de propósito: creme de leite
--    não é leite, caldo de carne não é carne.
-- 2) Aliases para termos genéricos que aparecem em dietas reais.

create or replace function public.resolve_food(p_termo text)
 returns table(canonical text, parent text, food_kind text)
 language sql
 stable
as $function$
  with base as (select public.normalize_food_term(p_termo) as t,
                       public.strip_preparo(p_termo)      as s),
  -- termo sem o embrulho de preparo: "file de peito de frango" -> "peito de frango"
  emb as (
    select btrim(regexp_replace(regexp_replace(base.s, '\s+', ' ', 'g'),
      '^(file|files|espetinho|espetinhos|hamburguer|hamburgueres|pasta|mingau|salada|saladas|'
      'bife|bifes|isca|iscas|posta|postas|omelete|omeletes|queijo)( caseir[oa]s?)? (de |da |do |com )?',
      '')) as w
    from base),
  -- 1) exato
  exato as (
    select fa.canonical, fa.parent, fa.food_kind, 1 as ord
    from public.food_aliases fa, base where fa.alias_norm = base.t),
  -- 2) sem preparo, e sem plural simples
  sem_preparo as (
    select fa.canonical, fa.parent, fa.food_kind, 2 as ord
    from public.food_aliases fa, base
    where base.s <> base.t
      and (fa.alias_norm = regexp_replace(base.s, '\s+', ' ', 'g')
        or fa.alias_norm = regexp_replace(regexp_replace(base.s,'\s+',' ','g'), 's$', ''))),
  -- 3) plural do termo original
  plural as (
    select fa.canonical, fa.parent, fa.food_kind, 3 as ord
    from public.food_aliases fa, base
    where fa.alias_norm = regexp_replace(base.t, 's\y', '', 'g')
       or fa.alias_norm = regexp_replace(base.t, 'es\y', '', 'g')),
  -- 4) prefixo mais longo presente na ontologia
  prefixo as (
    select fa.canonical, fa.parent, fa.food_kind, 4 as ord
    from public.food_aliases fa, base
    where length(fa.alias_norm) >= 4
      and (base.t like fa.alias_norm || ' %' or base.s like fa.alias_norm || ' %')
    order by length(fa.alias_norm) desc limit 1),
  -- 5) sem o embrulho de preparo: exato, depois prefixo mais longo
  embrulho as (
    select * from (
      select fa.canonical, fa.parent, fa.food_kind, 5 as ord,
             case when fa.alias_norm in (emb.w, regexp_replace(emb.w, 's$', '')) then 0 else 1 end as sub,
             length(fa.alias_norm) as len
      from public.food_aliases fa, emb, base
      where emb.w <> '' and emb.w <> regexp_replace(base.s, '\s+', ' ', 'g')
        and (fa.alias_norm in (emb.w, regexp_replace(emb.w, 's$', ''))
          or (length(fa.alias_norm) >= 4 and emb.w like fa.alias_norm || ' %'))
      order by sub, len desc limit 1) e)
  select canonical, parent, food_kind
  from (select canonical, parent, food_kind, ord from exato
        union all select canonical, parent, food_kind, ord from sem_preparo
        union all select canonical, parent, food_kind, ord from plural
        union all select canonical, parent, food_kind, ord from prefixo
        union all select canonical, parent, food_kind, ord from embrulho) x
  order by ord limit 1
$function$;

-- alias_norm é coluna gerada a partir de alias_raw
insert into public.food_aliases (alias_raw, canonical, parent, food_kind)
select v.raw, v.canonical, v.parent, v.kind
from (values
  ('Peixe',          'peixe',         'peixe',        'proteina'),
  ('Peixes',         'peixe',         'peixe',        'proteina'),
  ('Carne',          'carne_bovina',  'carne_bovina', 'proteina'),
  ('Carne vermelha', 'carne_bovina',  'carne_bovina', 'proteina'),
  ('Minas frescal',  'queijo_branco', null,           'laticinio'),
  ('Queijo minas frescal', 'queijo_branco', null,     'laticinio'),
  ('Minas',          'queijo_branco', null,           'laticinio'),
  ('Omelete',        'ovo',           null,           'proteina'),
  ('Salada',         'hortalica',     null,           'outro'),
  ('Salada crua',    'hortalica',     null,           'outro'),
  ('Salada verde',   'hortalica',     null,           'outro'),
  ('Legumes',        'hortalica',     null,           'outro'),
  ('Verduras',       'hortalica',     null,           'outro'),
  ('Folhas',         'hortalica',     null,           'outro'),
  ('Vegetais',       'hortalica',     null,           'outro')
) as v(raw, canonical, parent, kind)
where not exists (
  select 1 from public.food_aliases fa where fa.alias_norm = public.normalize_food_term(v.raw)
);
