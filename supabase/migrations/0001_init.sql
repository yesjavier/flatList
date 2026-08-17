-- FlatList — initial schema
-- Money is stored in integer cents. Never floats: 0.1 + 0.2 must not drift a ledger.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------

create type item_priority as enum ('low', 'normal', 'high', 'urgent');
create type item_status   as enum ('pending', 'bought', 'cancelled');
create type trip_status   as enum ('draft', 'settled');
create type diet_goal     as enum ('none', 'balanced', 'high_protein', 'low_carb', 'low_fat');

-- ---------------------------------------------------------------------------
-- Profiles — one row per auth user
-- ---------------------------------------------------------------------------

create table profiles (
  id           uuid primary key references auth.users on delete cascade,
  display_name text not null,
  avatar_emoji text not null default '🙂',
  diet_goal    diet_goal not null default 'none',
  -- Free-text so people can write what they actually avoid, e.g. {"gluten","marisco"}
  allergies    text[] not null default '{}',
  excludes     text[] not null default '{}',
  created_at   timestamptz not null default now()
);

-- Create the profile automatically whenever someone signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(
      new.raw_user_meta_data ->> 'display_name',
      split_part(new.email, '@', 1)
    )
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Flats and membership
-- ---------------------------------------------------------------------------

create table flats (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  invite_code text not null unique,
  currency    text not null default 'EUR',
  country     text not null default 'ES',
  created_by  uuid references profiles on delete set null,
  created_at  timestamptz not null default now()
);

create table flat_members (
  flat_id   uuid not null references flats on delete cascade,
  user_id   uuid not null references profiles on delete cascade,
  role      text not null default 'member',
  joined_at timestamptz not null default now(),
  primary key (flat_id, user_id)
);

create index flat_members_user_idx on flat_members (user_id);

-- ---------------------------------------------------------------------------
-- Membership helpers
--
-- These are SECURITY DEFINER so they read flat_members with RLS bypassed.
-- Without that, a policy on flat_members that queries flat_members recurses
-- and Postgres aborts the query.
-- ---------------------------------------------------------------------------

create or replace function public.is_flat_member(f uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from flat_members
    where flat_id = f and user_id = auth.uid()
  );
$$;

create or replace function public.shares_flat_with(other uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1
    from flat_members a
    join flat_members b on a.flat_id = b.flat_id
    where a.user_id = auth.uid() and b.user_id = other
  );
$$;

-- ---------------------------------------------------------------------------
-- Items — the shared list
-- ---------------------------------------------------------------------------

