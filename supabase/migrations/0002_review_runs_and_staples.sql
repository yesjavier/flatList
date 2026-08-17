-- FlatList — forced line review, shop runs, push, staples and list decay.

-- ---------------------------------------------------------------------------
-- 1. Unmatched lines must be decided, not silently split
--
-- Defaulting an unrecognised line to an even split quietly charges people for
-- things they never asked for. Small wrong charges do not get disputed in a
-- flat — they get resented, and then the app gets abandoned. So a line nobody
-- requested arrives undecided and the trip cannot settle until someone says
-- who it belongs to.
-- ---------------------------------------------------------------------------

alter table receipt_lines
  add column needs_review boolean not null default false;

create index receipt_lines_review_idx
  on receipt_lines (trip_id) where needs_review;

-- Refuse to settle a trip with undecided lines. The UI blocks this too; this
-- is the backstop, because the ledger is the thing that must never be wrong.
create or replace function public.guard_trip_settle()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  pending_lines integer;
begin
  if new.status = 'settled' and old.status <> 'settled' then
    select count(*) into pending_lines
    from receipt_lines where trip_id = new.id and needs_review;

    if pending_lines > 0 then
      raise exception
        'This ticket still has % line(s) with nobody assigned.', pending_lines;
    end if;
  end if;
  return new;
end;
$$;

create trigger trips_guard_settle
  before update on shopping_trips
  for each row execute function public.guard_trip_settle();

-- ---------------------------------------------------------------------------
-- 2. Ticket and list stay in step, in both directions
--
-- A matched line takes its item off the list. Deleting that line, or pointing
-- it at a different request, has to put the item back — otherwise a correction
-- during review silently loses something somebody still needs. Enforced here
-- rather than in the client so it holds however the row was changed.
-- ---------------------------------------------------------------------------

create or replace function public.sync_item_status()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    if old.matched_item_id is not null then
      update items
         set status = 'pending', bought_trip_id = null
       where id = old.matched_item_id;
    end if;
    return old;
  end if;

  -- Re-pointed at something else: release whatever it used to claim.
  if tg_op = 'UPDATE'
     and old.matched_item_id is not null
     and old.matched_item_id is distinct from new.matched_item_id then
    update items
       set status = 'pending', bought_trip_id = null
     where id = old.matched_item_id;
  end if;

  if new.matched_item_id is not null then
    update items
       set status = 'bought', bought_trip_id = new.trip_id
     where id = new.matched_item_id;
  end if;

  return new;
end;
$$;

create trigger receipt_lines_sync_item
  after insert or update or delete on receipt_lines
  for each row execute function public.sync_item_status();

-- ---------------------------------------------------------------------------
-- 3. Shop runs — "I'm heading to Mercadona, last call"
-- ---------------------------------------------------------------------------

create table shopping_runs (
  id           uuid primary key default gen_random_uuid(),
  flat_id      uuid not null references flats on delete cascade,
  shopper_id   uuid not null references profiles on delete cascade,
  store        text,
  note         text,
  announced_at timestamptz not null default now(),
  -- How long flatmates have to shout. After this the run stays open but the
  -- banner stops inviting additions.
  closes_at    timestamptz not null default now() + interval '15 minutes',
  ended_at     timestamptz,
  trip_id      uuid references shopping_trips on delete set null
);

create index shopping_runs_active_idx
  on shopping_runs (flat_id, announced_at desc) where ended_at is null;

-- ---------------------------------------------------------------------------
-- 4. Push subscriptions
-- ---------------------------------------------------------------------------

create table push_subscriptions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references profiles on delete cascade,
  endpoint   text not null unique,
  p256dh     text not null,
  auth       text not null,
  user_agent text,
  created_at timestamptz not null default now()
);

create index push_subscriptions_user_idx on push_subscriptions (user_id);

-- Sending a broadcast means reading other people's subscriptions, which RLS
-- rightly forbids. This hands back only the endpoints needed for one flat, and
-- only to a member of it, so the server never needs a service-role key.
create or replace function public.flat_push_targets(f uuid)
returns table (endpoint text, p256dh text, auth text)
language sql
security definer
stable
set search_path = public
as $$
  select s.endpoint, s.p256dh, s.auth
  from push_subscriptions s
  join flat_members m on m.user_id = s.user_id
  where m.flat_id = f
    and s.user_id <> auth.uid()
    and public.is_flat_member(f);
$$;

-- A push service reports an endpoint as gone once the device is reinstalled or
-- cleared. Whoever sent the broadcast has to be able to drop it, and that is
-- almost never the endpoint's owner — so this deletes by endpoint rather than
-- by owner, still limited to people you currently share a flat with. Without
-- that clause someone who kept an endpoint string from a flat they have since
-- left could go on silencing a stranger's notifications.
create or replace function public.prune_push_endpoint(e text)
returns void
language sql
security definer
set search_path = public
as $$
  delete from push_subscriptions s
  where s.endpoint = e
    and public.shares_flat_with(s.user_id);
$$;

-- ---------------------------------------------------------------------------
-- 5. Settling up in person — Bizum needs a phone number
-- ---------------------------------------------------------------------------

alter table profiles add column phone text;

-- ---------------------------------------------------------------------------
-- 6. List decay
--
-- Items nobody buys pile up, the list turns to noise, and once it is noisy
-- the urgent flag stops meaning anything. Snoozing keeps the nudge from
-- becoming its own nag.
-- ---------------------------------------------------------------------------

alter table items add column snoozed_until timestamptz;

