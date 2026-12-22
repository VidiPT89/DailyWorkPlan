-- The people who take bookings. A business always has at least one.
create table staff (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses on delete cascade,
  name text not null,
  active boolean not null default true,
  -- When false, this person follows the opening hours of the business.
  own_hours boolean not null default false,
  created_at timestamptz not null default clock_timestamp()
);
create index on staff (business_id);
insert into staff (business_id, name) select id, name from businesses;

create table staff_hours (
  staff_id uuid not null references staff on delete cascade,
  weekday int not null check (weekday between 0 and 6),
  open_minute int not null check (open_minute between 0 and 1439),
  close_minute int not null check (close_minute between 1 and 1440),
  check (open_minute < close_minute),
  primary key (staff_id, weekday, open_minute)
);

-- Services a person does not do. New services are done by everybody until someone says otherwise.
create table staff_skips (
  staff_id uuid not null references staff on delete cascade,
  service_id uuid not null references services on delete cascade,
  primary key (staff_id, service_id)
);

-- Null means the whole business is closed.
alter table time_off add column staff_id uuid references staff on delete cascade;

alter table bookings
  add column staff_id uuid references staff on delete set null,
  -- Sent by the page, so that a repeated request never books twice.
  add column request_id uuid,
  add column hour_reminder_sent_at timestamptz;
update bookings k set staff_id = s.id from staff s where s.business_id = k.business_id;
create unique index bookings_request on bookings (business_id, request_id);
create index on bookings (staff_id);
alter table bookings drop constraint bookings_no_overlap;
alter table bookings add constraint bookings_no_overlap exclude using gist (
  staff_id with =,
  tstzrange(starts_at, ends_at) with &&
) where (status <> 'cancelled');

alter table businesses
  add column reminder_day boolean not null default true,
  add column reminder_hour boolean not null default false;

-- Private notes of the owner. The key is the email or, without one, the name and phone.
create table customer_notes (
  business_id uuid not null references businesses on delete cascade,
  customer text not null,
  note text not null,
  primary key (business_id, customer)
);

create table password_resets (
  token_hash text primary key,
  user_id uuid not null references users on delete cascade,
  expires_at timestamptz not null
);
create index on password_resets (user_id);
