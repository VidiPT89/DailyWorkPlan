-- A booking can hold several services, done one after the other. service_name keeps them joined for reading.
alter table bookings
  add column service_ids uuid[] not null default '{}',
  add column service_names text[] not null default '{}';
update bookings set service_names = array[service_name] where service_name <> '';
update bookings set service_ids = array[service_id] where service_id is not null;
alter table bookings drop column service_id;

-- Invented businesses that show how a page looks. They never send email.
alter table businesses add column is_demo boolean not null default false;