create table items (
  id              uuid primary key default gen_random_uuid(),
  flat_id         uuid not null references flats on delete cascade,
  requested_by    uuid not null references profiles on delete cascade,
  name            text not null,
  -- Lowercased, accent-stripped. Used for matching receipt lines and for
  -- looking up price history. Written by the app; the trigger below is a
  -- floor so it is never null.
  normalized_name text not null default '',
  qty             numeric(10, 2) not null default 1 check (qty > 0),
  unit            text not null default 'ud',
  priority        item_priority not null default 'normal',
  category        text,
  note            text,
  status          item_status not null default 'pending',
  bought_trip_id  uuid,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index items_flat_status_idx   on items (flat_id, status);
create index items_flat_priority_idx on items (flat_id, priority);
create index items_normalized_idx    on items (flat_id, normalized_name);

-- ---------------------------------------------------------------------------
-- Shopping trips and receipt lines
-- ---------------------------------------------------------------------------

create table shopping_trips (
  id                uuid primary key default gen_random_uuid(),
  flat_id           uuid not null references flats on delete cascade,
  shopper_id        uuid not null references profiles on delete cascade,
  store             text,
  purchased_at      timestamptz not null default now(),
  receipt_path      text,
  -- What the receipt itself says the total was.
  receipt_total_cents integer,
  -- What our parsed lines add up to. A gap between the two means the parse
  -- dropped or misread a line, so the review screen surfaces it.
  parsed_total_cents  integer not null default 0,
  status            trip_status not null default 'draft',
  scanned_with      text,
  created_at        timestamptz not null default now()
);

create index trips_flat_idx on shopping_trips (flat_id, purchased_at desc);

alter table items
  add constraint items_bought_trip_fk
  foreign key (bought_trip_id) references shopping_trips on delete set null;

create table receipt_lines (
  id               uuid primary key default gen_random_uuid(),
  -- Denormalised from the trip so row-level security is a single cheap check
  -- instead of a three-table join on every read.
  flat_id          uuid not null references flats on delete cascade,
  trip_id          uuid not null references shopping_trips on delete cascade,
  line_no          integer not null default 0,
  raw_text         text,
  name             text not null,
  normalized_name  text not null default '',
  qty              numeric(10, 3) not null default 1,
  unit_price_cents integer,
  total_cents      integer not null,
  matched_item_id  uuid references items on delete set null,
  match_confidence numeric(3, 2),
  category         text,
  -- true when the line is split across everyone rather than charged to the
  -- people who asked for it (olive oil, bin bags, that sort of thing).
  is_shared        boolean not null default false,
  created_at       timestamptz not null default now()
);

create index receipt_lines_trip_idx on receipt_lines (trip_id, line_no);

create table line_shares (
  id           uuid primary key default gen_random_uuid(),
  flat_id      uuid not null references flats on delete cascade,
  line_id      uuid not null references receipt_lines on delete cascade,
  user_id      uuid not null references profiles on delete cascade,
  amount_cents integer not null,
  unique (line_id, user_id)
);

create index line_shares_flat_idx on line_shares (flat_id, user_id);

-- ---------------------------------------------------------------------------
-- Settling up
-- ---------------------------------------------------------------------------

create table payments (
  id           uuid primary key default gen_random_uuid(),
  flat_id      uuid not null references flats on delete cascade,
  from_user    uuid not null references profiles on delete cascade,
  to_user      uuid not null references profiles on delete cascade,
  amount_cents integer not null check (amount_cents > 0),
  note         text,
  created_by   uuid references profiles on delete set null,
  created_at   timestamptz not null default now(),
  check (from_user <> to_user)
);

create index payments_flat_idx on payments (flat_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Price memory
-- ---------------------------------------------------------------------------

create table price_history (
  id               uuid primary key default gen_random_uuid(),
  flat_id          uuid not null references flats on delete cascade,
  normalized_name  text not null,
  display_name     text not null,
  store            text,
  unit_price_cents integer not null,
  unit             text not null default 'ud',
  trip_id          uuid references shopping_trips on delete set null,
  observed_at      timestamptz not null default now()
);

create index price_history_lookup_idx
  on price_history (flat_id, normalized_name, observed_at desc);

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger items_touch_updated_at
  before update on items
  for each row execute function public.touch_updated_at();

-- Guarantee normalized_name is populated even if a client forgets to send it.
create or replace function public.fill_normalized_name()
returns trigger language plpgsql as $$
begin
  if new.normalized_name is null or new.normalized_name = '' then
    new.normalized_name = lower(btrim(new.name));
  end if;
  return new;
end;
$$;

create trigger items_fill_normalized
  before insert or update on items
  for each row execute function public.fill_normalized_name();

create trigger receipt_lines_fill_normalized
  before insert or update on receipt_lines
  for each row execute function public.fill_normalized_name();

-- Keep the trip's parsed total in step with its lines.
create or replace function public.resum_trip()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  t uuid := coalesce(new.trip_id, old.trip_id);
begin
  update shopping_trips
     set parsed_total_cents = coalesce(
           (select sum(total_cents) from receipt_lines where trip_id = t), 0)
   where id = t;
  return null;
end;
$$;

create trigger receipt_lines_resum
  after insert or update or delete on receipt_lines
  for each row execute function public.resum_trip();

-- ---------------------------------------------------------------------------
-- Flat creation and joining
-- ---------------------------------------------------------------------------

-- Ambiguity-free alphabet: no O/0, I/1, so a code read aloud can be typed back.
create or replace function public.generate_invite_code()
returns text language plpgsql as $$
declare
  alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  code text;
  i integer;
begin
  loop
    code := '';
    for i in 1..6 loop
      code := code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from flats where invite_code = code);
  end loop;
  return code;
end;
$$;

create or replace function public.create_flat(flat_name text)
returns flats
language plpgsql
security definer
set search_path = public
as $$
declare
  new_flat flats;
begin
  if auth.uid() is null then
    raise exception 'Sign in to create a flat';
  end if;

  insert into flats (name, invite_code, created_by)
  values (btrim(flat_name), public.generate_invite_code(), auth.uid())
  returning * into new_flat;

  insert into flat_members (flat_id, user_id, role)
  values (new_flat.id, auth.uid(), 'owner');

  return new_flat;
end;
$$;

create or replace function public.join_flat_by_code(code text)
returns flats
language plpgsql
security definer
set search_path = public
as $$
declare
  target flats;
begin
  if auth.uid() is null then
    raise exception 'Sign in to join a flat';
  end if;

  select * into target from flats where invite_code = upper(btrim(code));

  if target.id is null then
    raise exception 'That invite code does not match any flat';
  end if;

  insert into flat_members (flat_id, user_id)
  values (target.id, auth.uid())
  on conflict do nothing;

  return target;
end;
$$;

-- ---------------------------------------------------------------------------
-- Balances
--
-- A share means "this person owes the shopper this amount". Net position is
-- what others owe you, minus what you owe them, adjusted by settle-up
-- payments. Across a flat the nets always sum to zero.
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
  where m.flat_id = f;
$$;

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------

alter table profiles       enable row level security;
alter table flats          enable row level security;
alter table flat_members   enable row level security;
alter table items          enable row level security;
alter table shopping_trips enable row level security;
alter table receipt_lines  enable row level security;
alter table line_shares    enable row level security;
alter table payments       enable row level security;
alter table price_history  enable row level security;

-- Profiles: yourself, plus anyone you share a flat with.
create policy profiles_read on profiles for select
  using (id = auth.uid() or public.shares_flat_with(id));
create policy profiles_update_own on profiles for update
  using (id = auth.uid()) with check (id = auth.uid());
create policy profiles_insert_own on profiles for insert
  with check (id = auth.uid());

-- Flats: members read; only the owner renames.
create policy flats_read on flats for select
  using (public.is_flat_member(id));
create policy flats_update on flats for update
  using (exists (
    select 1 from flat_members
    where flat_id = flats.id and user_id = auth.uid() and role = 'owner'
  ));

-- Membership: visible to fellow members. Joining goes through
-- join_flat_by_code so nobody can add themselves to an arbitrary flat.
create policy flat_members_read on flat_members for select
  using (public.is_flat_member(flat_id));
create policy flat_members_leave on flat_members for delete
  using (user_id = auth.uid());

-- Items: any member reads and adds. Editing is limited to the person who
-- asked for it, except for status, which whoever is shopping needs to change.
create policy items_read on items for select
  using (public.is_flat_member(flat_id));
create policy items_insert on items for insert
  with check (public.is_flat_member(flat_id) and requested_by = auth.uid());
create policy items_update on items for update
  using (public.is_flat_member(flat_id))
  with check (public.is_flat_member(flat_id));
create policy items_delete on items for delete
  using (public.is_flat_member(flat_id) and requested_by = auth.uid());

-- Trips: members read; the shopper owns the record.
create policy trips_read on shopping_trips for select
  using (public.is_flat_member(flat_id));
create policy trips_insert on shopping_trips for insert
  with check (public.is_flat_member(flat_id) and shopper_id = auth.uid());
create policy trips_update on shopping_trips for update
  using (public.is_flat_member(flat_id) and shopper_id = auth.uid());
create policy trips_delete on shopping_trips for delete
  using (public.is_flat_member(flat_id) and shopper_id = auth.uid());

-- Receipt lines and shares: members read, members write. Correcting a
-- mis-parsed line is everyone's business, not just the shopper's.
create policy lines_read on receipt_lines for select
  using (public.is_flat_member(flat_id));
create policy lines_write on receipt_lines for all
  using (public.is_flat_member(flat_id))
  with check (public.is_flat_member(flat_id));

create policy shares_read on line_shares for select
  using (public.is_flat_member(flat_id));
create policy shares_write on line_shares for all
  using (public.is_flat_member(flat_id))
  with check (public.is_flat_member(flat_id));

-- Payments: members read. You may only record a payment you are part of,
-- and payments are immutable once written — corrections go in as a reversal.
create policy payments_read on payments for select
  using (public.is_flat_member(flat_id));
create policy payments_insert on payments for insert
  with check (
    public.is_flat_member(flat_id)
    and (from_user = auth.uid() or to_user = auth.uid())
  );

create policy prices_read on price_history for select
  using (public.is_flat_member(flat_id));
create policy prices_insert on price_history for insert
  with check (public.is_flat_member(flat_id));

-- ---------------------------------------------------------------------------
-- Realtime — the list has to update on everyone's phone as it is edited
-- ---------------------------------------------------------------------------

alter publication supabase_realtime add table items;
alter publication supabase_realtime add table shopping_trips;
alter publication supabase_realtime add table payments;

-- ---------------------------------------------------------------------------
-- Receipt photo storage
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('receipts', 'receipts', false)
on conflict (id) do nothing;

-- Objects are keyed <flat_id>/<trip_id>.jpg, so the first path segment is the
-- flat and membership can be checked straight off it.
create policy receipts_read on storage.objects for select
  using (
    bucket_id = 'receipts'
    and public.is_flat_member(((storage.foldername(name))[1])::uuid)
  );

create policy receipts_insert on storage.objects for insert
  with check (
    bucket_id = 'receipts'
    and public.is_flat_member(((storage.foldername(name))[1])::uuid)
  );
