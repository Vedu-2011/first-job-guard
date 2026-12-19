import { handleRead } from "@/lib/ai/read";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Reads a schedule photo. The image is held in memory for this request only and never stored. */
export async function POST(req: Request): Promise<Response> {
  return handleRead("schedule", req);
}