-- ---------------------------------------------------------------------------
-- 7. Staples — what this flat rebuys, and roughly how often
--
-- Three purchases minimum before anything counts as a habit, so a one-off
-- bottle of wine never turns into a weekly suggestion.
-- ---------------------------------------------------------------------------

create or replace function public.flat_staples(f uuid, lookback_days integer default 120)
returns table (
  normalized_name   text,
  display_name      text,
  purchases         bigint,
  avg_interval_days numeric,
  last_bought       timestamptz,
  days_since        numeric
)
language sql
stable
security definer
set search_path = public
as $$
  with events as (
    select
      l.normalized_name,
      max(l.name) as display_name,
      t.purchased_at
    from receipt_lines l
    join shopping_trips t on t.id = l.trip_id
    where t.flat_id = f
      -- SECURITY DEFINER bypasses RLS, so membership has to be asserted here
      -- or anyone could read any flat's shopping habits by guessing an id.
      and public.is_flat_member(f)
      and l.total_cents > 0
      and l.normalized_name <> ''
      and t.purchased_at > now() - make_interval(days => lookback_days)
    group by l.normalized_name, t.purchased_at
  ),
  gaps as (
    select
      normalized_name,
      display_name,
      purchased_at,
      purchased_at - lag(purchased_at)
        over (partition by normalized_name order by purchased_at) as gap
    from events
  )
  select
    normalized_name,
    max(display_name) as display_name,
    count(*)::bigint as purchases,
    round(avg(extract(epoch from gap) / 86400)::numeric, 1) as avg_interval_days,
    max(purchased_at) as last_bought,
    round(
      (extract(epoch from (now() - max(purchased_at))) / 86400)::numeric, 1
    ) as days_since
  from gaps
  group by normalized_name
  having count(*) >= 3 and avg(extract(epoch from gap) / 86400) is not null;
$$;

-- How many shops each person has actually done. Money settles itself; the
-- legwork does not, and it is what people quietly resent.
create or replace function public.flat_shop_counts(f uuid, lookback integer default 10)
returns table (user_id uuid, trips bigint)
language sql
stable
security definer
set search_path = public
as $$
  with recent as (
    select shopper_id
    from shopping_trips
    where flat_id = f
    order by purchased_at desc
    limit lookback
  )
  select m.user_id, count(r.shopper_id)::bigint as trips
  from flat_members m
  left join recent r on r.shopper_id = m.user_id
  where m.flat_id = f and public.is_flat_member(f)
  group by m.user_id;
$$;

-- ---------------------------------------------------------------------------
-- 8. Row-level security for the new tables
-- ---------------------------------------------------------------------------

alter table shopping_runs      enable row level security;
alter table push_subscriptions enable row level security;

create policy runs_read on shopping_runs for select
  using (public.is_flat_member(flat_id));
create policy runs_insert on shopping_runs for insert
  with check (public.is_flat_member(flat_id) and shopper_id = auth.uid());
-- Any member may end a run, not just whoever started it. Announcing a new run
-- closes the previous one, and if that were restricted to its owner a second
-- person setting off would leave two runs open and two banners fighting over
-- the same trip. Ending someone's run is low stakes; a wrong banner is not.
create policy runs_update on shopping_runs for update
  using (public.is_flat_member(flat_id))
  with check (public.is_flat_member(flat_id));

-- A push subscription is a device, and only its owner touches it.
create policy push_own on push_subscriptions for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

alter publication supabase_realtime add table shopping_runs;

-- ---------------------------------------------------------------------------
-- 9. Close a hole in flat_balances
--
-- It was written SECURITY DEFINER (it has to be — it reads across every
-- member's shares) but never checked that the caller belongs to the flat it
-- was handed. Row-level security does not save you here: the whole point of
-- SECURITY DEFINER is that it runs with the owner's rights, so any signed-in
-- user could pass someone else's flat id and read their finances.
--
-- Same body as 0001 with a membership assertion added.
-- ---------------------------------------------------------------------------

create or replace function public.flat_balances(f uuid)
returns table (user_id uuid, net_cents bigint)
language sql
stable
security definer
set search_path = public
as $$
  with owed_to_me as (
    select t.shopper_id as uid, sum(s.amount_cents) as cents
    from line_shares s
    join receipt_lines l on l.id = s.line_id
    join shopping_trips t on t.id = l.trip_id
    where t.flat_id = f and s.user_id <> t.shopper_id
    group by t.shopper_id
  ),
  i_owe as (
    select s.user_id as uid, sum(s.amount_cents) as cents
    from line_shares s
    join receipt_lines l on l.id = s.line_id
    join shopping_trips t on t.id = l.trip_id
    where t.flat_id = f and s.user_id <> t.shopper_id
    group by s.user_id
  ),
  paid as (
    select from_user as uid, sum(amount_cents) as cents
    from payments where flat_id = f group by from_user
  ),
  received as (
    select to_user as uid, sum(amount_cents) as cents
    from payments where flat_id = f group by to_user
  )
  select
    m.user_id,
    ( coalesce(o.cents, 0)
    - coalesce(w.cents, 0)
    + coalesce(p.cents, 0)
    - coalesce(r.cents, 0) )::bigint as net_cents
  from flat_members m
  left join owed_to_me o on o.uid = m.user_id
  left join i_owe      w on w.uid = m.user_id
  left join paid       p on p.uid = m.user_id
  left join received   r on r.uid = m.user_id
  where m.flat_id = f and public.is_flat_member(f);
$$;
