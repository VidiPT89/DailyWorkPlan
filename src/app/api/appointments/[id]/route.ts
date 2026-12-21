import { cancelAppointment } from "@/lib/booking";
import { isAllowedWrite } from "@/lib/same-origin";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!isAllowedWrite(request)) return Response.json({ error: "origin" }, { status: 403 });
  const { id } = await context.params;
  const body = (await request.json().catch(() => null)) as { email?: string } | null;
  const email = body?.email?.trim() ?? "";
  if (!email) return Response.json({ error: "email" }, { status: 400 });
  const appointment = await cancelAppointment(id, email);
  if (!appointment) return Response.json({ error: "missing" }, { status: 404 });
  return Response.json({ appointment });
}
