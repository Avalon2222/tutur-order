import { findProduct, products } from "../data/catalog.ts";
import { quickExtract } from "./parse.ts";
import { spreadWords } from "./words.ts";
import type { DayPart, Extraction, Flag, Mark, Payment, RawLine, Unit, Word } from "./types.ts";

/**
 * AI mode, two steps on Groq:
 * 1. Whisper turns the voice note into text with word timings.
 * 2. A language model reads the text and returns the order as strict JSON.
 * The JSON is checked here (known products and units only) and priced by the
 * shop's own code in order.ts, so the model can never invent a price.
 */

const BASE = process.env.GROQ_API_BASE || "https://api.groq.com/openai/v1";

/* ---------- 1. speech to text ---------- */

const STT_MODELS = ["whisper-large-v3-turbo", "whisper-large-v3"];

/** Spelling hints for Whisper: shop words it would otherwise mishear. */
export const VOCABULARY =
  "Pesanan ke Bu Wati, Segar Bu Wati: bawang merah, bawang putih, cabai rawit, lombok ijo, brambang, kangkung, kacang panjang, tempe, tahu putih, lele, telur, setengah kilo, seperempat, satu ons, Perumahan Griya Asri, Jalan Kaliurang, Palagan, QRIS, transfer.";

const resting = new Map<string, number>();

export type Attempt = { model: string; result: string };

function rest(model: string, response: Response) {
  const wait = Number(response.headers.get("retry-after")) || 20;
  resting.set(model, Date.now() + Math.min(90, Math.max(5, wait)) * 1000);
}

async function problemCode(response: Response): Promise<string> {
  const problem = (await response.json().catch(() => null)) as { error?: { code?: unknown; type?: unknown } } | null;
  return String(problem?.error?.code || problem?.error?.type || "").replace(/[^a-z0-9_]/gi, "").slice(0, 40);
}

export async function transcribe(key: string, audio: Blob, filename: string): Promise<{ text: string; words: Word[]; model?: string; attempts: Attempt[] }> {
  const attempts: Attempt[] = [];
  const deadline = Date.now() + 25_000;
  for (const model of STT_MODELS) {
    if ((resting.get(model) ?? 0) > Date.now()) {
      attempts.push({ model, result: "resting" });
      continue;
    }
    const remaining = deadline - Date.now();
    if (remaining < 2000) break;
    try {
      const form = new FormData();
      form.append("file", audio, filename);
      form.append("model", model);
      form.append("response_format", "verbose_json");
      form.append("timestamp_granularities[]", "word");
      form.append("timestamp_granularities[]", "segment");
      form.append("temperature", "0");
      form.append("prompt", VOCABULARY);
      const response = await fetch(`${BASE}/audio/transcriptions`, {
        method: "POST",
        headers: { Authorization: `Bearer ${key}` },
        body: form,
        signal: AbortSignal.timeout(Math.min(18_000, remaining)),
      });
      if (!response.ok) {
        const code = await problemCode(response);
        attempts.push({ model, result: `${response.status}${code ? ` ${code}` : ""}` });
        if (response.status === 429) rest(model, response);
        if (response.status === 401 || response.status === 403) break;
        continue;
      }
      const data = (await response.json()) as { text?: string; words?: { word?: string; start?: number; end?: number }[] };
      const text = cleanTranscript(data.text);
      if (!text) {
        attempts.push({ model, result: "empty" });
        continue;
      }
      const words: Word[] = (data.words || [])
        .filter((w) => typeof w.word === "string" && w.word.trim())
        .slice(0, 600)
        .map((w) => [round(w.start), round(w.end), w.word!.trim()]);
      words.forEach((word, i) => (word[2] = fixWord(word[2], words[i + 1]?.[2] ?? "")));
      attempts.push({ model, result: "ok" });
      return { text, words: words.length ? words : spreadWords(text), model, attempts };
    } catch (error) {
      attempts.push({ model, result: (error as Error).name || "error" });
    }
  }
  return { text: "", words: [], attempts };
}

