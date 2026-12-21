import { deskAppointments, deskOutbox } from "@/lib/booking";

export async function GET(request: Request) {
  const businessId = new URL(request.url).searchParams.get("businessId") ?? "";
  const [appointments, outbox] = await Promise.all([
    deskAppointments(businessId || undefined),
    deskOutbox(),
  ]);
  return Response.json({ appointments, outbox });
}
