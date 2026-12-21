import { randomUUID } from "node:crypto";
import { businesses, getBusiness, getService, type Locale } from "@/lib/catalog";
import { sql, withTransaction } from "@/lib/db";
import { buildSlots, reminderDue } from "@/lib/slots";

export type AppointmentRow = {
  id: string;
  business_id: string;
  service_id: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  starts_at: string | Date;
  ends_at: string | Date;
  locale: string;
  status: string;
  confirmation_sent_at: string | Date | null;
  reminder_sent_at: string | Date | null;
  created_at: string | Date;
};

export type EmailRow = {
  id: string;
  appointment_id: string | null;
  kind: string;
  recipient: string;
  subject: string;
  body: string;
  delivered: boolean;
  created_at: string | Date;
};

function asDate(value: string | Date): Date {
  return value instanceof Date ? value : new Date(value);
}

export function publicAppointment(row: AppointmentRow) {
  return {
    id: row.id,
    businessId: row.business_id,
    serviceId: row.service_id,
    customerName: row.customer_name,
    customerEmail: row.customer_email,
    customerPhone: row.customer_phone,
    startsAt: asDate(row.starts_at).toISOString(),
    endsAt: asDate(row.ends_at).toISOString(),
    locale: row.locale,
    status: row.status,
    reminderSent: Boolean(row.reminder_sent_at),
  };
}

export function deskAppointment(row: AppointmentRow) {
  const email = row.customer_email;
  const [user, domain] = email.split("@");
  const masked = `${user.slice(0, 1)}***@${domain ?? ""}`;
  return {
    ...publicAppointment(row),
    customerEmail: masked,
    customerPhone: row.customer_phone ? "•••" : "",
  };
}

async function busyFor(businessId: string, dayStart: Date, dayEnd: Date) {
  const rows = await sql<AppointmentRow>(
    `select * from appointments
     where business_id = $1 and status = 'confirmed'
       and starts_at < $3 and ends_at > $2`,
    [businessId, dayStart.toISOString(), dayEnd.toISOString()],
  );
  return rows.map((row) => ({ startsAt: asDate(row.starts_at), endsAt: asDate(row.ends_at) }));
}

export async function slotsFor(businessId: string, serviceId: string, dayKey: string) {
  const business = getBusiness(businessId);
  const service = getService(businessId, serviceId);
  if (!business || !service) return null;
  const dayStart = new Date(`${dayKey}T00:00:00.000Z`);
  const dayEnd = new Date(dayStart.getTime() + 36 * 60 * 60_000);
  const busy = await busyFor(businessId, new Date(dayStart.getTime() - 12 * 60 * 60_000), dayEnd);
  return buildSlots({ business, service, dayKey, busy });
}

function mailCopy(locale: Locale, kind: "confirmation" | "reminder", details: string) {
  if (locale === "en") {
    return kind === "confirmation"
      ? { subject: "Booking confirmation", body: `Your booking is confirmed.\n\n${details}` }
      : { subject: "Reminder: your booking is in one hour", body: `This is a reminder for your booking.\n\n${details}` };
  }
  return kind === "confirmation"
    ? { subject: "Confirmação da marcação", body: `A sua marcação está confirmada.\n\n${details}` }
    : { subject: "Lembrete: a sua marcação é daqui a uma hora", body: `Lembrete da sua marcação.\n\n${details}` };
}

async function writeMail(appointment: AppointmentRow, kind: "confirmation" | "reminder") {
  const locale: Locale = appointment.locale === "en" ? "en" : "pt";
  const business = getBusiness(appointment.business_id);
  const service = getService(appointment.business_id, appointment.service_id);
  const when = asDate(appointment.starts_at).toLocaleString(locale === "pt" ? "pt-PT" : "en-GB", {
    timeZone: "Europe/Lisbon",
    dateStyle: "full",
    timeStyle: "short",
  });
  const details = `${business?.name ?? ""}\n${service ? service.name[locale] : ""}\n${when}\n${appointment.customer_name}`;
  const copy = mailCopy(locale, kind, details);
  await sql(
    `insert into email_log (id, appointment_id, kind, recipient, subject, body, delivered)
     values ($1, $2, $3, $4, $5, $6, false)`,
    [randomUUID(), appointment.id, kind, appointment.customer_email, copy.subject, copy.body],
  );
}

