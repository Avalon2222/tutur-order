import { cleanTranscript, extractOrder } from "@/lib/ai";
import { gate, groqKey, json } from "@/lib/http";
import type { ExtractReply } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 30;

/**
 * Transcript in, order out. The model only names products, amounts and details;
 * prices and totals are calculated in the browser from the shop's price list.
 */
export async function POST(request: Request) {
  const { stop, headers } = gate(request);
  if (stop) return stop;
  let text = "";
  try {
    const raw = await request.text();
    if (raw.length > 8000) throw new Error("too large");
    const body = JSON.parse(raw || "{}") as { text?: unknown };
    text = cleanTranscript(body.text);
  } catch {
    return json(400, { error: "bad_request" }, headers);
  }
  if (text.length < 3) return json(400, { error: "bad_request" }, headers);
  const key = groqKey();
  if (!key) return json(200, { mode: "unavailable", reason: "no_key" } satisfies ExtractReply, headers);

  const started = Date.now();
  const result = await extractOrder(key, text);
  console.info("[extract]", JSON.stringify({ ok: Boolean(result.extraction), model: result.model || null, attempts: result.attempts, items: result.extraction?.lines.length ?? 0, ms: Date.now() - started }));
  if (!result.extraction) return json(200, { mode: "unavailable", reason: "busy" } satisfies ExtractReply, headers);
  return json(200, { mode: "ai", extraction: result.extraction, model: result.model!, ms: Date.now() - started } satisfies ExtractReply, headers);
}
