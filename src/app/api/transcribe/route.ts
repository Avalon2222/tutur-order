import { transcribe } from "@/lib/ai";
import { gate, groqKey, json } from "@/lib/http";
import type { TranscribeReply } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 30;

const MAX_BYTES = 4 * 1024 * 1024;
const TYPES = /^audio\/(webm|ogg|mpeg|mp3|mp4|m4a|x-m4a|aac|wav|x-wav|wave|flac)/;

/**
 * Voice note in, text out (Groq Whisper). The audio is passed straight to Groq and
 * never stored. Without GROQ_API_KEY the page uses the browser's own speech
 * recognition or the saved transcript instead.
 */
export async function POST(request: Request) {
  const { stop, headers } = gate(request);
  if (stop) return stop;
  const key = groqKey();
  if (!key) return json(200, { mode: "unavailable", reason: "no_key" } satisfies TranscribeReply, headers);

  let file: File | null = null;
  try {
    const length = Number(request.headers.get("content-length") || 0);
    if (length > MAX_BYTES + 64_000) return json(413, { error: "too_large" }, headers);
    const form = await request.formData();
    const value = form.get("audio");
    file = value instanceof File ? value : null;
  } catch {
    return json(400, { error: "bad_request" }, headers);
  }
  if (!file || file.size === 0) return json(400, { error: "no_audio" }, headers);
  if (file.size > MAX_BYTES) return json(413, { error: "too_large" }, headers);
  const type = (file.type || "").split(";")[0]!.toLowerCase();
  if (type && !TYPES.test(type)) return json(415, { error: "unsupported" }, headers);

  const extension = type.includes("webm") ? "webm" : type.includes("ogg") ? "ogg" : type.includes("mp4") || type.includes("m4a") || type.includes("aac") ? "m4a" : type.includes("wav") ? "wav" : "mp3";
  const started = Date.now();
  const result = await transcribe(key, file, `voice-note.${extension}`);
  console.info("[transcribe]", JSON.stringify({ ok: Boolean(result.text), model: result.model || null, attempts: result.attempts, bytes: file.size, ms: Date.now() - started }));
  if (!result.text) return json(200, { mode: "unavailable", reason: "busy" } satisfies TranscribeReply, headers);
  return json(200, { mode: "ai", text: result.text, words: result.words, model: result.model!, ms: Date.now() - started } satisfies TranscribeReply, headers);
}