export async function createAppointment(input: {
  businessId: string;
  serviceId: string;
  startsAt: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  locale: Locale;
}) {
  const business = getBusiness(input.businessId);
  const service = getService(input.businessId, input.serviceId);
  if (!business || !service) return { error: "unknown" as const };
  const startsAt = new Date(input.startsAt);
  if (Number.isNaN(startsAt.getTime())) return { error: "unknown" as const };
  const endsAt = new Date(startsAt.getTime() + service.durationMinutes * 60_000);
  const dayKey = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon" }).format(startsAt);
  const slots = await slotsFor(input.businessId, input.serviceId, dayKey);
  const match = slots?.find((slot) => slot.startsAt === startsAt.toISOString() && slot.available);
  if (!match) return { error: "taken" as const };

  const email = input.customerEmail.toLowerCase();
  const recentForEmail = await sql<{ count: string }>(
    `select count(*)::text as count from appointments
     where customer_email = $1 and created_at > now() - interval '1 day'`,
    [email],
  );
  const recentTotal = await sql<{ count: string }>(
    `select count(*)::text as count from appointments
     where created_at > now() - interval '1 hour'`,
  );
  if (Number(recentForEmail[0]?.count ?? 0) >= 6 || Number(recentTotal[0]?.count ?? 0) >= 40) {
    return { error: "limit" as const };
  }

  const id = randomUUID();
  const row = await withTransaction(async (query) => {
    await query(`select pg_advisory_xact_lock(hashtext($1))`, [input.businessId]);
    const inserted = await query<AppointmentRow>(
      `insert into appointments (
         id, business_id, service_id, customer_name, customer_email, customer_phone,
         starts_at, ends_at, locale, status, confirmation_sent_at
       )
       select $1, $2, $3, $4, $5, $6, $7, $8, $9, 'confirmed', now()
       where not exists (
         select 1 from appointments
         where business_id = $2 and status = 'confirmed'
           and starts_at < $8 and ends_at > $7
       )
       returning *`,
      [
        id,
        input.businessId,
        input.serviceId,
        input.customerName,
        email,
        input.customerPhone,
        startsAt.toISOString(),
        endsAt.toISOString(),
        input.locale,
      ],
    );
    return inserted[0] ?? null;
  });
  if (!row) return { error: "taken" as const };
  await writeMail(row, "confirmation");
  return { appointment: publicAppointment(row) };
}

export async function appointmentsForEmail(email: string) {
  const rows = await sql<AppointmentRow>(
    `select * from appointments where customer_email = $1 order by starts_at desc`,
    [email.toLowerCase()],
  );
  return rows.map(publicAppointment);
}

export async function cancelAppointment(id: string, email: string) {
  const rows = await sql<AppointmentRow>(
    `update appointments set status = 'cancelled'
     where id = $1 and customer_email = $2 and status = 'confirmed'
     returning *`,
    [id, email.toLowerCase()],
  );
  const row = rows[0];
  if (!row) return null;
  const locale: Locale = row.locale === "en" ? "en" : "pt";
  const business = getBusiness(row.business_id);
  const when = asDate(row.starts_at).toLocaleString(locale === "pt" ? "pt-PT" : "en-GB", {
    timeZone: "Europe/Lisbon",
    dateStyle: "full",
    timeStyle: "short",
  });
  await sql(
    `insert into email_log (id, appointment_id, kind, recipient, subject, body, delivered)
     values ($1, $2, 'cancellation', $3, $4, $5, false)`,
    [
      randomUUID(),
      row.id,
      row.customer_email,
      locale === "en" ? "Booking cancelled" : "Marcação cancelada",
      locale === "en"
        ? `Your booking was cancelled.\n\n${business?.name ?? ""}\n${when}`
        : `A sua marcação foi cancelada.\n\n${business?.name ?? ""}\n${when}`,
    ],
  );
  return publicAppointment(row);
}

export async function deskAppointments(businessId?: string) {
  const rows = businessId
    ? await sql<AppointmentRow>(
        `select * from appointments where business_id = $1 order by starts_at desc limit 80`,
        [businessId],
      )
    : await sql<AppointmentRow>(`select * from appointments order by starts_at desc limit 80`);
  return rows.map(deskAppointment);
}

export async function deskOutbox() {
  const rows = await sql<EmailRow>(`select * from email_log order by created_at desc limit 80`);
  return rows.map((row) => {
    const [user, domain] = row.recipient.split("@");
    return {
      id: row.id,
      kind: row.kind,
      recipient: `${user.slice(0, 1)}***@${domain ?? ""}`,
      subject: row.subject,
      body: row.body,
      createdAt: asDate(row.created_at).toISOString(),
    };
  });
}

export async function sendDueReminders(now = new Date()) {
  const rows = await sql<AppointmentRow>(
    `select * from appointments
     where status = 'confirmed' and reminder_sent_at is null and starts_at > $1`,
    [now.toISOString()],
  );
  let sent = 0;
  for (const row of rows) {
    if (!reminderDue(asDate(row.starts_at), now, Boolean(row.reminder_sent_at))) continue;
    await writeMail(row, "reminder");
    await sql(`update appointments set reminder_sent_at = now() where id = $1 and reminder_sent_at is null`, [row.id]);
    sent += 1;
  }
  return sent;
}

export function catalogPayload() {
  return businesses;
}
