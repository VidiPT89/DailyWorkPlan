import { appointmentsForEmail, createAppointment } from "@/lib/booking";
import { isAllowedWrite } from "@/lib/same-origin";
import type { Locale } from "@/lib/catalog";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function GET(request: Request) {
  const email = new URL(request.url).searchParams.get("email")?.trim() ?? "";
  if (!emailPattern.test(email)) return Response.json({ error: "email" }, { status: 400 });
  const appointments = await appointmentsForEmail(email);
  return Response.json({ appointments });
}

export async function POST(request: Request) {
  if (!isAllowedWrite(request)) return Response.json({ error: "origin" }, { status: 403 });
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return Response.json({ error: "body" }, { status: 400 });
  const customerName = String(body.customerName ?? "").trim();
  const customerEmail = String(body.customerEmail ?? "").trim();
  const customerPhone = String(body.customerPhone ?? "").trim().slice(0, 40);
  const locale: Locale = body.locale === "en" ? "en" : "pt";
  if (customerName.length < 2 || customerName.length > 80 || !emailPattern.test(customerEmail)) {
    return Response.json({ error: "fields" }, { status: 400 });
  }
  const result = await createAppointment({
    businessId: String(body.businessId ?? ""),
    serviceId: String(body.serviceId ?? ""),
    startsAt: String(body.startsAt ?? ""),
    customerName,
    customerEmail,
    customerPhone,
    locale,
  });
  if ("error" in result) {
    const status = result.error === "taken" ? 409 : result.error === "limit" ? 429 : 400;
    return Response.json({ error: result.error }, { status });
  }
  return Response.json(result);
}
