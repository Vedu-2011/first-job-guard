import { handleStory } from "@/lib/ai/story";

export const runtime = "nodejs";
export const maxDuration = 60;

/** Reads a short work story into facts + proposed rule ids. Code checks every proposal. The story is never stored. */
export async function POST(req: Request): Promise<Response> {
  return handleStory(req);
}
