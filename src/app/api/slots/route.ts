import { slotsFor } from "@/lib/booking";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const businessId = url.searchParams.get("businessId") ?? "";
  const serviceId = url.searchParams.get("serviceId") ?? "";
  const day = url.searchParams.get("day") ?? "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) {
    return Response.json({ error: "day" }, { status: 400 });
  }
  const slots = await slotsFor(businessId, serviceId, day);
  if (!slots) return Response.json({ error: "unknown" }, { status: 404 });
  return Response.json({ slots });
}
