import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanTranscript, fixWord, orderSchema, systemPrompt, toExtraction } from "../src/lib/ai.ts";
import { originAllowed } from "../src/lib/guard.ts";

const text = "Bu, cabai rawit seperempat eh satu ons aja, sama kerupuk dua bungkus. Kirim besok jam 7, transfer ya. Ini Rina.";

test("the model's JSON is checked against the catalog", () => {
  const r = toExtraction(
    {
      items: [
        { product_id: "cabai-rawit", heard: "cabai rawit", qty: 1, unit: "ons", note: "", status: "corrected", previous_qty: 0.25, previous_unit: "kg" },
        { product_id: "kerupuk-udang", heard: "kerupuk", qty: 2, unit: "bungkus", note: "", status: "ok", previous_qty: 0, previous_unit: "" },
        { product_id: "cabai-rawit", heard: "cabai rawit", qty: 9, unit: "kg", note: "", status: "ok", previous_qty: 0, previous_unit: "" },
        { product_id: "telur", heard: "", qty: -4, unit: "dozen", note: "", status: "weird", previous_qty: 0, previous_unit: "" },
      ],
      customer_name: "Rina",
      address: "",
      day: "tomorrow",
      part: "pagi",
      time: "7:00",
      before: false,
      approx: false,
      payment: "transfer",
    },
    text,
  );
  assert.equal(r.lines.length, 3);
  assert.deepEqual(r.lines[0]!.previous, { qty: 0.25, unit: "kg" });
  assert.ok(r.lines[0]!.flags.includes("corrected"));
  assert.deepEqual(r.lines[0]!.span, [4, 15]);
  assert.equal(r.lines[1]!.productId, null);
  assert.ok(r.lines[1]!.flags.includes("unknown"));
  assert.deepEqual([r.lines[2]!.qty, r.lines[2]!.unit, r.lines[2]!.flags], [1, null, []]);
  assert.equal(r.delivery.time, "07.00");
  assert.equal(r.name, "Rina");
  assert.equal(r.payment, "transfer");
});

test("the shop owner is never taken as the customer's name, junk fields are dropped", () => {
  const r = toExtraction({ items: "nope" as never, customer_name: "Bu Wati", time: "25.99", payment: "bitcoin", day: "yesterday" }, text);
  assert.equal(r.lines.length, 0);
  assert.equal(r.name, null);
  assert.equal(r.delivery.time, null);
  assert.equal(r.delivery.day, null);
  assert.equal(r.payment, null);
});

test("schema and prompt stay small and complete", () => {
  assert.deepEqual([...orderSchema.required].sort(), Object.keys(orderSchema.properties).sort());
  const item = orderSchema.properties.items.items;
  assert.deepEqual([...item.required].sort(), Object.keys(item.properties).sort());
  assert.ok(systemPrompt().length < 9000, `prompt is ${systemPrompt().length} chars`);
});

test("only the site itself may call the API", () => {
  const h = (o: Record<string, string>) => new Headers(o);
  assert.equal(originAllowed(h({ origin: "https://tutur.example", host: "tutur.example" })), true);
  assert.equal(originAllowed(h({ origin: "https://evil.example", host: "tutur.example" })), false);
  assert.equal(originAllowed(h({ host: "tutur.example" })), false);
});

test("ejaan Whisper yang sering meleset dibetulkan", () => {
  assert.equal(cleanTranscript("Hi, Buh Wati. It's Sarah from Jalan Palaagan number 12."), "Hi, Bu Wati. It's Sarah from Jalan Palagan number 12.");
  assert.equal(fixWord("Buh", "Wati."), "Bu");
  assert.equal(fixWord("Buh", "lagi"), "Buh");
  assert.equal(fixWord("Palaagan,", ""), "Palagan,");
  assert.equal(fixWord("kilo", ""), "kilo");
});
