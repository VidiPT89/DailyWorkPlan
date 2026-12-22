-- Emails wait here until the mail server accepts them, so a short failure loses nothing.
alter table emails
  add column reply_to text not null default '',
  add column attempts int not null default 0,
  add column tried_at timestamptz,
  add column retry_until timestamptz not null default now() + interval '6 hours';
create index on emails (business_id, recipient);
create index emails_waiting on emails (created_at) where not delivered;

-- Shown on the public page and used when a client answers an email.
alter table businesses add column contact_email text not null default '';

-- When the current time was chosen. A booking moved a moment ago needs no reminder right away.
alter table bookings add column scheduled_at timestamptz not null default now();
update bookings set scheduled_at = created_at;

-- "joao" finds "João".
create extension if not exists unaccent;
