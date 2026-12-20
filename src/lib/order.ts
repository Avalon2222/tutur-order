import { findProduct } from "../data/catalog.ts";
import { deliveryFee, shop } from "../data/shop.ts";
import { amount, qtyText, rupiah, wibDate } from "./format.ts";
import { COUNT_UNITS, WEIGHT_IN_KG } from "./text.ts";
import type { Delivery, Extraction, Flag, Lang, Line, Order, Payment, RawLine, Unit } from "./types.ts";

/**
 * Turns what was heard into a priced order. The quick parser and the AI both end
 * here, so prices, unit conversion and the checks are always the shop's own.
 */

const NEEDS_CHECK: Flag[] = ["assumed_unit", "assumed_qty", "unknown", "question"];

export function priceLine(raw: RawLine): Line {
  const product = raw.productId ? findProduct(raw.productId) : undefined;
  const flags = new Set<Flag>(raw.flags);
  if (!product) {
    flags.add("unknown");
    return { ...raw, productId: null, flags: [...flags], sellUnit: raw.unit, sellQty: raw.qty, price: 0, subtotal: 0 };
  }
  const sells = product.sell;
  const pick = (unit: Unit) => sells.find((s) => s.unit === unit);
  const weightSell = sells.find((s) => WEIGHT_IN_KG[s.unit] !== undefined);
  const countSell = sells.find((s) => COUNT_UNITS.includes(s.unit));
  let sell = sells[0]!;
  let sellQty = raw.qty;
  let unit = raw.unit;

  if (!unit) {
    const whole = Number.isInteger(raw.qty);
    if (countSell && whole) sell = countSell;
    else if (weightSell) sell = weightSell;
    if (WEIGHT_IN_KG[sell.unit] !== undefined && whole && !flags.has("assumed_qty")) flags.add("assumed_unit");
    unit = sell.unit;
    sellQty = raw.qty;
  } else if (WEIGHT_IN_KG[unit] !== undefined) {
    if (weightSell) {
      sell = weightSell;
      sellQty = (raw.qty * WEIGHT_IN_KG[unit]!) / WEIGHT_IN_KG[weightSell.unit]!;
    } else flags.add("assumed_unit");
  } else if (COUNT_UNITS.includes(unit)) {
    if (countSell) {
      sell = countSell;
      unit = countSell.unit;
    } else flags.add("assumed_unit");
  } else if (pick(unit)) sell = pick(unit)!;
  else flags.add("assumed_unit");

  if (flags.has("assumed_unit") && unit && !pick(unit) && WEIGHT_IN_KG[unit] === undefined) unit = sell.unit;
  sellQty = Math.round(sellQty * 1000) / 1000;
  const previous = raw.previous ? { qty: raw.previous.qty, unit: raw.previous.unit ?? (WEIGHT_IN_KG[sell.unit] !== undefined ? "kg" : sell.unit) } : undefined;
  const cancelled = flags.has("cancelled");
  const subtotal = cancelled ? 0 : Math.round((sellQty * sell.price) / 100) * 100;
  return { ...raw, ...(previous ? { previous } : {}), unit, flags: [...flags], sellUnit: sell.unit, sellQty, price: sell.price, subtotal };
}

export function lineIssues(line: Line): Flag[] {
  if (line.flags.includes("cancelled")) return [];
  return line.flags.filter((flag) => NEEDS_CHECK.includes(flag));
}

export type Customer = { name: string; phone: string; color: string; known: boolean; savedAddress?: string };

