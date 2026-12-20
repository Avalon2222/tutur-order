import type { Lang, Unit } from "./types.ts";

export function rupiah(value: number): string {
  return `Rp ${Math.round(value).toLocaleString("id-ID")}`;
}

const UNIT_LABEL: Record<Lang, Record<Unit, string>> = {
  id: { kg: "kg", ons: "ons", g: "gram", ikat: "ikat", butir: "butir", buah: "buah", ekor: "ekor", papan: "papan", bungkus: "bungkus", liter: "liter", sisir: "sisir" },
  en: { kg: "kg", ons: "× 100 g", g: "g", ikat: "bunch", butir: "pcs", buah: "pcs", ekor: "whole", papan: "block", bungkus: "pack", liter: "L", sisir: "hand" },
};

export function unitLabel(unit: Unit, lang: Lang, qty = 1): string {
  const label = UNIT_LABEL[lang][unit];
  if (lang === "en" && qty > 1 && (unit === "ikat" || unit === "papan" || unit === "bungkus" || unit === "sisir")) {
    return unit === "ikat" ? "bunches" : `${label}s`;
  }
  return label;
}

const FRACTION: Record<string, string> = { "0.25": "¼", "0.5": "½", "0.75": "¾" };

/** 0.5 -> "½", 1.5 -> "1½", 2 -> "2", 0.3 -> "0,3" */
export function amount(value: number, lang: Lang = "id"): string {
  const whole = Math.floor(value + 1e-9);
  const rest = Math.round((value - whole) * 100) / 100;
  if (rest === 0) return String(whole);
  const fraction = FRACTION[String(rest)];
  if (fraction) return whole ? `${whole}${fraction}` : fraction;
  return value.toLocaleString(lang === "id" ? "id-ID" : "en-US", { maximumFractionDigits: 2 });
}

export function qtyText(qty: number, unit: Unit | null, lang: Lang): string {
  if (!unit) return amount(qty, lang);
  if (lang === "en" && unit === "ons") return `${Math.round(qty * 100)} g`;
  return `${amount(qty, lang)} ${unitLabel(unit, lang, qty)}`;
}

const DAYS: Record<Lang, string[]> = {
  id: ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"],
  en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
};
const MONTHS: Record<Lang, string[]> = {
  id: ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"],
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
};

const WIB = 7 * 3600 * 1000;

/** A date in Jakarta time, `offsetDays` from `now`: "Sen, 21 Des". */
export function wibDate(now: number, offsetDays: number, lang: Lang): string {
  const d = new Date(now + WIB + offsetDays * 86400000);
  return `${DAYS[lang][d.getUTCDay()]}, ${d.getUTCDate()} ${MONTHS[lang][d.getUTCMonth()]}`;
}

export function wibClock(now: number): string {
  const d = new Date(now + WIB);
  return `${String(d.getUTCHours()).padStart(2, "0")}.${String(d.getUTCMinutes()).padStart(2, "0")}`;
}

export function seconds(value: number): string {
  const s = Math.max(0, Math.round(value));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
