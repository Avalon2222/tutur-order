import { groqKey, json } from "@/lib/http";

export const dynamic = "force-dynamic";

/** Tells the page whether AI mode is switched on. Says nothing else. */
export function GET() {
  return json(200, { ai: Boolean(groqKey()) });
}