export function buildOrder(input: {
  extraction: Extraction;
  customer: Customer;
  transcript: string;
  durationSec: number;
  mode: "ai" | "quick";
  source: string;
  now: number;
  seq: number;
}): Order {
  const { extraction, customer } = input;
  const lines = extraction.lines.map(priceLine);
  const live = lines.filter((line) => !line.flags.includes("cancelled"));
  const subtotal = live.reduce((sum, line) => sum + line.subtotal, 0);
  const fee = deliveryFee(subtotal);
  const address = extraction.address || customer.savedAddress || null;
  const issues = live.reduce((sum, line) => sum + lineIssues(line).length, 0) + (address ? 0 : 1) + (extraction.payment ? 0 : 1);
  const delivery: Delivery = { ...extraction.delivery, day: extraction.delivery.day ?? "tomorrow" };
  return {
    id: `${input.source}-${input.now.toString(36)}`,
    code: `SW-${String(input.seq).padStart(3, "0")}`,
    createdAt: input.now,
    customer: { name: customer.name, phone: customer.phone, color: customer.color, known: customer.known },
    lines,
    address,
    addressFromHistory: !extraction.address && Boolean(customer.savedAddress),
    delivery,
    payment: extraction.payment,
    total: subtotal + fee,
    itemCount: live.length,
    issues,
    transcript: input.transcript,
    durationSec: input.durationSec,
    mode: input.mode,
    source: input.source,
    status: "new",
  };
}

export function orderSubtotal(order: Order): number {
  return order.lines.reduce((sum, line) => sum + (line.flags.includes("cancelled") ? 0 : line.subtotal), 0);
}

export function productName(line: Line, lang: Lang): string {
  if (!line.productId) return line.heard;
  return findProduct(line.productId)?.name[lang] ?? line.heard;
}

const PAYMENT: Record<Lang, Record<Payment, string>> = {
  id: { transfer: "Transfer bank", cod: "Bayar di tempat (COD)", qris: "QRIS" },
  en: { transfer: "Bank transfer", cod: "Cash on delivery", qris: "QRIS" },
};

export function paymentLabel(payment: Payment | null, lang: Lang): string {
  if (!payment) return lang === "id" ? "Belum disebut" : "Not mentioned";
  return PAYMENT[lang][payment];
}

const PART: Record<Lang, Record<string, string>> = {
  id: { pagi: "pagi", siang: "siang", sore: "sore", malam: "malam" },
  en: { pagi: "morning", siang: "midday", sore: "afternoon", malam: "evening" },
};

/** "Besok, Sen 21 Des · ± 07.00" */
export function deliveryLabel(delivery: Delivery, lang: Lang, now: number): string {
  const offset = delivery.day === "today" ? 0 : 1;
  const day = `${delivery.day === "today" ? (lang === "id" ? "Hari ini" : "Today") : lang === "id" ? "Besok" : "Tomorrow"}, ${wibDate(now, offset, lang)}`;
  let when: string;
  if (delivery.time) when = `${delivery.before ? (lang === "id" ? "sebelum " : "before ") : delivery.approx ? "± " : ""}${delivery.time}`;
  else if (delivery.part) {
    const slot = shop.slots[delivery.part];
    when = `${PART[lang][delivery.part]} (${slot.from}–${slot.to})`;
  } else when = lang === "id" ? "jam belum disebut" : "time not given";
  return `${day} · ${when}`;
}

function honorific(name: string, lang: Lang): string {
  if (!name || /^(pelanggan|customer|kamu|you)/i.test(name)) return lang === "id" ? "Kak" : "there";
  return name;
}

