import assert from "node:assert/strict";
import { test } from "node:test";
import { products } from "../src/data/catalog.ts";
import { samples, transcriptOf } from "../src/data/samples.ts";
import { amount, qtyText, rupiah } from "../src/lib/format.ts";
import { buildOrder, confirmationText, followUps, priceLine, shoppingList } from "../src/lib/order.ts";
import { quickExtract } from "../src/lib/parse.ts";
import { tokenize } from "../src/lib/text.ts";

const NOW = Date.UTC(2026, 11, 20, 5, 0); // 12.00 WIB, Sunday
const customer = { name: "Bu Ratna", phone: "0812", color: "#000", known: true };

function orderFor(id: string) {
  const s = samples.find((x) => x.id === id)!;
  const text = transcriptOf(s);
  return buildOrder({ extraction: quickExtract(text), customer: { ...customer, name: s.name, savedAddress: s.savedAddress }, transcript: text, durationSec: s.duration, mode: "quick", source: s.id, now: NOW, seq: 1 });
}

test("catalog: unique ids, positive prices, aliases tokenise", () => {
  const ids = new Set(products.map((p) => p.id));
  assert.equal(ids.size, products.length);
  for (const p of products) {
    assert.ok(p.sell.length > 0 && p.sell.every((s) => s.price > 0), p.id);
    for (const alias of p.aliases) assert.ok(tokenize(alias).length > 0, alias);
  }
});

test("weights convert to the selling unit: 1 ons of chili is 0.1 kg", () => {
  const line = priceLine({ productId: "cabai-rawit", heard: "cabai rawit", qty: 1, unit: "ons", flags: [] });
  assert.equal(line.sellUnit, "kg");
  assert.equal(line.sellQty, 0.1);
  assert.equal(line.subtotal, 6400);
});

test("counts go to the product's count unit, a bare number is a count when it can be", () => {
  assert.equal(priceLine({ productId: "telur", heard: "eggs", qty: 10, unit: null, flags: [] }).subtotal, 20000);
  assert.equal(priceLine({ productId: "tahu", heard: "tahu", qty: 10, unit: "butir", flags: [] }).sellUnit, "buah");
  const beef = priceLine({ productId: "daging-sapi", heard: "daging", qty: 2, unit: null, flags: [] });
  assert.ok(beef.flags.includes("assumed_unit"));
  assert.equal(beef.subtotal, 270000);
  const half = priceLine({ productId: "daging-sapi", heard: "daging", qty: 0.5, unit: null, flags: [] });
  assert.ok(!half.flags.includes("assumed_unit"));
});

test("a unit the product is not sold in is flagged", () => {
  const line = priceLine({ productId: "kangkung", heard: "kangkung", qty: 2, unit: "kg", flags: [] });
  assert.ok(line.flags.includes("assumed_unit"));
  assert.equal(line.sellUnit, "ikat");
});

test("cancelled and unknown lines cost nothing", () => {
  assert.equal(priceLine({ productId: "telur", heard: "telur", qty: 2, unit: "kg", flags: ["cancelled"] }).subtotal, 0);
  const unknown = priceLine({ productId: "nope", heard: "kerupuk", qty: 2, unit: "bungkus", flags: [] });
  assert.equal(unknown.productId, null);
  assert.ok(unknown.flags.includes("unknown"));
});

test("Bu Ratna's order adds up and gets free delivery", () => {
  const order = orderFor("ratna");
  assert.equal(order.total, 135900);
  assert.equal(order.itemCount, 7);
  assert.equal(order.issues, 0);
  assert.equal(order.code, "SW-001");
});

test("Pak Joko pays delivery and is asked how he pays; address comes from history", () => {
  const order = orderFor("joko");
  assert.equal(order.total, 63000 + 5000);
  assert.equal(order.addressFromHistory, true);
  assert.equal(order.issues, 1);
  assert.match(followUps(order, "id").join(" "), /transfer, QRIS, atau COD/);
});

test("confirmation text lists items, total and bank, in both languages", () => {
  const order = orderFor("ratna");
  const id = confirmationText(order, "id", NOW);
  assert.match(id, /Siap, Bu Ratna/);
  assert.match(id, /\*Total Rp 135\.900\*/);
  assert.match(id, /Cabai rawit merah 1 ons/);
  assert.match(id, /Besok, Sen, 21 Des · ± 07\.00/);
  const en = confirmationText(orderFor("sarah"), "en", NOW);
  assert.match(en, /Thanks, Sarah!/);
  assert.match(en, /Eggs 10 pcs/);
  assert.match(en, /Tomorrow, Mon, 21 Dec · ± 08\.00/);
});

test("shopping list sums the same product across orders", () => {
  const list = shoppingList([orderFor("ratna"), orderFor("joko"), orderFor("dimas")]);
  const shallots = list.find((e) => e.productId === "bawang-merah")!;
  assert.deepEqual([shallots.qty, shallots.unit, shallots.orders], [1, "kg", 2]);
  const eggs = list.find((e) => e.productId === "telur")!;
  assert.equal(eggs.qty, 3);
});

test("formatting", () => {
  assert.equal(rupiah(135900), "Rp 135.900");
  assert.equal(amount(0.5), "½");
  assert.equal(amount(1.5), "1½");
  assert.equal(amount(0.1), "0,1");
  assert.equal(qtyText(1, "ons", "en"), "100 g");
  assert.equal(qtyText(2, "ikat", "en"), "2 bunches");
});
