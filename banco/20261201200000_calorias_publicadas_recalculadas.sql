-- =============================================================================
-- Caloria publicada passa a ser a calculada nas receitas com cálculo completo
-- =============================================================================
--
-- Depois da tabela por alimento e das medidas caseiras (20261201150000 em diante),
-- 289 receitas ficaram com cálculo completo (todo ingrediente com composição e peso
-- conhecidos) e caloria publicada mais de 15% distante da calculada. Revisando as
-- piores, o erro estava na caloria publicada (brownie com 1.600 kcal por porção,
-- feijoada com feijão cru contado como cozido, omelete de gruyère com 280 kcal).
-- Decisão do Aron em 2026-12-01: trocar a publicada pela calculada.
--
-- Os valores antigos ficam em `recipes_calorias_backup_20261201` para desfazer:
--   update recipes r set calories = b.calories_antiga
--     from recipes_calorias_backup_20261201 b where b.id = r.id;
-- Receitas incompletas (cálculo com ingrediente sem peso ou sem tabela) NÃO mudam:
-- seguem na view `calorias_divergentes` para revisão manual.
-- =============================================================================

create table if not exists public.recipes_calorias_backup_20261201 (
  id uuid primary key,
  title text,
  calories_antiga integer,
  calories_nova integer,
  trocado_em timestamptz default now()
);
alter table public.recipes_calorias_backup_20261201 enable row level security;

insert into public.recipes_calorias_backup_20261201 (id, title, calories_antiga, calories_nova)
select id, title, kcal_publicada, kcal_recalculada
from public.calorias_divergentes
where macros_completos and kcal_recalculada > 0
on conflict (id) do nothing;

update public.recipes r
   set calories = b.calories_nova
  from public.recipes_calorias_backup_20261201 b
 where b.id = r.id;
