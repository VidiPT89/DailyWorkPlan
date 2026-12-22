-- One email after the visit, with a link to book the same again.
alter table businesses add column rebook_email boolean not null default true, alter column accent set default 'petrol';
-- The client can refuse when booking and at any time later. Bookings made before this never asked, so they stay out.
alter table bookings add column rebook_ok boolean not null default false, add column rebook_sent_at timestamptz;
create index bookings_to_rebook on bookings (ends_at) where rebook_ok and rebook_sent_at is null;
