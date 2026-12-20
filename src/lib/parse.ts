import { products } from "../data/catalog.ts";
import { approxNumber, numberWord, readNumber, readQuantity, tokenize, unitWord } from "./text.ts";
import type { Quantity, Token } from "./text.ts";
import type { DayPart, Delivery, Extraction, Flag, Mark, MarkKind, Payment, RawLine, Unit } from "./types.ts";

/**
 * Quick mode: reads a transcript with rules, no AI. It understands Indonesian,
 * casual Javanese and English order talk: amounts in words or digits ("setengah
 * kilo", "rong iket", "half a kilo of"), corrections ("seperempat… eh, satu ons
 * aja"), cancellations, notes ("dipotong 12", "yang seger"), the address, the
 * delivery time and the payment method. Everything it finds keeps its position
 * in the text so the transcript can be highlighted.
 */

/* ---------- product aliases ---------- */

type Alias = { productId: string; words: string[] };

const ALIASES: Alias[] = products
  .flatMap((product) => product.aliases.map((alias) => ({ productId: product.id, words: tokenize(alias).map((t) => t.norm) })))
  .sort((a, b) => b.words.length - a.words.length);

const SINGLE_WORD_ALIASES = new Map<string, string>();
for (const alias of ALIASES) if (alias.words.length === 1) SINGLE_WORD_ALIASES.set(alias.words[0]!, alias.productId);

/** Words that look like product names but are not (fuzzy matching must skip them). */
const NOT_PRODUCTS = new Set(["bayar", "bayarnya", "kirim", "kirimkan", "transfer", "makasih", "terimakasih", "tempat", "sebelum", "dipotong", "potong", "minta", "tolong", "kebanyakan", "secukupnya", "alamat", "alamatnya", "perumahan", "kilometer", "delivery", "tomorrow", "please", "thanks"]);

function stem(norm: string): string {
  if (norm.length > 5 && norm.endsWith("nya")) return norm.slice(0, -3);
  if (norm.length > 5 && (norm.endsWith("ne") || norm.endsWith("e")) && SINGLE_WORD_ALIASES.has(norm.slice(0, -1))) return norm.slice(0, -1);
  return norm;
}

