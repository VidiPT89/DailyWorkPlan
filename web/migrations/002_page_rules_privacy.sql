alter table businesses
  add column about text not null default '',
  add column accent text not null default 'green',
  -- Rules for online bookings. The owner can always book by hand.
  add column min_notice int not null default 0 check (min_notice >= 0),
  add column cancel_notice int not null default 0 check (cancel_notice >= 0),
  add column buffer int not null default 0 check (buffer between 0 and 240),
  add column max_days int not null default 90 check (max_days between 1 and 366),
  add column close_holidays boolean not null default false;

create table time_off (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses on delete cascade,
  starts_on date not null,
  ends_on date not null,
  note text not null default '',
  check (starts_on <= ends_on)
);
create index on time_off (business_id, ends_on);

create table images (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses on delete cascade,
  kind text not null check (kind in ('cover', 'logo', 'gallery')),
  position int not null default 0,
  width int not null,
  height int not null,
  data bytea not null,
  created_at timestamptz not null default clock_timestamp()
);
create index on images (business_id);
create unique index images_single on images (business_id, kind) where kind <> 'gallery';

alter table bookings
  add column consent_at timestamptz,
  add column consent_version text;
alter table bookings rename column cancel_token to manage_token;

-- Lets a client's emails be exported and deleted together with their bookings.
alter table emails add column booking_id uuid references bookings on delete cascade;
create index on emails (booking_id);
