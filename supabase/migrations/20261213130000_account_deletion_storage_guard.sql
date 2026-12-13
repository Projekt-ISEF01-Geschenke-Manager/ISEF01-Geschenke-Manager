-- Block fresh authenticated Storage uploads while an admin erases an account.
-- The live DB check also rejects still-valid JWTs after the account is gone.
-- Apply before deploying the admin deletion action; until then the action
-- fails closed when it cannot insert the marker.
begin;

create table public.account_deletion_pending (
  user_id uuid primary key references auth.users(id) on delete cascade
);

alter table public.account_deletion_pending enable row level security;
revoke all on table public.account_deletion_pending from public, anon, authenticated;
grant select, insert, delete on table public.account_deletion_pending to service_role;

-- Only the current caller's account is checked; no caller-supplied ID.
create function public.gift_image_upload_allowed()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from auth.users u
    where u.id = auth.uid()
      and not exists (
        select 1
        from public.account_deletion_pending d
        where d.user_id = u.id
      )
  );
$$;

revoke execute on function public.gift_image_upload_allowed() from public, anon, authenticated;
grant execute on function public.gift_image_upload_allowed() to authenticated;

alter policy "gift_images_insert_own" on storage.objects
  with check (
    bucket_id = 'gift-images'
    and auth.uid()::text = (storage.foldername(name))[1]
    and (select public.gift_image_upload_allowed())
  );

alter policy "gift_images_update_own" on storage.objects
  using (
    bucket_id = 'gift-images'
    and auth.uid()::text = (storage.foldername(name))[1]
    and (select public.gift_image_upload_allowed())
  )
  with check (
    bucket_id = 'gift-images'
    and auth.uid()::text = (storage.foldername(name))[1]
    and (select public.gift_image_upload_allowed())
  );

commit;