function round(value: unknown): number {
  return Math.round((Number(value) || 0) * 100) / 100;
}

/** Ejaan Whisper yang sering meleset untuk nama di sekitar toko. */
const SPELLING: [RegExp, string][] = [
  [/\bPala+gan\b/gi, "Palagan"],
  [/\bBuh\b(?= Wati)/g, "Bu"],
];

export function fixSpelling(text: string): string {
  return SPELLING.reduce((out, [pattern, value]) => out.replace(pattern, value), text);
}

/** Sama seperti fixSpelling, tapi per kata (untuk transkrip karaoke). */
export function fixWord(word: string, next: string): string {
  if (/^buh$/i.test(word) && /^wati/i.test(next)) return "Bu";
  return word.replace(/\bPala+gan\b/gi, "Palagan");
}

export function cleanTranscript(text: unknown): string {
  return fixSpelling(String(text || "").replace(/\s+/g, " ").trim()).slice(0, 2000);
}


/* ---------- 2. text to order ---------- */

const UNITS: Unit[] = ["kg", "ons", "g", "ikat", "butir", "buah", "ekor", "papan", "bungkus", "liter", "sisir"];
const STATUSES = ["ok", "corrected", "cancelled", "not_in_catalog", "asked_availability", "unclear_amount", "unclear_unit"] as const;

export const orderSchema = {
  type: "object",
  additionalProperties: false,
  required: ["items", "customer_name", "address", "day", "part", "time", "before", "approx", "payment"],
  properties: {
    items: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["product_id", "heard", "qty", "unit", "note", "status", "previous_qty", "previous_unit"],
        properties: {
          product_id: { type: "string" },
          heard: { type: "string" },
          qty: { type: "number" },
          unit: { type: "string", enum: [...UNITS, ""] },
          note: { type: "string" },
          status: { type: "string", enum: [...STATUSES] },
          previous_qty: { type: "number" },
          previous_unit: { type: "string", enum: [...UNITS, ""] },
        },
      },
    },
    customer_name: { type: "string" },
    address: { type: "string" },
    day: { type: "string", enum: ["today", "tomorrow", ""] },
    part: { type: "string", enum: ["pagi", "siang", "sore", "malam", ""] },
    time: { type: "string" },
    before: { type: "boolean" },
    approx: { type: "boolean" },
    payment: { type: "string", enum: ["transfer", "cod", "qris", ""] },
  },
} as const;

function catalogBlock(): string {
  return products.map((p) => `${p.id} | ${p.name.id} / ${p.name.en} | sold per ${p.sell.map((s) => s.unit).join(" or ")} | also called: ${p.aliases.slice(0, 5).join(", ")}`).join("\n");
}

