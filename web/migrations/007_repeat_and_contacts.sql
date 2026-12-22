-- Bookings that repeat share a series, so that the ones still to come can be cancelled together.
alter table bookings add column series_id uuid;
create index on bookings (series_id) where series_id is not null;

-- Clients the business already had. The key is the same as in customer_notes.
create table contacts (
  business_id uuid not null references businesses on delete cascade,
  customer text not null,
  name text not null,
  email text not null default '',
  phone text not null default '',
  created_at timestamptz not null default now(),
  primary key (business_id, customer)
);
