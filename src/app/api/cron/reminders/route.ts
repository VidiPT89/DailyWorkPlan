import { sendDueReminders } from "@/lib/booking";
import { isAllowedWrite } from "@/lib/same-origin";

export async function GET() {
  const sent = await sendDueReminders();
  return Response.json({ sent });
}

export async function POST(request: Request) {
  if (!isAllowedWrite(request)) return Response.json({ error: "origin" }, { status: 403 });
  const sent = await sendDueReminders();
  return Response.json({ sent });
}
