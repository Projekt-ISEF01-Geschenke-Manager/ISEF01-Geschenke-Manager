-- ============================================================================
-- occasions: wiederkehrendes Tag/Monat-Datum fuer eigene Anlaesse (#93, #199)
-- ============================================================================
-- "Weihnachten" und "Geburtstag" haben ihr Datum weiterhin nicht hier (feste
-- Logik im Code bzw. people.birthday_day/month) - die Spalten bleiben fuer
-- diese beiden Zeilen NULL. Fuer eigene Anlaesse erzwingt die App-Schicht
-- (createOccasion), dass beide Spalten gesetzt sind, sobald der Anlass ueber
-- die UI angelegt wird.
alter table public.occasions
  add column recurring_day smallint check (recurring_day between 1 and 31),
  add column recurring_month smallint check (recurring_month between 1 and 12);

alter table public.occasions
  add constraint recurring_day_month_together
  check ((recurring_day is null) = (recurring_month is null));

alter table public.occasions
  add constraint recurring_day_valid_for_month
  check (
    recurring_day is null or recurring_month is null or
    recurring_day <= case recurring_month
      when 2 then 29
      when 4 then 30 when 6 then 30 when 9 then 30 when 11 then 30
      else 31
    end
  );

comment on column public.occasions.recurring_day is
  'Tag eines wiederkehrenden Datums (1-31), z. B. fuer eigene Anlaesse wie "Muttertag". NULL bei "Weihnachten"/"Geburtstag" (eigene feste Logik) und bei Altlasten ohne Datum. Zusammen mit recurring_month Pflicht, sobald ein eigener Anlass ueber die App angelegt wird.';
comment on column public.occasions.recurring_month is
  'Monat des wiederkehrenden Datums (1-12), siehe recurring_day.';