export function systemPrompt(): string {
  return `You turn a transcribed WhatsApp voice note into a grocery order for "Segar Bu Wati", a fresh-produce delivery shop in Sleman, Yogyakarta (fictional, for a demo). Customers speak casual Indonesian, Javanese, English or a mix. The transcript comes from speech recognition and may have small spelling errors.

Return JSON only. For every product the customer wants, one item:
- product_id: an id from the catalog below, or "" if the product is not in the catalog.
- heard: the exact words from the transcript that name the product (copy them, same spelling).
- qty and unit: the FINAL amount. Units: kg, ons (100 g), g, ikat (bunch), butir (egg/piece), buah (piece), ekor (whole bird), papan (tempeh block), bungkus (pack), liter, sisir (hand of bananas). "setengah"/"seprapat"/"seperempat" without a unit means 0.5/0.25 of the product's usual unit. "sekilo" = 1 kg, "se ons"/"seons" = 1 ons. Javanese numbers: siji 1, loro/rong 2, telu/telung 3, papat/patang 4, limo 5, nem 6, pitu 7, wolu 8, songo 9. If a number has no unit, set unit "" and status "unclear_unit" unless the usual unit is obvious (eggs/tofu/eggplant/papaya counted in pieces are obvious).
- status: "corrected" when the customer changed the amount mid-sentence (put the earlier amount in previous_qty/previous_unit); "cancelled" when they took it back; "not_in_catalog"; "asked_availability" when they asked if it is available ("ada nggak?") — still give the amount they want; "unclear_amount" when no amount was said or it is vague ("secukupnya"), then qty 1 in the usual unit; otherwise "ok". previous_qty 0 and previous_unit "" when not corrected.
- note: preparation or quality wishes for that item, short, in the customer's words ("dipotong 12", "yang seger", "ripe one"), else "".
Also:
- customer_name: only if the speaker says their own name ("ini Dimas", "it's Sarah"), else "". Never use the shop owner's name (Bu Wati).
- address: the delivery address if spoken, tidied up with capital letters and digits ("Perumahan Griya Asri Blok C No. 7", "Jalan Kaliurang Km 7"), else "".
- day: "tomorrow" (besok/sesuk/tomorrow), "today", or "". part: pagi/siang/sore/malam if said or implied by the time. time: 24-hour "HH.MM" if a clock time was said (sore jam papat = "16.00", jam tujuhan = "07.00" with approx true), else "". before: true for "sebelum jam 9"/"before nine".
- payment: transfer, cod (bayar di tempat, cash, tunai), qris, or "".
Never invent items, amounts, names or addresses that were not said. Greetings and small talk are not items.

CATALOG (id | name | units | aliases):
${catalogBlock()}`;
}

const CHAT_MODELS: { id: string; extra?: Record<string, unknown> }[] = [
  { id: "openai/gpt-oss-120b", extra: { reasoning_effort: "low" } },
  { id: "openai/gpt-oss-20b", extra: { reasoning_effort: "low" } },
  { id: "qwen/qwen3.8-27b", extra: { reasoning_effort: "none" } },
];

type RawItem = Partial<{ product_id: string; heard: string; qty: number; unit: string; note: string; status: string; previous_qty: number; previous_unit: string }>;
type RawOrder = Partial<{ items: RawItem[]; customer_name: string; address: string; day: string; part: string; time: string; before: boolean; approx: boolean; payment: string }>;

function str(value: unknown, max: number): string {
  return typeof value === "string" ? value.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max) : "";
}

function findSpan(text: string, heard: string, from = 0): [number, number] | undefined {
  if (!heard) return undefined;
  const at = text.toLowerCase().indexOf(heard.toLowerCase(), from);
  return at >= 0 ? [at, at + heard.length] : text.toLowerCase().indexOf(heard.toLowerCase()) >= 0 ? findSpan(text, heard, 0) : undefined;
}

