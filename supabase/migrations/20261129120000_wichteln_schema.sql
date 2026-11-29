-- ============================================================================
-- Geschenke-Manager: Wichteln (Secret Santa) - Datenbank-Schema
-- ============================================================================
-- Ausführliche Erklärung jeder Entscheidung: docs/database-schema.md
-- Anwenden: Supabase Dashboard -> SQL Editor -> diesen Inhalt einfügen -> Run
-- ============================================================================

-- ============================================================================
-- wichtel_groups: eine Wichtel-Runde, angelegt von einer Organisator:in
-- ============================================================================
create table public.wichtel_groups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  budget text,
  event_date date,
  invite_token uuid unique not null default gen_random_uuid(),
  drawn_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.wichtel_groups is
  'Wichtel-Gruppen. Die Organisator:in (user_id) verwaltet die Gruppe; Teilnehmende kommen über den Einladungslink.';
comment on column public.wichtel_groups.budget is
  'Freitext-Hinweis zum Budget (z. B. "ca. 20 €"). Nichts wird erzwungen.';
comment on column public.wichtel_groups.invite_token is
  'Öffentlicher Token des Gruppen-Einladungslinks. Nicht erratbar, wird nur serverseitig geprüft.';
comment on column public.wichtel_groups.drawn_at is
  'Gesetzt, sobald ausgelost wurde. Ab da sind Teilnehmer:innen und Ausschlüsse nicht mehr änderbar.';

-- ============================================================================
-- wichtel_participants: Teilnehmende einer Gruppe
-- ============================================================================
create table public.wichtel_participants (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.wichtel_groups (id) on delete cascade,
  name text not null,
  claim_token uuid unique,
  claimed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (group_id, name)
);

comment on table public.wichtel_participants is
  'Teilnehmende einer Wichtel-Gruppe. Namen sind innerhalb einer Gruppe eindeutig.';
comment on column public.wichtel_participants.claim_token is
  'Geheimer Token der Person. NULL = Name noch nicht bestätigt; wird beim Bestätigen gesetzt.';
comment on column public.wichtel_participants.claimed_at is
  'Zeitpunkt, zu dem die Person ihren Namen bestätigt hat.';

-- ============================================================================
-- wichtel_exclusions: Paare, die sich nicht gegenseitig beschenken sollen
-- ============================================================================
create table public.wichtel_exclusions (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.wichtel_groups (id) on delete cascade,
  participant_a_id uuid not null references public.wichtel_participants (id) on delete cascade,
  participant_b_id uuid not null references public.wichtel_participants (id) on delete cascade,
  check (participant_a_id <> participant_b_id)
);

comment on table public.wichtel_exclusions is
  'Ausschlüsse: Diese beiden Teilnehmenden werden bei der Auslosung nicht einander zugeteilt.';

-- ============================================================================
-- wichtel_assignments: Ergebnis der Auslosung (wer beschenkt wen)
-- ============================================================================
create table public.wichtel_assignments (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.wichtel_groups (id) on delete cascade,
  giver_id uuid not null unique references public.wichtel_participants (id) on delete cascade,
  receiver_id uuid not null unique references public.wichtel_participants (id) on delete cascade,
  created_at timestamptz not null default now(),
  check (giver_id <> receiver_id)
);

comment on table public.wichtel_assignments is
  'Auslosung: giver_id beschenkt receiver_id. Jede Person ist genau einmal Schenkende und einmal Beschenkte. Wird nie an die Organisator:in ausgegeben.';

-- ============================================================================
-- wichtel_wishes: Wunschliste einer Teilnehmenden Person
-- ============================================================================
create table public.wichtel_wishes (
  id uuid primary key default gen_random_uuid(),
  participant_id uuid not null references public.wichtel_participants (id) on delete cascade,
  title text not null,
  link text,
  created_at timestamptz not null default now()
);

comment on table public.wichtel_wishes is
  'Wünsche, die eine Teilnehmende Person für ihr Wichtel-Geschenk angibt.';

-- ============================================================================
-- updated_at automatisch aktuell halten (Funktion aus der initialen Migration)
-- ============================================================================
create trigger wichtel_groups_set_updated_at
  before update on public.wichtel_groups
  for each row execute function public.set_updated_at();

-- ============================================================================
-- Indizes für die häufigsten Abfragen (Filter/Join nach group_id, participant_id)
-- ============================================================================
create index wichtel_groups_user_id_idx on public.wichtel_groups (user_id);
create index wichtel_participants_group_id_idx on public.wichtel_participants (group_id);
create index wichtel_exclusions_group_id_idx on public.wichtel_exclusions (group_id);
create index wichtel_assignments_group_id_idx on public.wichtel_assignments (group_id);
create index wichtel_wishes_participant_id_idx on public.wichtel_wishes (participant_id);

-- ============================================================================
-- Row Level Security
-- ============================================================================
-- wichtel_groups: wie überall sonst, jede:r Nutzer:in sieht/ändert nur eigene Gruppen.
-- ============================================================================
alter table public.wichtel_groups enable row level security;

create policy "wichtel_groups_select_own" on public.wichtel_groups
  for select using (auth.uid() = user_id);
create policy "wichtel_groups_insert_own" on public.wichtel_groups
  for insert with check (auth.uid() = user_id);
create policy "wichtel_groups_update_own" on public.wichtel_groups
  for update using (auth.uid() = user_id);
create policy "wichtel_groups_delete_own" on public.wichtel_groups
  for delete using (auth.uid() = user_id);

-- ============================================================================
-- Bewusst keine RLS-Policy für authenticated auf den vier folgenden Tabellen.
-- Auch die Organisator:in greift auf diese Tabellen ausschließlich über Server
-- Actions mit dem Service-Role-Client zu (siehe
-- docs/superpowers/specs/2026-11-29-wichteln-design.md), damit die Zusage
-- "niemand sieht fremde Zuordnungen" auch bei einem Bug in der Admin-UI
-- technisch zutrifft. RLS ist aktiviert, ohne Policies gilt Default-Deny.
-- ============================================================================
alter table public.wichtel_participants enable row level security;
alter table public.wichtel_exclusions enable row level security;
alter table public.wichtel_assignments enable row level security;
alter table public.wichtel_wishes enable row level security;
