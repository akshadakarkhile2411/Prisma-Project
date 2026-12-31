import { apiSuccess } from "@/lib/api/response";

export async function GET() {
  return apiSuccess({
    service: "returndesk",
    status: "ok",
    timestamp: new Date().toISOString(),
  });
}