function editDistanceAtMostOne(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (++edits > 1) return false;
    if (a.length > b.length) i++;
    else if (b.length > a.length) j++;
    else {
      i++;
      j++;
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

function wordMatches(token: Token, word: string, last: boolean): boolean {
  if (token.norm === word) return true;
  if (last && stem(token.norm) === word) return true;
  return false;
}

type Mention = { productId: string; a: number; b: number };

function findMentions(tokens: Token[], blocked: boolean[]): Mention[] {
  const mentions: Mention[] = [];
  for (let i = 0; i < tokens.length; i++) {
    if (blocked[i]) continue;
    let found: Mention | undefined;
    for (const alias of ALIASES) {
      const n = alias.words.length;
      if (i + n > tokens.length) continue;
      let ok = true;
      for (let k = 0; k < n; k++) {
        if (blocked[i + k] || !wordMatches(tokens[i + k]!, alias.words[k]!, k === n - 1) || (k < n - 1 && tokens[i + k]!.stop)) {
          ok = false;
          break;
        }
      }
      if (ok) {
        found = { productId: alias.productId, a: i, b: i + n };
        break;
      }
    }
    if (!found) {
      // one typo in a long word: "kangkong", "wortol", "lengkuwas"
      const norm = stem(tokens[i]!.norm);
      if (norm.length >= 6 && !NOT_PRODUCTS.has(norm)) {
        for (const [word, productId] of SINGLE_WORD_ALIASES) {
          if (word.length >= 6 && editDistanceAtMostOne(norm, word)) {
            found = { productId, a: i, b: i + 1 };
            break;
          }
        }
      }
    }
    if (found) {
      mentions.push(found);
      i = found.b - 1;
    }
  }
  return mentions;
}

/* ---------- word lists ---------- */

const EN_HINTS = new Set(["the", "and", "of", "please", "could", "would", "get", "some", "want", "need", "thanks", "with", "for", "my", "is", "its", "to", "can", "you", "have", "i", "ill", "hi", "hello", "also"]);
const ID_HINTS = new Set(["mau", "pesen", "pesan", "ya", "sama", "terus", "aja", "yang", "buat", "bu", "nggak", "gak", "kulo", "nggih", "karo", "wae", "minta", "tolong", "dong", "deh", "kak", "mbak", "pak", "mas", "ini"]);

const FIX_MARKERS = new Set(["eh", "ehh", "eeh", "ralat", "maksudnya", "maksudku", "salah", "ganti", "diganti", "gantinya", "jadinya", "kebanyakan", "kesitiken", "kakehan", "actually", "sorry", "instead", "wait", "mean", "scratch"]);
const CANCEL_PAIRS: [string, string][] = [["nggak", "jadi"], ["gak", "jadi"], ["ga", "jadi"], ["enggak", "jadi"], ["ndak", "jadi"], ["tidak", "jadi"], ["ora", "sido"], ["gak", "sido"], ["ga", "usah"], ["nggak", "usah"], ["never", "mind"], ["no", "need"]];
const CANCEL_SINGLE = new Set(["batal", "batalin", "cancel", "skip"]);
const QUESTION_NEG = new Set(["nggak", "gak", "ga", "enggak", "tidak", "ndak", "ora", "gk", "ngga"]);
const NOTE_ADJ = new Set(["seger", "segar", "fresh", "besar", "gede", "gedhe", "kecil", "cilik", "mateng", "matang", "ripe", "muda", "tua", "bagus", "merah", "ijo", "hijau", "kupas", "utuh", "bersih", "manis", "mengkal", "sedang", "big", "small", "large", "medium", "good", "nice", "lean", "skinless", "boneless", "organic"]);
const VAGUE = new Set(["secukupnya", "sedikit", "dikit", "sithik", "setitik", "some", "few", "little"]);

const ADDRESS_STARTERS = new Set(["perumahan", "perum", "jalan", "jl", "jln", "gang", "gg", "komplek", "kompleks", "griya", "kos", "kost", "asrama", "dusun", "dukuh", "desa", "blok", "villa", "residence", "apartemen", "apartment", "wisma", "pondok"]);
const ADDRESS_CONTINUE = new Set(["blok", "nomor", "nomer", "no", "number", "rt", "rw", "gang", "gg", "km", "kilometer", "lantai", "kamar", "dekat", "deket", "sebelah", "depan", "belakang", "samping", "pagar", "pager", "unit"]);
const ADDRESS_TRIGGERS = new Set(["ke", "to", "from", "di", "at", "alamat", "alamatnya", "alamate", "address", "rumah", "rumahku", "omah"]);
const ADDRESS_STOP = new Set(["jam", "pukul", "aja", "ya", "yah", "yo", "bu", "pak", "mbak", "mas", "kak", "makasih", "terima", "matur", "thanks", "thank", "could", "can", "please", "sama", "terus", "trus", "besok", "nanti", "kirim", "dikirim", "antar", "diantar", "anter", "bayar", "bayarnya", "delivery", "i", "ill", "its", "it", "and", "oh", "eh", "nggih", "suwun", "ok", "oke", "sore", "pagi", "siang", "malam", "tomorrow", "today", "around"]);

const PART_WORDS: Record<string, DayPart> = { pagi: "pagi", esuk: "pagi", morning: "pagi", siang: "siang", awan: "siang", noon: "siang", lunchtime: "siang", sore: "sore", afternoon: "sore", malam: "malam", bengi: "malam", evening: "malam", night: "malam" };
const DAY_WORDS: Record<string, "today" | "tomorrow"> = { besok: "tomorrow", besuk: "tomorrow", sesuk: "tomorrow", tomorrow: "tomorrow", today: "today", saiki: "today", sekarang: "today", nanti: "today" };
const CLOCK_LEAD = new Set(["jam", "pukul", "pkl"]);
const CLOCK_LEAD_EN = new Set(["at", "around", "by", "about", "before"]);
const BEFORE_WORDS = new Set(["sebelum", "before", "by", "maksimal", "maks", "paling"]);
const APPROX_WORDS = new Set(["sekitar", "sekitaran", "kira", "around", "about", "ish", "kurang", "lebih"]);
const NAME_LEAD = new Set(["ini", "saya", "aku", "kulo", "its", "im", "dari"]);
const HONORIFICS = new Set(["bu", "ibu", "pak", "bapak", "mbak", "mas", "kak", "mbok", "bude", "pakde", "budhe", "cik", "koh", "mrs", "mr", "ms"]);
const NOT_NAMES = new Set(["mau", "pesen", "pesan", "order", "buat", "minta", "lagi", "juga", "yang", "dari", "bu", "pak", "mbak", "mas", "the", "a", "here", "going", "just", "wati", "kulo", "aku", "saya", "ya", "mbok", "sudah", "udah", "warung"]);

/* ---------- helpers ---------- */

function looksEnglish(tokens: Token[]): boolean {
  let en = 0;
  let id = 0;
  for (const t of tokens) {
    if (EN_HINTS.has(t.norm)) en++;
    if (ID_HINTS.has(t.norm)) id++;
  }
  return en >= 3 && en > id * 1.5;
}

function title(word: string): string {
  if (/^\d/.test(word) || word.length <= 1) return word.toUpperCase();
  if (word === word.toUpperCase() && word.length <= 4) return word;
  return word[0]!.toUpperCase() + word.slice(1);
}

/** Rewrites a spoken address: "jalan kaliurang kilometer tujuh" -> "Jalan Kaliurang Km 7". */
export function formatAddress(tokens: Token[]): string {
  const out: string[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i]!;
    const next = tokens[i + 1];
    const num = next ? readNumber(tokens, i + 1) : undefined;
    if ((t.norm === "nomor" || t.norm === "nomer" || t.norm === "no" || t.norm === "number") && num) {
      out.push(`No. ${num.value}`);
      i += num.len;
      continue;
    }
    if ((t.norm === "kilometer" || t.norm === "km") && num) {
      out.push(`Km ${num.value}`);
      i += num.len;
      continue;
    }
    if ((t.norm === "rt" || t.norm === "rw") && num) {
      out.push(`${t.norm.toUpperCase()} ${String(num.value).padStart(2, "0")}`);
      i += num.len;
      continue;
    }
    const value = numberWord(t.norm);
    if (value !== undefined && Number.isInteger(value) && out.length > 0) {
      out.push(String(value));
      continue;
    }
    if (t.norm === "jl" || t.norm === "jln") out.push("Jl.");
    else if (t.norm === "gg") out.push("Gg.");
    else out.push(title(t.raw.replace(/[.,]+$/, "")));
  }
  return out.join(" ").replace(/\s+/g, " ").trim();
}

function fmtHour(hour: number, minute = 0): string {
  return `${String(hour).padStart(2, "0")}.${String(minute).padStart(2, "0")}`;
}

/* ---------- the parser ---------- */

export function quickExtract(text: string): Extraction {
  const tokens = tokenize(text);
  const used: boolean[] = tokens.map(() => false);
  const marks: Mark[] = [];
  const en = looksEnglish(tokens);
  const range = (a: number, b: number): [number, number] => [tokens[a]!.start, tokens[b - 1]!.end];
  const mark = (a: number, b: number, kind: MarkKind) => {
    if (b > a) marks.push({ kind, span: range(a, b) });
  };
  const reserve = (a: number, b: number, kind: MarkKind) => {
    for (let k = a; k < b; k++) used[k] = true;
    mark(a, b, kind);
  };
  const free = (i: number) => i >= 0 && i < tokens.length && !used[i];

  /* payment */
  let payment: Payment | null = null;
  for (let i = 0; i < tokens.length && !payment; i++) {
    const n = tokens[i]!.norm;
    let found: Payment | null = null;
    let len = 1;
    if (n === "transfer" || n === "tf" || n === "trf" || n === "transferan" || n === "transfernya") found = "transfer";
    else if (n === "qris" || n === "kris" || n === "qr") found = "qris";
    else if (n === "cod" || n === "tunai" || n === "cash") found = "cod";
    else if ((n === "bayar" || n === "bayarnya" || n === "bayare") && (tokens[i + 1]?.norm === "di" || tokens[i + 1]?.norm === "ning") && (tokens[i + 2]?.norm === "tempat" || tokens[i + 2]?.norm === "rumah" || tokens[i + 2]?.norm === "lokasi")) {
      found = "cod";
      len = 3;
    } else if ((n === "bayar" || n === "bayarnya") && tokens[i + 1]?.norm === "ditempat") {
      found = "cod";
      len = 2;
    } else if (n === "pay" && (tokens[i + 1]?.norm === "on" || tokens[i + 1]?.norm === "at") && (tokens[i + 2]?.norm === "delivery" || tokens[i + 2]?.norm === "arrival")) {
      found = "cod";
      len = 3;
    }
    if (!found) continue;
    payment = found;
    let a = i;
    if (len === 1) {
      const lead = new Set(["bayar", "bayarnya", "bayare", "pay", "by", "via", "pakai", "pake", "lewat", "ill", "i", "with", "paying"]);
      while (a > 0 && a > i - 3 && lead.has(tokens[a - 1]!.norm) && !tokens[a - 1]!.stop) a--;
    }
    reserve(a, i + len, "payment");
  }

  /* delivery day, part of the day, clock time */
  const delivery: Delivery = { day: null, part: null, time: null, before: false, approx: false };
  let hour: number | null = null;
  let minute = 0;
  let pm = false;
  for (let i = 0; i < tokens.length; i++) {
    if (!free(i)) continue;
    const n = tokens[i]!.norm;
    if (n === "hari" && tokens[i + 1]?.norm === "ini") {
      delivery.day ??= "today";
      reserve(i, i + 2, "time");
      i++;
      continue;
    }
    if (DAY_WORDS[n] && n !== "nanti") {
      delivery.day ??= DAY_WORDS[n]!;
      reserve(i, i + 1, "time");
      continue;
    }
    if (PART_WORDS[n] && !(n === "pagi" && tokens[i - 1]?.norm === "selamat")) {
      delivery.part ??= PART_WORDS[n]!;
      reserve(i, i + 1, "time");
      continue;
    }
    const lead = CLOCK_LEAD.has(n) || (CLOCK_LEAD_EN.has(n) && (en || ["am", "pm", "oclock"].includes(tokens[i + 2]?.norm || "")));
    if (!lead || hour !== null) continue;
    let j = i + 1;
    let half = false;
    if (tokens[j]?.norm === "setengah") {
      half = true;
      j++;
    }
    const t = tokens[j];
    if (!t) continue;
    let value = numberWord(t.norm);
    let approx = false;
    if (value === undefined) {
      value = approxNumber(t.norm);
      approx = value !== undefined;
    }
    if (value === undefined || value < 1 || value > 24 || !Number.isInteger(value)) continue;
    if (!CLOCK_LEAD.has(n) && unitWord(tokens[j + 1]?.norm || "")) continue;
    hour = half ? value - 1 : value;
    minute = half ? 30 : 0;
    let end = j + 1;
    const after = tokens[end]?.norm;
    if (after && /^\d{2}$/.test(after) && !tokens[j]!.stop) {
      minute = Math.min(59, Number(after));
      end++;
    } else if (after === "pm" || after === "am" || after === "oclock") {
      pm = after === "pm";
      end++;
    } else if (after === "an" || after === "ish") {
      approx = true;
      end++;
    }
    let a = i;
    if (a > 0 && BEFORE_WORDS.has(tokens[a - 1]!.norm) && free(a - 1)) {
      delivery.before = true;
      a--;
    } else if (n === "before" || n === "by") delivery.before = true;
    if (a > 0 && APPROX_WORDS.has(tokens[a - 1]!.norm) && free(a - 1)) {
      approx = true;
      a--;
    } else if (n === "around" || n === "about") approx = true;
    delivery.approx = approx;
    reserve(a, end, "time");
    i = end - 1;
  }
  if (hour !== null) {
    if (pm && hour < 12) hour += 12;
    else if ((delivery.part === "sore" || delivery.part === "malam") && hour < 12) hour += 12;
    else if (delivery.part === "siang" && hour <= 5) hour += 12;
    delivery.time = fmtHour(hour, minute);
    if (!delivery.part) delivery.part = hour < 10 ? "pagi" : hour < 14 ? "siang" : hour < 18 ? "sore" : "malam";
  }

  /* cutting instructions: "minta dipotong dua belas", "cut into 8" */
  const cutNotes: { at: number; note: string }[] = [];
  for (let i = 0; i < tokens.length; i++) {
    if (!free(i)) continue;
    const n = tokens[i]!.norm;
    if (n !== "potong" && n !== "dipotong" && n !== "dipotongin" && n !== "cut" && n !== "dipotongi") continue;
    let j = i + 1;
    if (["jadi", "into", "in", "dadi"].includes(tokens[j]?.norm || "")) j++;
    const num = readNumber(tokens, j);
    if (!num) continue;
    let a = i;
    if (a > 0 && ["minta", "tolong", "please", "dan", "terus"].includes(tokens[a - 1]!.norm) && free(a - 1)) a--;
    cutNotes.push({ at: i, note: en ? `cut into ${num.value}` : `dipotong ${num.value}` });
    reserve(a, j + num.len, "note");
    i = j + num.len - 1;
  }

  /* products (found before the address so the address stops at an item) */
  let mentions = findMentions(tokens, used);
  const mentionStart = new Set(mentions.map((m) => m.a));

  /* address */
  let address: string | null = null;
  for (let i = 0; i < tokens.length && !address; i++) {
    if (!free(i)) continue;
    const n = tokens[i]!.norm;
    let start = -1;
    if (ADDRESS_STARTERS.has(n) && i > 0 && ADDRESS_TRIGGERS.has(tokens[i - 1]!.norm)) start = i;
    else if ((n === "alamat" || n === "alamatnya" || n === "alamate" || n === "address") && !tokens[i]!.stop) {
      start = i + 1;
      while (start < tokens.length && ["is", "di", "ke", "saya", "ku", "aku", "kulo", "my"].includes(tokens[start]!.norm)) start++;
    } else if ((n === "kirim" || n === "dikirim" || n === "antar" || n === "diantar" || n === "anter" || n === "deliver") && (tokens[i + 1]?.norm === "ke" || tokens[i + 1]?.norm === "to") && /^\p{Lu}/u.test(tokens[i + 2]?.raw || "")) {
      start = i + 2;
    }
    if (start < 0 || start >= tokens.length || !free(start)) continue;
    let end = start;
    while (end < tokens.length && end - start < 14 && free(end) && !(end > start && mentionStart.has(end)) && !ADDRESS_STOP.has(tokens[end]!.norm)) {
      const t = tokens[end]!;
      end++;
      if (t.stop && !ADDRESS_CONTINUE.has(tokens[end]?.norm || "")) break;
    }
    if (end - start < 2 && !ADDRESS_STARTERS.has(n)) continue;
    if (end === start) continue;
    address = formatAddress(tokens.slice(start, end));
    let a = start;
    if (a > 0 && ADDRESS_TRIGGERS.has(tokens[a - 1]!.norm) && free(a - 1)) a--;
    if (a > 0 && ["kirim", "dikirim", "antar", "diantar", "anter", "deliver"].includes(tokens[a - 1]!.norm) && free(a - 1)) a--;
    reserve(a, end, "address");
  }
  mentions = mentions.filter((m) => !used[m.a]);

  /* the customer's name: "ini Dimas", "it's Sarah" */
  let name: string | null = null;
  for (let i = 0; i < tokens.length - 1 && !name; i++) {
    const n = tokens[i]!.norm;
    const lead = NAME_LEAD.has(n) && !(n === "dari" && !en) ? 1 : n === "this" && tokens[i + 1]?.norm === "is" ? 2 : 0;
    if (!lead || tokens[i]!.stop) continue;
    let j = i + lead;
    const parts: string[] = [];
    if (HONORIFICS.has(tokens[j]?.norm || "") && /^\p{Lu}/u.test(tokens[j + 1]?.raw || "")) {
      parts.push(title(tokens[j]!.raw));
      j++;
    }
    const word = tokens[j];
    if (!word || !free(j) || !/^\p{Lu}\p{Ll}+$/u.test(word.raw) || NOT_NAMES.has(word.norm) || SINGLE_WORD_ALIASES.has(word.norm)) continue;
    parts.push(word.raw);
    name = parts.join(" ");
    reserve(i + lead, j + 1, "name");
  }

  /* amounts that are not part of anything above */
  const inMention = new Set<number>();
  for (const m of mentions) for (let k = m.a; k < m.b; k++) inMention.add(k);
  const qtys: Quantity[] = [];
  for (let i = 0; i < tokens.length; i++) {
    if (!free(i) || inMention.has(i)) continue;
    const q = readQuantity(tokens, i);
    if (!q) continue;
    let ok = true;
    for (let k = i; k < i + q.len; k++) if (!free(k) || inMention.has(k)) ok = false;
    if (!ok || q.value <= 0 || q.value > 100) continue;
    qtys.push(q);
    i += q.len - 1;
  }
  const claimed = new Set<Quantity>();
  const qEnd = (q: Quantity) => q.start + q.len;
  /** A unit said before the number: "santan bungkus dua". */
  const unitBefore = (q: Quantity, from: number): Unit | null => {
    if (q.unit) return q.unit;
    const prev = tokens[q.start - 1];
    if (q.start - 1 >= from && prev && !prev.stop) return unitWord(prev.norm) ?? null;
    return null;
  };

  /* the items */
  const lines: RawLine[] = [];
  const byProduct = new Map<string, RawLine>();
  const hasMarker = (a: number, b: number, set: Set<string>) => {
    for (let k = a; k < b; k++) if (set.has(tokens[k]!.norm) && free(k)) return k;
    return -1;
  };
  const findCancel = (a: number, b: number) => {
    for (let k = a; k < b; k++) {
      if (!free(k)) continue;
      if (CANCEL_SINGLE.has(tokens[k]!.norm)) return [k, k + 1] as const;
      for (const [x, y] of CANCEL_PAIRS) if (tokens[k]!.norm === x && tokens[k + 1]?.norm === y) return [k, k + 2] as const;
    }
    return undefined;
  };

  mentions.forEach((m, index) => {
    const prevEnd = index > 0 ? mentions[index - 1]!.b : 0;
    const nextStart = index + 1 < mentions.length ? mentions[index + 1]!.a : tokens.length;
    const flags: Flag[] = [];

    const preCandidate = qtys.find((q) => {
      if (claimed.has(q) || q.start < prevEnd) return false;
      const end = qEnd(q);
      if (tokens[end - 1]!.stop) return false;
      if (end === m.a) return true;
      return end === m.a - 1 && ["of", "yang", "fresh", "some"].includes(tokens[m.a - 1]!.norm) && free(m.a - 1);
    });
    const postCandidates = qtys.filter((q) => !claimed.has(q) && q.start >= m.b && q.start < nextStart);
    let post: Quantity | undefined = postCandidates[0];
    // "sekilo telur, dua ikat bayam": the amount right before the next item belongs to it.
    const postIsNextPre = post && index + 1 < mentions.length && qEnd(post) === nextStart && (tokens[post.start - 1]?.comma || tokens[post.start - 1]?.stop);
    if (postIsNextPre) post = undefined;

    // An amount right before the item that no earlier item took is this item's
    // ("dua ikat bayam", "one kilo of chicken"); otherwise the first one after it.
    const chosen: Quantity | undefined = preCandidate ?? post;

    let qty = 0;
    let unit: Unit | null = null;
    let previous: RawLine["previous"];
    if (chosen) {
      claimed.add(chosen);
      qty = chosen.value;
      unit = unitBefore(chosen, m.b);
      mark(chosen.start, qEnd(chosen), "qty");

      // a correction later in the same stretch: "seperempat… eh, satu ons aja"
      const searchFrom = Math.max(qEnd(chosen), m.b);
      const marker = hasMarker(searchFrom, nextStart, FIX_MARKERS);
      if (marker >= 0) {
        const second = qtys.find((q) => !claimed.has(q) && q.start > marker && q.start < nextStart && !(qEnd(q) === nextStart && index + 1 < mentions.length && (tokens[q.start - 1]?.comma || tokens[q.start - 1]?.stop)));
        if (second) {
          claimed.add(second);
          previous = { qty, unit };
          qty = second.value;
          unit = unitBefore(second, m.b) ?? unit;
          flags.push("corrected");
          marks.pop();
          mark(chosen.start, qEnd(chosen), "fix");
          mark(marker, marker + 1, "fix");
          mark(second.start, qEnd(second), "qty");
        }
      }
    }

    // notes in the stretch after the item
    const notes: string[] = [];
    for (const cut of cutNotes) {
      const owner = mentions.filter((x) => x.a < cut.at).pop();
      if (owner === m) notes.push(cut.note);
    }
    for (let k = m.b; k < nextStart; k++) {
      if (!free(k)) continue;
      const n = tokens[k]!.norm;
      if ((n === "yang" || n === "sing" || n === "seng") && NOTE_ADJ.has(tokens[k + 1]?.norm || "") && free(k + 1)) {
        let end = k + 2;
        if (NOTE_ADJ.has(tokens[end]?.norm || "") && free(end) && !tokens[end - 1]!.stop) end++;
        notes.push(tokens.slice(k, end).map((t) => t.raw.replace(/[.,]+$/, "").toLowerCase()).join(" "));
        reserve(k, end, "note");
        k = end - 1;
      } else if (en && NOTE_ADJ.has(n) && (tokens[k + 1]?.norm === "one" || tokens[k + 1]?.norm === "ones")) {
        notes.push(`${n} ${tokens[k + 1]!.norm}`);
        const a = tokens[k - 1]?.norm === "a" && free(k - 1) ? k - 1 : k;
        reserve(a, k + 2, "note");
        k++;
      } else if (VAGUE.has(n)) {
        notes.push(tokens[k]!.raw.toLowerCase().replace(/[.,]+$/, ""));
        reserve(k, k + 1, "note");
      }
    }

    // "daun salam ada nggak?", "do you have bay leaves"
    for (let k = m.b; k < Math.min(nextStart, m.b + 4); k++) {
      if (tokens[k]!.norm === "ada" && (QUESTION_NEG.has(tokens[k + 1]?.norm || "") || tokens[k]!.stop) && free(k)) {
        flags.push("question");
        const end = QUESTION_NEG.has(tokens[k + 1]?.norm || "") ? k + 2 : k + 1;
        reserve(k, end, "note");
        break;
      }
    }
    if (m.a >= 2 && tokens[m.a - 2]!.norm === "you" && tokens[m.a - 1]!.norm === "have") flags.push("question");
    if (m.a >= 3 && tokens[m.a - 3]!.norm === "you" && tokens[m.a - 2]!.norm === "have" && tokens[m.a - 1]!.norm === "any") flags.push("question");

    // "telurnya nggak jadi", "nggak jadi telurnya"
    const cancelAfter = findCancel(m.b, Math.min(nextStart, m.b + 5));
    const cancelBefore = findCancel(Math.max(prevEnd, m.a - 3), m.a);
    const cancel = cancelAfter ?? cancelBefore;
    if (cancel) mark(cancel[0], cancel[1], "fix");

    mark(m.a, m.b, "item");
    const heard = text.slice(tokens[m.a]!.start, tokens[m.b - 1]!.end);
    const existing = byProduct.get(m.productId);
    if (existing) {
      if (cancel) existing.flags = [...new Set<Flag>([...existing.flags, "cancelled"])];
      else if (chosen) {
        existing.previous = { qty: existing.qty, unit: existing.unit };
        existing.qty = qty;
        existing.unit = unit;
        existing.flags = [...new Set<Flag>([...existing.flags.filter((f) => f !== "assumed_qty"), "corrected"])];
      }
      if (notes.length) existing.note = [existing.note, ...notes].filter(Boolean).join(", ");
      return;
    }
    if (cancel) flags.push("cancelled");
    if (!chosen) {
      qty = 1;
      flags.push("assumed_qty");
    }
    const line: RawLine = { productId: m.productId, heard, qty, unit, flags: [...new Set(flags)], span: range(m.a, m.b) };
    if (notes.length) line.note = notes.join(", ");
    if (previous) line.previous = previous;
    byProduct.set(m.productId, line);
    lines.push(line);
  });

  /* amounts left over with an unknown word next to them: "dua bungkus kerupuk" */
  const FILLER = new Set(["sama", "terus", "trus", "karo", "and", "also", "dan", "juga", "oh", "iya", "ya", "bu", "mau", "minta", "pesen", "pesan", "aja", "deh", "dong", "lagi", "the", "of", "some", "kalau", "kalo", "ada", "yang", "buat", "untuk", "for", "please"]);
  for (const q of qtys) {
    if (claimed.has(q) || !q.unit) continue;
    const words: number[] = [];
    for (let k = qEnd(q); k < tokens.length && words.length < 2; k++) {
      if (!free(k) || inMention.has(k) || FILLER.has(tokens[k]!.norm) || numberWord(tokens[k]!.norm) !== undefined || unitWord(tokens[k]!.norm)) break;
      words.push(k);
      if (tokens[k]!.stop || tokens[k]!.comma) break;
    }
    if (!words.length) continue;
    const a = words[0]!;
    const b = words[words.length - 1]! + 1;
    claimed.add(q);
    mark(q.start, qEnd(q), "qty");
    mark(a, b, "item");
    lines.push({ productId: null, heard: text.slice(tokens[a]!.start, tokens[b - 1]!.end).replace(/[.,]+$/, ""), qty: q.value, unit: q.unit, flags: ["unknown"], span: range(a, b) });
  }

  marks.sort((x, y) => x.span[0] - y.span[0]);
  return { lines, name, address, delivery, payment, marks };
}
