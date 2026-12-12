-- ============================================================================
-- gift_tasks: abhakbare Aufgaben je Geschenkidee (#94, A4 Teil 2)
-- ============================================================================
-- Ausfuehrliche Erklaerung: docs/database-schema.md
-- Eine Zeile je Aufgabe ("Karte schreiben", "Einpacken" ...). Gehoert der
-- Idee (gifts) und verschwindet mit ihr (on delete cascade).
create table public.gift_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  gift_id uuid not null references public.gifts (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  done boolean not null default false,
  created_at timestamptz not null default now()
);

comment on table public.gift_tasks is
  'Abhakbare Aufgaben je Geschenkidee (#94). Reihenfolge ueber created_at.';

create index gift_tasks_gift_id_idx on public.gift_tasks (gift_id);
create index gift_tasks_user_id_idx on public.gift_tasks (user_id);

-- Row Level Security: jede:r sieht/aendert nur eigene Aufgaben. Beim Anlegen
-- muss die Idee zusaetzlich der/dem angemeldeten Nutzer:in gehoeren, sonst
-- koennte man Aufgaben an fremde Ideen haengen (gift_id ist nur ein FK).
alter table public.gift_tasks enable row level security;

create policy "gift_tasks_select_own" on public.gift_tasks
  for select using (auth.uid() = user_id);
create policy "gift_tasks_insert_own" on public.gift_tasks
  for insert with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.gifts g
      where g.id = gift_id and g.user_id = auth.uid()
    )
  );
-- with check wie beim Insert: sonst koennte man eine eigene Aufgabe per
-- update auf die gift_id einer fremden Idee umhaengen.
create policy "gift_tasks_update_own" on public.gift_tasks
  for update using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.gifts g
      where g.id = gift_id and g.user_id = auth.uid()
    )
  );
create policy "gift_tasks_delete_own" on public.gift_tasks
  for delete using (auth.uid() = user_id);
