create extension if not exists btree_gist;

create table users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email)),
  password_hash text not null,
  created_at timestamptz not null default now()
);

create table sessions (
  token_hash text primary key,
  user_id uuid not null references users on delete cascade,
  expires_at timestamptz not null
);
create index on sessions (user_id);

create table businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references users on delete cascade,
  name text not null,
  slug text not null unique,
  area text not null,
  timezone text not null default 'Europe/Lisbon',
  locale text not null default 'en' check (locale in ('en', 'pt')),
  phone text not null default '',
  address text not null default '',
  created_at timestamptz not null default now()
);

create table services (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses on delete cascade,
  name text not null,
  duration_minutes int not null check (duration_minutes between 5 and 720),
  price_cents int not null check (price_cents >= 0),
  active boolean not null default true,
  created_at timestamptz not null default clock_timestamp()
);
create index on services (business_id);

-- Several rows per weekday allow breaks (for example lunch). 0 = Sunday.
create table hours (
  business_id uuid not null references businesses on delete cascade,
  weekday int not null check (weekday between 0 and 6),
  open_minute int not null check (open_minute between 0 and 1439),
  close_minute int not null check (close_minute between 1 and 1440),
  check (open_minute < close_minute),
  primary key (business_id, weekday, open_minute)
);

create table bookings (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses on delete cascade,
  kind text not null default 'booking' check (kind in ('booking', 'block')),
  service_id uuid references services on delete set null,
  service_name text not null default '',
  price_cents int not null default 0,
  customer_name text not null default '',
  customer_email text not null default '',
  customer_phone text not null default '',
  note text not null default '',
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'confirmed' check (status in ('confirmed', 'done', 'no_show', 'cancelled')),
  source text not null default 'online' check (source in ('online', 'manual')),
  locale text not null default 'en',
  cancel_token text not null unique,
  reminder_sent_at timestamptz,
  created_at timestamptz not null default now(),
  check (starts_at < ends_at),
  -- The database itself refuses two live bookings at the same time.
  constraint bookings_no_overlap exclude using gist (
    business_id with =,
    tstzrange(starts_at, ends_at) with &&
  ) where (status <> 'cancelled')
);
create index on bookings (business_id, starts_at);

create table emails (
  id uuid primary key default gen_random_uuid(),
  business_id uuid references businesses on delete cascade,
  recipient text not null,
  subject text not null,
  body text not null,
  delivered boolean not null default false,
  created_at timestamptz not null default now()
);

create table rate_limits (
  key text primary key,
  window_start timestamptz not null,
  count int not null
);
