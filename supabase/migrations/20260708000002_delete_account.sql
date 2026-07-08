-- GDPR right of erasure: a user can delete their own account.
-- Deleting the auth.users row cascades to profiles (and later, via fk
-- cascades/set-null rules, to circle memberships and authored content).

create function public.delete_account()
returns void
language plpgsql
security definer set search_path = ''
as $$
begin
  delete from auth.users where id = (select auth.uid());
end;
$$;

revoke execute on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;
