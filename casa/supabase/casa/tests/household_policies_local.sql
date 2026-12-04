-- Harness for the policies on household_members and household_invites (0004).
--
-- Unlike the brain_* harnesses, it runs against the real build (the database
-- schema_check.sh creates from 0001..0004), so it tests the policies as they
-- are, not a copy. Everything happens in one transaction that is rolled back.
--
--   psql -v ON_ERROR_STOP=1 -d casa_schema_check -f tests/household_policies_local.sql
--
-- Cast: the house H and its owner O; a member M of H; an outsider X with a
-- solo household HX of their own; Ic, invited to H, who accepts; Id, invited
-- to H, who declines.
\set ON_ERROR_STOP 1
begin;

-- The local stub of auth.users has no email; casa.get_auth_email() reads it.
alter table auth.users add column if not exists email text;

insert into auth.users (id, email) values
  ('11111111-0000-0000-0000-0000000000a1', 'dono@example.test'),
  ('55555555-0000-0000-0000-0000000000e1', 'membro@example.test'),
  ('22222222-0000-0000-0000-0000000000b1', 'fora@example.test'),
  ('33333333-0000-0000-0000-0000000000c1', 'aceita@example.test'),
  ('44444444-0000-0000-0000-0000000000d1', 'recusa@example.test');
insert into casa.households (id, name, owner_id) values
  ('11111111-0000-0000-0000-000000000001', 'Casa', '11111111-0000-0000-0000-0000000000a1'),
  ('22222222-0000-0000-0000-000000000001', 'Fora', '22222222-0000-0000-0000-0000000000b1');
insert into casa.household_members (household_id, user_id) values
  ('11111111-0000-0000-0000-000000000001', '11111111-0000-0000-0000-0000000000a1'),
  ('11111111-0000-0000-0000-000000000001', '55555555-0000-0000-0000-0000000000e1'),
  ('22222222-0000-0000-0000-000000000001', '22222222-0000-0000-0000-0000000000b1');
insert into casa.household_invites (id, household_id, invited_email, invited_by) values
  ('66666666-0000-0000-0000-0000000000f1', '11111111-0000-0000-0000-000000000001', 'aceita@example.test', '11111111-0000-0000-0000-0000000000a1'),
  ('66666666-0000-0000-0000-0000000000f2', '11111111-0000-0000-0000-000000000001', 'recusa@example.test', '11111111-0000-0000-0000-0000000000a1');

-- 1. An outsider cannot make themself a member of a house by inserting the row.
set local role authenticated;
select set_config('request.jwt.claim.sub', '22222222-0000-0000-0000-0000000000b1', true);
do $$ begin
  insert into casa.household_members (household_id, user_id, status)
  values ('11111111-0000-0000-0000-000000000001', '22222222-0000-0000-0000-0000000000b1', 'active');
  raise exception 'FAIL 1: an outsider inserted their own membership in another house';
exception when insufficient_privilege then null;
end $$;

-- 2. An outsider cannot point an invite at another house. The path: invite
-- themself from their own solo house (allowed: they are its member), move the
-- invite to H, then accept it.
insert into casa.household_invites (id, household_id, invited_email, invited_by) values
  ('66666666-0000-0000-0000-0000000000f3', '22222222-0000-0000-0000-000000000001', 'fora@example.test', '22222222-0000-0000-0000-0000000000b1');
do $$ begin
  update casa.household_invites set household_id = '11111111-0000-0000-0000-000000000001'
  where id = '66666666-0000-0000-0000-0000000000f3';
  if found then raise exception 'FAIL 2: the invitee moved their invite to another house'; end if;
exception when insufficient_privilege then null;
end $$;
-- Nor rename it to somebody else's address, nor mark it accepted without the
-- function that does the joining.
do $$ begin
  update casa.household_invites set invited_email = 'outra@example.test'
  where id = '66666666-0000-0000-0000-0000000000f3';
  if found then raise exception 'FAIL 2b: the invitee changed the invited address'; end if;
exception when insufficient_privilege then null;
end $$;
do $$ begin
  update casa.household_invites set status = 'accepted'
  where id = '66666666-0000-0000-0000-0000000000f3';
  if found then raise exception 'FAIL 2c: the invitee marked the invite accepted directly'; end if;
exception when insufficient_privilege then null;
end $$;
reset role;
do $$ begin
  if (select household_id from casa.household_invites where id = '66666666-0000-0000-0000-0000000000f3')
     <> '22222222-0000-0000-0000-000000000001' then
    raise exception 'FAIL 2: the invite no longer points at the outsider''s own house';
  end if;
  if exists (select 1 from casa.household_members
             where household_id = '11111111-0000-0000-0000-000000000001'
               and user_id = '22222222-0000-0000-0000-0000000000b1') then
    raise exception 'FAIL 1/2: the outsider is a member of the house';
  end if;
end $$;

-- 3. A legitimate invite is still accepted, through accept_household_invite.
set local role authenticated;
select set_config('request.jwt.claim.sub', '33333333-0000-0000-0000-0000000000c1', true);
select casa.accept_household_invite('66666666-0000-0000-0000-0000000000f1');
reset role;
do $$ begin
  if not exists (select 1 from casa.household_members
                 where household_id = '11111111-0000-0000-0000-000000000001'
                   and user_id = '33333333-0000-0000-0000-0000000000c1' and status = 'active') then
    raise exception 'FAIL 3: accepting the invite did not make the invitee a member';
  end if;
  if (select status from casa.household_invites where id = '66666666-0000-0000-0000-0000000000f1') <> 'accepted' then
    raise exception 'FAIL 3: the accepted invite is not marked accepted';
  end if;
end $$;

-- 4. A legitimate invite can still be declined by the person invited.
set local role authenticated;
select set_config('request.jwt.claim.sub', '44444444-0000-0000-0000-0000000000d1', true);
do $$ begin
  update casa.household_invites set status = 'declined'
  where id = '66666666-0000-0000-0000-0000000000f2';
  if not found then raise exception 'FAIL 4: the invitee could not decline their invite'; end if;
end $$;
reset role;
do $$ begin
  if (select status from casa.household_invites where id = '66666666-0000-0000-0000-0000000000f2') <> 'declined' then
    raise exception 'FAIL 4: the declined invite is not marked declined';
  end if;
end $$;

-- 5. The owner still invites, and still removes a member.
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-0000-0000-0000-0000000000a1', true);
insert into casa.household_invites (household_id, invited_email, invited_by) values
  ('11111111-0000-0000-0000-000000000001', 'nova@example.test', '11111111-0000-0000-0000-0000000000a1');
do $$ begin
  delete from casa.household_members
  where household_id = '11111111-0000-0000-0000-000000000001'
    and user_id = '55555555-0000-0000-0000-0000000000e1';
  if not found then raise exception 'FAIL 5: the owner could not remove a member'; end if;
end $$;
reset role;

select 'ok: household policies' as result;
rollback;
