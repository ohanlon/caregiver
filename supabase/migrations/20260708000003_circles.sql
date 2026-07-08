-- Feature 2: Care circles, memberships, invites, and consent records.
--
-- Access model: every piece of care data belongs to a circle. Membership
-- rows carry a role (owner/editor/viewer) and RLS policies below are the
-- single source of truth for who can see or change what.

create type public.circle_role as enum ('owner', 'editor', 'viewer');

create table public.circles (
  id uuid primary key default gen_random_uuid(),
  recipient_name text not null check (length(trim(recipient_name)) > 0),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger circles_set_updated_at
  before update on public.circles
  for each row execute function public.set_updated_at();

create table public.circle_members (
  circle_id uuid not null references public.circles (id) on delete cascade,
  -- FK to profiles (1:1 with auth.users) so the API can embed display names.
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.circle_role not null default 'viewer',
  created_at timestamptz not null default now(),
  primary key (circle_id, user_id)
);

create index circle_members_user_id_idx on public.circle_members (user_id);

-- The invite id doubles as the invite-link token (random uuid, single use).
create table public.circle_invites (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid not null references public.circles (id) on delete cascade,
  role public.circle_role not null default 'viewer' check (role <> 'owner'),
  invited_by uuid references auth.users (id) on delete set null,
  invited_email text,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_by uuid references auth.users (id) on delete set null,
  accepted_at timestamptz
);

create index circle_invites_circle_id_idx on public.circle_invites (circle_id);

-- GDPR Article 9 audit trail: who consented to what, when, under which
-- policy text version. Rows survive circle deletion for evidentiary value;
-- they are erased with the user (account deletion = end of processing).
create table public.consent_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  circle_id uuid references public.circles (id) on delete set null,
  consent_type text not null,
  policy_version text not null default 'v1',
  granted_at timestamptz not null default now()
);

create index consent_records_user_id_idx on public.consent_records (user_id);

