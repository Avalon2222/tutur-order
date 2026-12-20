import type { Unit } from "./types.ts";

/** Lowercase, no accents, no apostrophes: "Bird's" -> "birds", "Assalamu'alaikum" -> "assalamualaikum". */
export function normalize(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’`]/g, "");
}

export type Token = {
  raw: string;
  norm: string;
  start: number;
  end: number;
  /** A sentence ends after this token (. ! ?). */
  stop: boolean;
  /** A comma, semicolon or dash follows. */
  comma: boolean;
};

/** Abbreviations whose dot does not end a sentence: "No. 3", "Jl. Kaliurang". */
const ABBREVIATIONS = new Set(["no", "jl", "jln", "gg", "km", "rt", "rw", "kec", "kel", "perum", "komp", "blk", "st", "rd", "mr", "mrs", "ms", "dr"]);

const WORD = /[\p{L}\p{N}]+(?:['’][\p{L}]+)*(?:[.,][\p{N}]+)*/gu;

export function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  for (const match of text.matchAll(WORD)) {
    const start = match.index!;
    const end = start + match[0].length;
    tokens.push({ raw: match[0], norm: normalize(match[0]), start, end, stop: false, comma: false });
  }
  for (let i = 0; i < tokens.length; i++) {
    const gap = text.slice(tokens[i]!.end, i + 1 < tokens.length ? tokens[i + 1]!.start : text.length);
    const abbreviation = ABBREVIATIONS.has(tokens[i]!.norm) && /^\.\s*$/.test(gap) && i + 1 < tokens.length;
    tokens[i]!.stop = !abbreviation && (/[.!?…]/.test(gap) || /\n/.test(gap));
    tokens[i]!.comma = /[,;:–—-]/.test(gap);
  }
  return tokens;
}

/* ---------- numbers ---------- */

const ONES: Record<string, number> = {
  nol: 0, satu: 1, siji: 1, setunggal: 1, one: 1,
  dua: 2, loro: 2, rong: 2, kalih: 2, two: 2,
  tiga: 3, telu: 3, telung: 3, tigang: 3, three: 3,
  empat: 4, papat: 4, patang: 4, sekawan: 4, four: 4,
  lima: 5, limo: 5, gangsal: 5, five: 5,
  enam: 6, enem: 6, nem: 6, six: 6,
  tujuh: 7, pitu: 7, seven: 7,
  delapan: 8, wolu: 8, eight: 8,
  sembilan: 9, songo: 9, sanga: 9, nine: 9,
  sepuluh: 10, ten: 10,
  sebelas: 11, sewelas: 11, eleven: 11,
  rolas: 12, twelve: 12, lusin: 12, selusin: 12, dozen: 12,
  fifteen: 15, twenty: 20, thirty: 30,
  seratus: 100, satus: 100,
};

const FRACTIONS: Record<string, number> = {
  setengah: 0.5, stengah: 0.5, separo: 0.5, setengahe: 0.5, half: 0.5,
  seperempat: 0.25, seprapat: 0.25, saprapat: 0.25, quarter: 0.25,
};

/** Reads a single number word or digits: "7", "1,5", "tujuh", "telu". */
export function numberWord(norm: string): number | undefined {
  if (/^\d+([.,]\d+)?$/.test(norm)) return Number(norm.replace(",", "."));
  if (norm in ONES) return ONES[norm];
  if (norm in FRACTIONS) return FRACTIONS[norm];
  return undefined;
}

/** "tujuhan", "7an", "sepuluhan" -> 7 / 10 (an approximate number). */
export function approxNumber(norm: string): number | undefined {
  const match = /^(.+?)an$/.exec(norm);
  if (!match) return undefined;
  const value = numberWord(match[1]!);
  return value !== undefined && value >= 1 ? value : undefined;
}

/**
 * Reads a whole number phrase starting at token i: "dua belas", "dua puluh lima",
 * "satu setengah", "one and a half". Returns the value and how many tokens it used.
 */
export function readNumber(tokens: Token[], i: number): { value: number; len: number } | undefined {
  const first = tokens[i];
  if (!first) return undefined;
  let value = numberWord(first.norm);
  if (value === undefined) return undefined;
  let len = 1;
  const next = (k: number) => tokens[i + k]?.norm;
  const isFraction = first.norm in FRACTIONS;
  if (!isFraction && Number.isInteger(value) && value < 10 && !first.stop) {
    if (next(1) === "belas") {
      value = 10 + value;
      len = 2;
    } else if (next(1) === "puluh") {
      value = value * 10;
      len = 2;
      const unit = next(2) !== undefined ? ONES[next(2)!] : undefined;
      if (unit !== undefined && unit < 10 && !tokens[i + 1]!.stop) {
        value += unit;
        len = 3;
      }
    }
  }
  if (!isFraction && !tokens[i + len - 1]!.stop) {
    if (next(len) === "setengah" || next(len) === "stengah") {
      value += 0.5;
      len += 1;
    } else if (next(len) === "and" && next(len + 1) === "a" && next(len + 2) === "half") {
      value += 0.5;
      len += 3;
    }
  }
  return { value, len };
}

/* ---------- units ---------- */

const UNIT_WORDS: Record<string, Unit> = {
  kilo: "kg", kilos: "kg", kg: "kg", kilogram: "kg", kilograms: "kg", kiloan: "kg",
  ons: "ons", ounce: "ons", ounces: "ons", onz: "ons",
  gram: "g", grams: "g", gr: "g", g: "g",
  ikat: "ikat", iket: "ikat", ikat2: "ikat", bunch: "ikat", bunches: "ikat", bundle: "ikat", bundles: "ikat",
  butir: "butir", biji: "butir", iji: "butir", pcs: "butir", piece: "butir", pieces: "butir",
  buah: "buah", bh: "buah", glundung: "buah",
  ekor: "ekor", ekornya: "ekor", buntut: "ekor",
  papan: "papan", lonjor: "papan", block: "papan", blocks: "papan", slab: "papan",
  bungkus: "bungkus", bks: "bungkus", pack: "bungkus", packs: "bungkus", sachet: "bungkus", sachets: "bungkus", plastik: "bungkus",
  liter: "liter", litre: "liter", liters: "liter", litres: "liter", l: "liter",
  sisir: "sisir", hand: "sisir", hands: "sisir",
};

export function unitWord(norm: string): Unit | undefined {
  return UNIT_WORDS[norm];
}

/** "sekilo", "seikat", "sebungkus" -> one of that unit. */
export function fusedOne(norm: string): Unit | undefined {
  if (!norm.startsWith("se") || norm.length < 4) return undefined;
  return UNIT_WORDS[norm.slice(2)];
}

export const WEIGHT_IN_KG: Partial<Record<Unit, number>> = { kg: 1, ons: 0.1, g: 0.001 };
export const COUNT_UNITS: Unit[] = ["butir", "buah", "ekor", "papan", "sisir"];

export type Quantity = { value: number; unit: Unit | null; start: number; len: number };

/**
 * Reads an amount at token i: "setengah kilo", "5 ikat", "sekilo", "satu ons",
 * "half a kilo of", "two bunches of", "a dozen". `len` counts every token used.
 */
export function readQuantity(tokens: Token[], i: number): Quantity | undefined {
  const t = tokens[i];
  if (!t) return undefined;
  const after = (q: Quantity): Quantity => {
    // "sekilo setengah" = 1.5 kg, and a trailing "of" belongs to the amount.
    let len = q.len;
    let value = q.value;
    const last = tokens[i + len - 1]!;
    if (q.unit && !last.stop && (tokens[i + len]?.norm === "setengah" || tokens[i + len]?.norm === "stengah") && value >= 1) {
      value += 0.5;
      len += 1;
    }
    if (tokens[i + len]?.norm === "of" && !tokens[i + len - 1]!.stop) len += 1;
    return { ...q, value, len };
  };

  const fused = fusedOne(t.norm);
  if (fused) return after({ value: 1, unit: fused, start: i, len: 1 });

  // English "a kilo of", "an ounce", "a dozen", "half a kilo"
  if ((t.norm === "a" || t.norm === "an") && !t.stop) {
    const unit = unitWord(tokens[i + 1]?.norm || "");
    if (unit) return after({ value: 1, unit, start: i, len: 2 });
    if (tokens[i + 1]?.norm === "dozen") return after({ value: 12, unit: null, start: i, len: 2 });
    if (tokens[i + 1]?.norm === "half" || tokens[i + 1]?.norm === "quarter") {
      const fraction = tokens[i + 1]!.norm === "half" ? 0.5 : 0.25;
      const unit2 = unitWord(tokens[i + 2]?.norm || "");
      if (unit2) return after({ value: fraction, unit: unit2, start: i, len: 3 });
    }
    return undefined;
  }
  if ((t.norm === "half" || t.norm === "quarter") && (tokens[i + 1]?.norm === "a" || tokens[i + 1]?.norm === "an")) {
    const unit = unitWord(tokens[i + 2]?.norm || "");
    if (unit) return after({ value: t.norm === "half" ? 0.5 : 0.25, unit, start: i, len: 3 });
  }

  // "se kilo" written apart
  if ((t.norm === "se" || t.norm === "sak" || t.norm === "sa") && !t.stop) {
    const unit = unitWord(tokens[i + 1]?.norm || "");
    if (unit) return after({ value: 1, unit, start: i, len: 2 });
    return undefined;
  }

  const number = readNumber(tokens, i);
  if (!number) return undefined;
  const lastNumberToken = tokens[i + number.len - 1]!;
  let unit: Unit | null = null;
  let len = number.len;
  if (!lastNumberToken.stop) {
    const word = tokens[i + len]?.norm || "";
    const found = unitWord(word);
    if (found) {
      unit = found;
      len += 1;
    } else if (word === "dozen") {
      return after({ value: number.value * 12, unit: null, start: i, len: len + 1 });
    }
  }
  return after({ value: number.value, unit, start: i, len });
}
