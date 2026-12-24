-- Phase 26: a record may say when what it is about expires (a document, an insurance, a warranty),
-- how many days ahead to say so, and which purchase it is of. Its files are the record's own.

alter table public.entries
  add column expires_on date,
  add column warn_days integer not null default 30 check (warn_days between 0 and 365),
  add column transaction_id uuid references public.transactions (id) on delete set null;

create index entries_expires_idx on public.entries (expires_on) where expires_on is not null;
create index entries_transaction_idx on public.entries (transaction_id) where transaction_id is not null;

-- The records that expire, the first to expire first, as the member who asks may read them.
-- days_left: from today to the day it expires (negative once it has). state: 'expired'; 'soon', inside its days
-- of warning; 'later'. files: how many it has. purchase, purchased_on: the description and the day of the
-- transaction it is of, when it has one. p_all false: only what has expired or is inside its warning.
create function public.expiries(p_all boolean default true)
returns table (
  entry_id uuid, title text, expires_on date, warn_days integer, days_left integer, state text, files integer,
  visibility text, owner_id uuid, transaction_id uuid, purchase text, purchased_on date
)
language sql stable security invoker set search_path = ''
as $$
  select e.id, coalesce(nullif(btrim(e.summary), ''), left(e.raw_text, 120)), e.expires_on, e.warn_days,
         (e.expires_on - d.today)::integer,
         case when e.expires_on < d.today then 'expired'
              when e.expires_on - d.today <= e.warn_days then 'soon'
              else 'later' end,
         (select count(*) from public.attachments a where a.entry_id = e.id)::integer,
         e.visibility, e.owner_id, e.transaction_id, t.description, t.occurred_on
  from public.entries e
  cross join (select public.finance_today() as today) d
  left join public.transactions t on t.id = e.transaction_id
  where e.expires_on is not null
    and (coalesce(p_all, true) or e.expires_on - d.today <= e.warn_days)
  order by e.expires_on, e.created_at, e.id
$$;

revoke all on function public.expiries(boolean) from public, anon;
grant execute on function public.expiries(boolean) to authenticated;
