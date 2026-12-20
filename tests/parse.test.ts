import assert from "node:assert/strict";
import { test } from "node:test";
import { samples, transcriptOf } from "../src/data/samples.ts";
import { quickExtract } from "../src/lib/parse.ts";
import type { Extraction } from "../src/lib/types.ts";

const sample = (id: string) => transcriptOf(samples.find((s) => s.id === id)!);
const items = (r: Extraction) => r.lines.map((l) => [l.productId ?? l.heard, l.qty, l.unit]);
const line = (r: Extraction, id: string) => r.lines.find((l) => l.productId === id)!;

test("Bu Ratna: items, correction, cutting note, address, time, payment", () => {
  const r = quickExtract(sample("ratna"));
  assert.deepEqual(items(r), [
    ["bawang-merah", 0.5, "kg"],
    ["bawang-putih", 0.25, null],
    ["cabai-rawit", 1, "ons"],
    ["ayam-utuh", 1, "ekor"],
    ["tahu", 10, "butir"],
    ["tempe", 2, "papan"],
    ["telur", 1, "kg"],
  ]);
  const chili = line(r, "cabai-rawit");
  assert.ok(chili.flags.includes("corrected"));
  assert.deepEqual(chili.previous, { qty: 0.25, unit: null });
  assert.equal(line(r, "ayam-utuh").note, "dipotong 12");
  assert.equal(r.address, "Perumahan Griya Asri Blok C No. 7");
  assert.deepEqual(r.delivery, { day: "tomorrow", part: "pagi", time: "07.00", before: false, approx: true });
  assert.equal(r.payment, "transfer");
});

test("Mas Dimas: digits, note, 'sebelum jam 9', COD, his name", () => {
  const r = quickExtract(sample("dimas"));
  assert.deepEqual(items(r), [
    ["beras", 5, "kg"],
    ["minyak", 2, "liter"],
    ["telur", 2, "kg"],
    ["kangkung", 5, "ikat"],
    ["lele", 3, "kg"],
    ["gula", 1, "kg"],
  ]);
  assert.equal(line(r, "lele").note, "yang seger");
  assert.equal(r.delivery.time, "09.00");
  assert.equal(r.delivery.before, true);
  assert.equal(r.payment, "cod");
  assert.equal(r.name, "Dimas");
  assert.equal(r.address, null);
});

test("Pak Joko: Javanese numbers and words, afternoon clock time", () => {
  const r = quickExtract(sample("joko"));
  assert.deepEqual(items(r), [
    ["cabai-hijau", 0.25, null],
    ["tomat", 1, "kg"],
    ["terong", 3, null],
    ["kacang-panjang", 2, "ikat"],
    ["bawang-merah", 0.5, "kg"],
  ]);
  assert.equal(r.delivery.part, "sore");
  assert.equal(r.delivery.time, "16.00");
  assert.equal(r.payment, null);
});

test("Sarah: English amounts, note, address from 'from Jalan', name", () => {
  const r = quickExtract(sample("sarah"));
  assert.deepEqual(items(r), [
    ["dada-ayam", 1, "kg"],
    ["udang", 0.5, "kg"],
    ["bayam", 2, "ikat"],
    ["telur", 10, null],
    ["pepaya", 1, null],
  ]);
  assert.equal(line(r, "pepaya").note, "ripe one");
  assert.equal(r.address, "Jalan Palagan No. 12");
  assert.equal(r.delivery.time, "08.00");
  assert.equal(r.delivery.day, "tomorrow");
  assert.equal(r.payment, "transfer");
  assert.equal(r.name, "Sarah");
});

test("browser-style text without punctuation still splits items", () => {
  const r = quickExtract("halo bu mau order daging sapi setengah kentang sekilo wortel setengah kilo sama santan bungkus dua daun salam ada nggak bu kalau ada satu ikat ya sama lengkuas secukupnya alamatnya jalan kaliurang kilometer tujuh gang pandega nomor lima kirim siang aja bayarnya qris");
  assert.deepEqual(items(r), [
    ["daging-sapi", 0.5, null],
    ["kentang", 1, "kg"],
    ["wortel", 0.5, "kg"],
    ["santan", 2, "bungkus"],
    ["daun-salam", 1, "ikat"],
    ["lengkuas", 1, null],
  ]);
  assert.ok(line(r, "daun-salam").flags.includes("question"));
  assert.ok(line(r, "lengkuas").flags.includes("assumed_qty"));
  assert.equal(r.address, "Jalan Kaliurang Km 7 Gang Pandega No. 5");
  assert.equal(r.delivery.part, "siang");
  assert.equal(r.payment, "qris");
});

test("cancellations, items outside the price list, amount before the item", () => {
  const r = quickExtract("bu pesen telur 2 kilo, dua ikat bayam, terus dua bungkus kerupuk. eh telurnya nggak jadi deh");
  assert.deepEqual(items(r), [
    ["telur", 2, "kg"],
    ["bayam", 2, "ikat"],
    ["kerupuk", 2, "bungkus"],
  ]);
  assert.ok(line(r, "telur").flags.includes("cancelled"));
  assert.ok(r.lines[2]!.flags.includes("unknown"));
});

test("a later mention with a new amount replaces the first one", () => {
  const r = quickExtract("Bawang merah sekilo, tomat setengah kilo. Bawang merahnya setengah kilo aja.");
  const onion = line(r, "bawang-merah");
  assert.equal(onion.qty, 0.5);
  assert.ok(onion.flags.includes("corrected"));
  assert.deepEqual(onion.previous, { qty: 1, unit: "kg" });
  assert.equal(r.lines.length, 2);
});

test("numbers in words: belas, puluh, setengah after a number", () => {
  const r = quickExtract("telur dua belas butir, beras dua puluh lima kilo, minyak satu setengah liter");
  assert.deepEqual(items(r), [
    ["telur", 12, "butir"],
    ["beras", 25, "kg"],
    ["minyak", 1.5, "liter"],
  ]);
});

test("'setengah delapan' is 07.30, pm and 'sore jam 4' are afternoon", () => {
  assert.equal(quickExtract("kirim jam setengah delapan ya").delivery.time, "07.30");
  assert.equal(quickExtract("bisa diantar sore jam 4?").delivery.time, "16.00");
  assert.equal(quickExtract("deliver at 5 pm please").delivery.time, "17.00");
});

test("greetings and the shop name are not items or names", () => {
  const r = quickExtract("Assalamualaikum Bu Wati, selamat pagi. Saya mau tanya dulu.");
  assert.equal(r.lines.length, 0);
  assert.equal(r.name, null);
  assert.equal(r.delivery.part, null);
});

test("every highlight points inside the text and does not overlap", () => {
  for (const s of samples) {
    const text = transcriptOf(s);
    const r = quickExtract(text);
    let last = -1;
    for (const mark of r.marks) {
      assert.ok(mark.span[0] >= 0 && mark.span[1] <= text.length && mark.span[0] < mark.span[1]);
      assert.ok(mark.span[0] >= last, `${s.id}: overlapping mark at ${mark.span[0]}`);
      last = mark.span[1];
    }
  }
});

test("abbreviations keep the address together", () => {
  const r = quickExtract("telur sekilo. kirim besok jam 6 ke Jl. Kaliurang Km 5 No. 3, bayar transfer. ini Rina");
  assert.equal(r.address, "Jl. Kaliurang Km 5 No. 3");
  assert.equal(r.name, "Rina");
  assert.equal(r.delivery.time, "06.00");
});
