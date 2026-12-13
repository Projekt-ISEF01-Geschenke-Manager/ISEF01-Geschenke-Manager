-- ============================================================================
-- Geschenke-Manager: gifts-RLS prueft Besitz von person_id und occasion_id
-- ============================================================================
-- Anwenden: Supabase Dashboard -> SQL Editor -> diesen Inhalt einfuegen -> Run
-- ============================================================================

-- person_id/occasion_id sind nur Fremdschluessel: ohne diese Pruefung konnte
-- eine angemeldete Person Ideen an die person_id oder occasion_id eines
-- ANDEREN Kontos haengen (insert oder update). Solche Zeilen tauchen dort auf,
-- wo serverseitig ohne user_id-Filter gelesen wird (geteilte Ansicht,
-- Erinnerungs-Mails). Gleiches Muster wie bei gift_tasks.
drop policy "gifts_insert_own" on public.gifts;
drop policy "gifts_update_own" on public.gifts;

create policy "gifts_insert_own" on public.gifts
  for insert with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.people p
      where p.id = person_id and p.user_id = auth.uid()
    )
    and (
      occasion_id is null
      or exists (
        select 1 from public.occasions o
        where o.id = occasion_id and o.user_id = auth.uid()
      )
    )
  );

create policy "gifts_update_own" on public.gifts
  for update using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.people p
      where p.id = person_id and p.user_id = auth.uid()
    )
    and (
      occasion_id is null
      or exists (
        select 1 from public.occasions o
        where o.id = occasion_id and o.user_id = auth.uid()
      )
    )
  );