/** Checks the model's JSON against the catalog and turns it into an Extraction. */
export function toExtraction(raw: RawOrder, transcript: string): Extraction {
  const lines: RawLine[] = [];
  const seen = new Set<string>();
  for (const item of (Array.isArray(raw.items) ? raw.items : []).slice(0, 30)) {
    if (!item || typeof item !== "object") continue;
    const id = str(item.product_id, 40);
    const product = id ? findProduct(id) : undefined;
    const heard = str(item.heard, 60) || (product ? product.name.id : "");
    if (!heard) continue;
    const status = STATUSES.includes(item.status as (typeof STATUSES)[number]) ? item.status : "ok";
    let qty = Number(item.qty);
    if (!Number.isFinite(qty) || qty <= 0) qty = 1;
    qty = Math.min(100, Math.round(qty * 1000) / 1000);
    const unit = UNITS.includes(item.unit as Unit) ? (item.unit as Unit) : null;
    const flags: Flag[] = [];
    if (!product) flags.push("unknown");
    if (status === "corrected") flags.push("corrected");
    if (status === "cancelled") flags.push("cancelled");
    if (status === "asked_availability") flags.push("question");
    if (status === "unclear_amount") flags.push("assumed_qty");
    if (status === "unclear_unit") flags.push("assumed_unit");
    const key = product ? product.id : heard.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const line: RawLine = { productId: product ? product.id : null, heard, qty, unit, flags };
    const note = str(item.note, 60);
    if (note) line.note = note;
    if (status === "corrected" && Number(item.previous_qty) > 0) {
      line.previous = { qty: Math.min(100, Number(item.previous_qty)), unit: UNITS.includes(item.previous_unit as Unit) ? (item.previous_unit as Unit) : null };
    }
    const span = findSpan(transcript, heard);
    if (span) line.span = span;
    lines.push(line);
  }
  const time = /^([01]?\d|2[0-3])[.:]([0-5]\d)$/.exec(str(raw.time, 8));
  const part = ["pagi", "siang", "sore", "malam"].includes(String(raw.part)) ? (raw.part as DayPart) : null;
  const payment = ["transfer", "cod", "qris"].includes(String(raw.payment)) ? (raw.payment as Payment) : null;
  const name = str(raw.customer_name, 40);
  // the rest of the highlight comes from the quick parser's view of the same text
  const quick = quickExtract(transcript);
  const marks: Mark[] = [...quick.marks.filter((m) => m.kind !== "item" && m.kind !== "name"), ...lines.filter((l) => l.span).map((l) => ({ kind: "item" as const, span: l.span! }))].sort((a, b) => a.span[0] - b.span[0]);
  return {
    lines,
    name: name && !/wati/i.test(name) ? name : null,
    address: str(raw.address, 160) || null,
    delivery: {
      day: raw.day === "today" || raw.day === "tomorrow" ? raw.day : null,
      part,
      time: time ? `${time[1]!.padStart(2, "0")}.${time[2]}` : null,
      before: raw.before === true,
      approx: raw.approx === true,
    },
    payment,
    marks,
  };
}

export async function extractOrder(key: string, transcript: string): Promise<{ extraction?: Extraction; model?: string; attempts: Attempt[] }> {
  const attempts: Attempt[] = [];
  const deadline = Date.now() + 22_000;
  const preferred = (process.env.CHAT_MODEL || "").trim();
  const models = preferred ? [CHAT_MODELS.find((m) => m.id === preferred) || { id: preferred }, ...CHAT_MODELS.filter((m) => m.id !== preferred)] : CHAT_MODELS;
  for (const model of models) {
    const remaining = deadline - Date.now();
    if (remaining < 1500) break;
    if ((resting.get(model.id) ?? 0) > Date.now()) {
      attempts.push({ model: model.id, result: "resting" });
      continue;
    }
    try {
      const response = await fetch(`${BASE}/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model: model.id,
          temperature: 0.1,
          max_completion_tokens: 1400,
          messages: [
            { role: "system", content: systemPrompt() },
            { role: "user", content: `Transcript:\n"""${transcript}"""` },
          ],
          response_format: { type: "json_schema", json_schema: { name: "order", strict: true, schema: orderSchema } },
          ...(model.extra || {}),
        }),
        signal: AbortSignal.timeout(Math.max(1000, Math.min(14_000, remaining))),
      });
      if (!response.ok) {
        const code = await problemCode(response);
        attempts.push({ model: model.id, result: `${response.status}${code ? ` ${code}` : ""}` });
        if (response.status === 429) rest(model.id, response);
        if (response.status === 401 || response.status === 403) break;
        continue;
      }
      const data = (await response.json()) as { choices?: { message?: { content?: string } }[] };
      const parsed = JSON.parse(data.choices?.[0]?.message?.content || "{}") as RawOrder;
      const extraction = toExtraction(parsed, transcript);
      attempts.push({ model: model.id, result: "ok" });
      return { extraction, model: model.id, attempts };
    } catch (error) {
      attempts.push({ model: model.id, result: (error as Error).name || "error" });
    }
  }
  return { attempts };
}
