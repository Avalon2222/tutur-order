export type Lang = "id" | "en";

export type Category = "bumbu" | "sayur" | "lauk" | "dapur" | "buah";

/** Units a customer can say. kg, ons and g are weights and convert into each other. */
export type Unit = "kg" | "ons" | "g" | "ikat" | "butir" | "buah" | "ekor" | "papan" | "bungkus" | "liter" | "sisir";

export type Product = {
  id: string;
  cat: Category;
  name: Record<Lang, string>;
  /** Units the shop sells this product in, default first. Price is per unit. */
  sell: { unit: Unit; price: number }[];
  aliases: string[];
};

export type Payment = "transfer" | "cod" | "qris";

/**
 * Why a line needs the admin's eye:
 * - corrected: the customer changed the amount mid-sentence (the earlier one is kept)
 * - cancelled: the customer took the item back ("nggak jadi")
 * - assumed_unit: a number without a unit, the default unit was assumed
 * - assumed_qty: no amount at all ("secukupnya"), 1 was assumed
 * - unknown: not in the price list
 * - question: the customer asked whether it is available
 */
export type Flag = "corrected" | "cancelled" | "assumed_unit" | "assumed_qty" | "unknown" | "question";

/** One item as heard, before prices. Both the quick parser and the AI produce these. */
export type RawLine = {
  productId: string | null;
  heard: string;
  qty: number;
  unit: Unit | null;
  note?: string;
  flags: Flag[];
  previous?: { qty: number; unit: Unit | null };
  /** Character range in the transcript, for highlighting. */
  span?: [number, number];
};

export type Line = RawLine & {
  /** Unit and amount the line is priced in. */
  sellUnit: Unit | null;
  sellQty: number;
  price: number;
  subtotal: number;
};

export type DayPart = "pagi" | "siang" | "sore" | "malam";

/** When the customer wants it. time is "HH.MM" (24 h) when a clock time was said. */
export type Delivery = { day: "today" | "tomorrow" | null; part: DayPart | null; time: string | null; before: boolean; approx: boolean };

/** What was understood from one voice note. */
export type Extraction = {
  lines: RawLine[];
  name: string | null;
  address: string | null;
  delivery: Delivery;
  payment: Payment | null;
  /** Highlights in the transcript besides the items. */
  marks: Mark[];
};

export type MarkKind = "item" | "qty" | "note" | "fix" | "address" | "time" | "payment" | "name";
export type Mark = { kind: MarkKind; span: [number, number] };

export type Order = {
  id: string;
  code: string;
  createdAt: number;
  customer: { name: string; phone: string; color: string; known: boolean };
  lines: Line[];
  address: string | null;
  addressFromHistory: boolean;
  delivery: Delivery;
  payment: Payment | null;
  total: number;
  itemCount: number;
  issues: number;
  transcript: string;
  durationSec: number;
  mode: "ai" | "quick";
  source: string;
  status: OrderStatus;
};

export type OrderStatus = "new" | "confirmed" | "packed" | "sent";

export type Word = [start: number, end: number, text: string];

export type Sample = {
  id: string;
  name: string;
  phone: string;
  color: string;
  initials: string;
  lang: Lang;
  /** Address the shop already has from earlier orders. */
  savedAddress?: string;
  persona: Record<Lang, string>;
  audio: string;
  duration: number;
  peaks: number[];
  /** The transcript Whisper produced for this file, word by word with timings. */
  words: Word[];
  receivedAt: string;
};

export type TranscribeReply =
  | { mode: "ai"; text: string; words: Word[]; model: string; ms: number }
  | { mode: "unavailable"; reason: string };

export type ExtractReply =
  | { mode: "ai"; extraction: Extraction; model: string; ms: number }
  | { mode: "unavailable"; reason: string };
