create table if not exists appointments (
  id text primary key,
  business_id text not null,
  service_id text not null,
  customer_name text not null,
  customer_email text not null,
  customer_phone text not null default '',
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  locale text not null default 'pt',
  status text not null default 'confirmed',
  confirmation_sent_at timestamptz,
  reminder_sent_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists appointments_business_start_idx
  on appointments (business_id, starts_at);

create index if not exists appointments_email_idx
  on appointments (customer_email);

create table if not exists email_log (
  id text primary key,
  appointment_id text,
  kind text not null,
  recipient text not null,
  subject text not null,
  body text not null,
  delivered boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists email_log_created_idx
  on email_log (created_at desc);