-- Helper functions (security definer so policies don't recurse into RLS).

create function public.is_circle_member(p_circle_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.circle_members
    where circle_id = p_circle_id and user_id = (select auth.uid())
  );
$$;

create function public.member_role(p_circle_id uuid)
returns public.circle_role
language sql stable security definer set search_path = ''
as $$
  select role from public.circle_members
  where circle_id = p_circle_id and user_id = (select auth.uid());
$$;

create function public.shares_circle_with(p_user_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.circle_members mine
    join public.circle_members theirs on theirs.circle_id = mine.circle_id
    where mine.user_id = (select auth.uid()) and theirs.user_id = p_user_id
  );
$$;

-- Table privileges (RLS below narrows row access). Inserts on circles,
-- circle_members, and consent_records happen only via security definer RPCs.

grant select, update, delete on public.circles to authenticated;
grant select, update, delete on public.circle_members to authenticated;
grant select, insert, delete on public.circle_invites to authenticated;
grant select on public.consent_records to authenticated;

-- RLS: circles ---------------------------------------------------------------

alter table public.circles enable row level security;

create policy "Members can view their circles"
  on public.circles for select
  using (public.is_circle_member(id));

create policy "Owners can update circles"
  on public.circles for update
  using (public.member_role(id) = 'owner');

create policy "Owners can delete circles"
  on public.circles for delete
  using (public.member_role(id) = 'owner');

-- No insert policy: circles are created via the create_circle() RPC so the
-- circle, owner membership, and consent record land atomically.

-- RLS: circle_members --------------------------------------------------------

alter table public.circle_members enable row level security;

create policy "Members can view the member list"
  on public.circle_members for select
  using (public.is_circle_member(circle_id));

-- Non-owners may leave; owners may remove others (not themselves — an owner
-- exits by deleting the circle, so a circle can never be left ownerless).
create policy "Members can leave and owners can remove others"
  on public.circle_members for delete
  using (
    (user_id = (select auth.uid()) and role <> 'owner')
    or (public.member_role(circle_id) = 'owner' and user_id <> (select auth.uid()))
  );

create policy "Owners can change other members' roles"
  on public.circle_members for update
  using (public.member_role(circle_id) = 'owner' and user_id <> (select auth.uid()))
  with check (role in ('editor', 'viewer'));

-- RLS: circle_invites --------------------------------------------------------

alter table public.circle_invites enable row level security;

create policy "Owners and editors can view invites"
  on public.circle_invites for select
  using (public.member_role(circle_id) in ('owner', 'editor'));

create policy "Owners and editors can create invites"
  on public.circle_invites for insert
  with check (
    public.member_role(circle_id) in ('owner', 'editor')
    and invited_by = (select auth.uid())
  );

create policy "Owners and editors can revoke invites"
  on public.circle_invites for delete
  using (public.member_role(circle_id) in ('owner', 'editor'));

-- Accepting an invite goes through accept_invite() below, never direct update.

-- RLS: consent_records -------------------------------------------------------

alter table public.consent_records enable row level security;

create policy "Users can view own consent records"
  on public.consent_records for select
  using (user_id = (select auth.uid()));

-- Inserted only via create_circle(); immutable afterwards.

-- Profiles: members of a shared circle can see each other's names.

create policy "Circle members can view each other's profiles"
  on public.profiles for select
  using (public.shares_circle_with(id));

-- RPCs ------------------------------------------------------------------------

-- Creates circle + owner membership + Article 9 consent record atomically.
-- The client only calls this after the user ticks the explicit consent box.
create function public.create_circle(p_recipient_name text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_circle_id uuid;
  v_user_id uuid := (select auth.uid());
begin
  if v_user_id is null then
    raise exception 'not_authenticated';
  end if;

  insert into public.circles (recipient_name, created_by)
  values (trim(p_recipient_name), v_user_id)
  returning id into v_circle_id;

  insert into public.circle_members (circle_id, user_id, role)
  values (v_circle_id, v_user_id, 'owner');

  insert into public.consent_records (user_id, circle_id, consent_type)
  values (v_user_id, v_circle_id, 'special_category_care_data');

  return v_circle_id;
end;
$$;

revoke execute on function public.create_circle(text) from public, anon;
grant execute on function public.create_circle(text) to authenticated;

-- Anyone holding an invite token may preview what it's for (needed so the
-- invite landing page works before sign-up).
create function public.get_invite(p_invite_id uuid)
returns table (recipient_name text, role public.circle_role, is_valid boolean)
language sql stable security definer set search_path = ''
as $$
  select
    c.recipient_name,
    i.role,
    (i.accepted_at is null and i.expires_at > now()) as is_valid
  from public.circle_invites i
  join public.circles c on c.id = i.circle_id
  where i.id = p_invite_id;
$$;

grant execute on function public.get_invite(uuid) to anon, authenticated;

-- Redeems an invite for the calling user. Idempotent for existing members.
create function public.accept_invite(p_invite_id uuid)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_invite public.circle_invites%rowtype;
  v_user_id uuid := (select auth.uid());
begin
  if v_user_id is null then
    raise exception 'not_authenticated';
  end if;

  select * into v_invite from public.circle_invites where id = p_invite_id;

  if v_invite.id is null then
    raise exception 'invite_not_found';
  end if;

  if exists (
    select 1 from public.circle_members
    where circle_id = v_invite.circle_id and user_id = v_user_id
  ) then
    return v_invite.circle_id; -- already a member; treat as success
  end if;

  if v_invite.accepted_at is not null then
    raise exception 'invite_already_used';
  end if;

  if v_invite.expires_at <= now() then
    raise exception 'invite_expired';
  end if;

  insert into public.circle_members (circle_id, user_id, role)
  values (v_invite.circle_id, v_user_id, v_invite.role);

  update public.circle_invites
  set accepted_by = v_user_id, accepted_at = now()
  where id = p_invite_id;

  return v_invite.circle_id;
end;
$$;

revoke execute on function public.accept_invite(uuid) from public, anon;
grant execute on function public.accept_invite(uuid) to authenticated;
