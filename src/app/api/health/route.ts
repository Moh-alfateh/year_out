import { getService } from "@/server/runtime";

export const dynamic = "force-dynamic";

export async function GET() {
  let healthy = false;
  try {
    healthy = await getService().health();
  } catch {
    healthy = false;
  }
  return Response.json(
    { status: healthy ? "ok" : "degraded" },
    { status: healthy ? 200 : 503, headers: { "Cache-Control": "no-store" } }
  );
}