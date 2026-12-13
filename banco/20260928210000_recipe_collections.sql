-- Coleções de receitas de parceiras (ex.: Maria Camila, @mariacamilarogo).
--
-- Uma coleção agrupa receitas de uma autora parceira, com página própria no
-- app, selo no modal e vídeo do preparo. A próxima parceira entra só com uma
-- linha nova aqui — sem mexer em código.
--
-- market_scope existe porque o app /es mostra receita sem tradução em pt-BR:
-- uma coleção brasileira apareceria em português para o público LATAM.
-- null = todos os mercados; 'br' = só Brasil.

create table if not exists public.recipe_collections (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  headline text,
  bio text,
  avatar_url text,
  cover_url text,
  instagram_handle text,
  instagram_url text,
  accent_color text,
  markets text[] not null default '{br}',
  is_published boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.recipe_collections enable row level security;

create policy "Everyone can view published collections"
  on public.recipe_collections for select
  using (is_published);

create policy "Only admins can modify collections"
  on public.recipe_collections for all
  using (exists (
    select 1 from public.user_profiles
    where user_profiles.user_id = auth.uid()
      and user_profiles.subscription_status = 'admin'
  ));

alter table public.recipes
  add column if not exists collection_id uuid references public.recipe_collections(id) on delete set null,
  add column if not exists source_video_url text,
  add column if not exists video_url text,
  add column if not exists video_poster_url text,
  add column if not exists market_scope text;

create index if not exists recipes_collection_id_idx on public.recipes (collection_id);

-- Vídeos de preparo (Reels das parceiras, com autorização da parceria).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('recipe-videos', 'recipe-videos', true, 26214400, array['video/mp4', 'image/jpeg'])
on conflict (id) do nothing;

insert into public.recipe_collections (slug, name, headline, bio, instagram_handle, instagram_url, accent_color, markets, sort_order)
values (
  'maria-camila',
  'Maria Camila',
  'Personal & Nutricionista',
  'Corredora que ama cozinhar. Receitas práticas pra comer bem e treinar melhor, do café da manhã ao jantar, com ingredientes de verdade.',
  'mariacamilarogo',
  'https://www.instagram.com/mariacamilarogo/',
  '#C8553D',
  '{br}',
  1
)
on conflict (slug) do nothing;