/** Questions the admin should still ask, from the flags. */
export function followUps(order: Order, lang: Lang): string[] {
  const out: string[] = [];
  for (const line of order.lines) {
    if (line.flags.includes("cancelled")) continue;
    const name = productName(line, lang);
    const lower = lang === "id" ? name.toLowerCase() : name.toLowerCase();
    if (line.flags.includes("unknown")) out.push(lang === "id" ? `${line.heard} belum ada di daftar kami. Mau diganti yang lain?` : `We don't stock ${line.heard} yet. Would you like something else instead?`);
    else if (line.flags.includes("question")) out.push(lang === "id" ? `${name} ada kok, sudah kami masukkan ${qtyText(line.qty, line.unit, lang)}.` : `${name} is in stock, we've added ${qtyText(line.qty, line.unit, lang)}.`);
    else if (line.flags.includes("assumed_qty")) out.push(lang === "id" ? `${name}nya kami siapkan ${qtyText(line.qty, line.unit, lang)}, cukup?` : `We'll pack ${qtyText(line.qty, line.unit, lang)} of ${lower}, is that enough?`);
    else if (line.flags.includes("assumed_unit")) out.push(lang === "id" ? `${name}nya ${qtyText(line.qty, line.unit, lang)}, betul?` : `${qtyText(line.qty, line.unit, lang)} of ${lower}, correct?`);
  }
  if (!order.address) out.push(lang === "id" ? "Alamat kirimnya di mana?" : "What's the delivery address?");
  if (!order.payment) out.push(lang === "id" ? "Mau bayar transfer, QRIS, atau COD?" : "Would you like to pay by transfer, QRIS or cash on delivery?");
  return out;
}

/** The WhatsApp confirmation the shop sends back. *bold* is WhatsApp bold. */
export function confirmationText(order: Order, lang: Lang, now: number): string {
  const live = order.lines.filter((line) => !line.flags.includes("cancelled"));
  const subtotal = orderSubtotal(order);
  const fee = order.total - subtotal;
  const items = live.map((line) => `• ${productName(line, lang)} ${qtyText(line.qty, line.unit, lang)}${line.note ? ` (${line.note})` : ""}${line.subtotal ? ` — ${rupiah(line.subtotal)}` : ""}`).join("\n");
  const name = honorific(order.customer.name, lang);
  const pay =
    order.payment === "transfer"
      ? lang === "id"
        ? `Transfer ke ${shop.bank}.`
        : `Transfer to ${shop.bank}.`
      : order.payment === "qris"
        ? lang === "id"
          ? "QRIS-nya kami kirim saat pesanan siap."
          : "We'll send the QRIS code when your order is packed."
        : order.payment === "cod"
          ? lang === "id"
            ? "Bayar di tempat saat kurir sampai."
            : "Pay the courier on arrival."
          : "";
  const questions = followUps(order, lang);
  const parts = [
    lang === "id" ? `Siap, ${name} 🙏 Pesanannya sudah kami catat:` : `Thanks, ${name}! Here's your order:`,
    items,
    `${lang === "id" ? "Ongkir" : "Delivery"}: ${fee ? rupiah(fee) : lang === "id" ? "gratis" : "free"}\n*Total ${rupiah(order.total)}*`,
    `${lang === "id" ? "Diantar" : "Delivery"}: ${deliveryLabel(order.delivery, lang, now)}${order.address ? `\n${lang === "id" ? "Ke" : "To"}: ${order.address}` : ""}`,
    pay,
    questions.length ? `${lang === "id" ? "Sebelum kami siapkan:" : "Before we pack it:"}\n${questions.map((q) => `– ${q}`).join("\n")}` : "",
  ];
  return parts.filter(Boolean).join("\n\n");
}

/** Everything to buy at the market tomorrow, summed over the open orders. */
export function shoppingList(orders: Order[]): { productId: string; qty: number; unit: Unit; orders: number }[] {
  const sum = new Map<string, { productId: string; qty: number; unit: Unit; orders: number }>();
  for (const order of orders) {
    if (order.status === "sent") continue;
    for (const line of order.lines) {
      if (!line.productId || !line.sellUnit || line.flags.includes("cancelled")) continue;
      const key = `${line.productId}:${line.sellUnit}`;
      const entry = sum.get(key) ?? { productId: line.productId, qty: 0, unit: line.sellUnit, orders: 0 };
      entry.qty = Math.round((entry.qty + line.sellQty) * 1000) / 1000;
      entry.orders += 1;
      sum.set(key, entry);
    }
  }
  return [...sum.values()].sort((a, b) => b.orders - a.orders || a.productId.localeCompare(b.productId));
}

export { amount };
