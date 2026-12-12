-- ============================================================================
-- Geschenke-Manager: Rechte auf SECURITY-DEFINER-Funktionen einschraenken
-- ============================================================================
-- Anwenden: Supabase Dashboard -> SQL Editor -> diesen Inhalt einfuegen -> Run
-- ============================================================================

-- Postgres vergibt EXECUTE standardmaessig an PUBLIC. Dadurch konnten anon und
-- authenticated die beiden Rate-Limit-Funktionen ueber /rest/v1/rpc/... mit
-- dem oeffentlichen Schluessel aufrufen: Wer eine fremde E-Mail kennt, haette
-- deren Login-Limit verbrauchen (Aussperren) oder Reservierungen loeschen
-- koennen. Der App-Code ruft sie nur ueber den Service-Role-Client auf.
revoke execute on function public.check_and_record_rate_limit(text, text, int, int)
  from public, anon, authenticated;
grant execute on function public.check_and_record_rate_limit(text, text, int, int)
  to service_role;

revoke execute on function public.release_rate_limit_attempt(uuid)
  from public, anon, authenticated;
grant execute on function public.release_rate_limit_attempt(uuid)
  to service_role;

-- Trigger-Funktion, nie direkt aufzurufen. Das Anlegen des Triggers auf
-- auth.users prueft EXECUTE nur beim Erstellen, nicht bei jedem Feuern.
revoke execute on function public.handle_new_user()
  from public, anon, authenticated;

-- Fester search_path (Supabase-Linter function_search_path_mutable).
alter function public.set_updated_at() set search_path = public;
