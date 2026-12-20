import type { Category, Product } from "../lib/types.ts";

/**
 * The fictional shop's price list. Every price, unit and alias the parser, the AI
 * prompt, the ticket and the tests use comes from here.
 *
 * `sell` lists the units a product is sold in, the first one is the default.
 * Weight units (kg, ons, gram) convert into each other, so "satu ons cabai" is
 * priced as 0.1 kg. Aliases are lowercase and may be Indonesian, Javanese or English.
 */
export const products: Product[] = [
  // bumbu & bawang
  { id: "bawang-merah", cat: "bumbu", name: { id: "Bawang merah", en: "Shallots" }, sell: [{ unit: "kg", price: 42000 }], aliases: ["bawang merah", "brambang", "bawang abang", "shallot", "shallots", "red onion", "red onions"] },
  { id: "bawang-putih", cat: "bumbu", name: { id: "Bawang putih", en: "Garlic" }, sell: [{ unit: "kg", price: 38000 }], aliases: ["bawang putih", "bawang", "garlic"] },
  { id: "cabai-rawit", cat: "bumbu", name: { id: "Cabai rawit merah", en: "Bird's eye chili" }, sell: [{ unit: "kg", price: 64000 }], aliases: ["cabai rawit", "cabe rawit", "rawit", "lombok rawit", "lombok setan", "bird's eye chili", "birds eye chili", "chili padi", "small chili", "small chilies"] },
  { id: "cabai-merah", cat: "bumbu", name: { id: "Cabai merah keriting", en: "Red curly chili" }, sell: [{ unit: "kg", price: 48000 }], aliases: ["cabai merah", "cabe merah", "cabai keriting", "cabe keriting", "lombok abang", "lombok merah", "red chili", "red chilies", "red chillies", "chili", "chilies", "chillies"] },
  { id: "cabai-hijau", cat: "bumbu", name: { id: "Cabai hijau", en: "Green chili" }, sell: [{ unit: "kg", price: 36000 }], aliases: ["cabai hijau", "cabe hijau", "cabe ijo", "cabai ijo", "lombok ijo", "lombok hijau", "green chili", "green chilies", "green chillies"] },
  { id: "tomat", cat: "sayur", name: { id: "Tomat", en: "Tomatoes" }, sell: [{ unit: "kg", price: 14000 }], aliases: ["tomat", "tomato", "tomatoes"] },
  { id: "jahe", cat: "bumbu", name: { id: "Jahe", en: "Ginger" }, sell: [{ unit: "ons", price: 3000 }], aliases: ["jahe", "jae", "ginger"] },
  { id: "lengkuas", cat: "bumbu", name: { id: "Lengkuas", en: "Galangal" }, sell: [{ unit: "ons", price: 2500 }], aliases: ["lengkuas", "laos", "galangal"] },
  { id: "serai", cat: "bumbu", name: { id: "Serai", en: "Lemongrass" }, sell: [{ unit: "ikat", price: 3000 }], aliases: ["serai", "sereh", "sere", "lemongrass", "lemon grass"] },
  { id: "daun-salam", cat: "bumbu", name: { id: "Daun salam", en: "Bay leaves" }, sell: [{ unit: "ikat", price: 2000 }], aliases: ["daun salam", "salam", "bay leaf", "bay leaves"] },
  { id: "kemiri", cat: "bumbu", name: { id: "Kemiri", en: "Candlenuts" }, sell: [{ unit: "ons", price: 6000 }], aliases: ["kemiri", "candlenut", "candlenuts"] },

  // sayur
  { id: "kangkung", cat: "sayur", name: { id: "Kangkung", en: "Water spinach" }, sell: [{ unit: "ikat", price: 4000 }], aliases: ["kangkung", "kangkong", "water spinach", "morning glory"] },
  { id: "bayam", cat: "sayur", name: { id: "Bayam", en: "Spinach" }, sell: [{ unit: "ikat", price: 4000 }], aliases: ["bayam", "spinach"] },
  { id: "sawi", cat: "sayur", name: { id: "Sawi hijau", en: "Choy sum" }, sell: [{ unit: "ikat", price: 5000 }], aliases: ["sawi", "sawi hijau", "caisim", "choy sum", "mustard greens", "bok choy", "pakcoy"] },
  { id: "kacang-panjang", cat: "sayur", name: { id: "Kacang panjang", en: "Long beans" }, sell: [{ unit: "ikat", price: 5000 }], aliases: ["kacang panjang", "kacang dowo", "kacang lanjaran", "long bean", "long beans"] },
  { id: "buncis", cat: "sayur", name: { id: "Buncis", en: "Green beans" }, sell: [{ unit: "kg", price: 16000 }], aliases: ["buncis", "green bean", "green beans"] },
  { id: "wortel", cat: "sayur", name: { id: "Wortel", en: "Carrots" }, sell: [{ unit: "kg", price: 15000 }], aliases: ["wortel", "wortol", "carrot", "carrots"] },
  { id: "kentang", cat: "sayur", name: { id: "Kentang", en: "Potatoes" }, sell: [{ unit: "kg", price: 18000 }], aliases: ["kentang", "potato", "potatoes"] },
  { id: "terong", cat: "sayur", name: { id: "Terong ungu", en: "Eggplant" }, sell: [{ unit: "buah", price: 3000 }, { unit: "kg", price: 12000 }], aliases: ["terong", "terung", "terong ungu", "eggplant", "eggplants", "aubergine", "aubergines"] },
  { id: "labu-siam", cat: "sayur", name: { id: "Labu siam", en: "Chayote" }, sell: [{ unit: "buah", price: 3000 }], aliases: ["labu siam", "jipang", "manisa", "chayote"] },
  { id: "kol", cat: "sayur", name: { id: "Kol", en: "Cabbage" }, sell: [{ unit: "kg", price: 10000 }], aliases: ["kol", "kubis", "cabbage"] },
  { id: "tauge", cat: "sayur", name: { id: "Tauge", en: "Bean sprouts" }, sell: [{ unit: "bungkus", price: 3000 }], aliases: ["tauge", "toge", "kecambah", "bean sprout", "bean sprouts"] },

  // lauk
  { id: "ayam-utuh", cat: "lauk", name: { id: "Ayam potong utuh", en: "Whole chicken" }, sell: [{ unit: "ekor", price: 48000 }], aliases: ["ayam", "ayam potong", "ayam utuh", "pitik", "whole chicken", "chicken"] },
  { id: "dada-ayam", cat: "lauk", name: { id: "Dada ayam fillet", en: "Chicken breast fillet" }, sell: [{ unit: "kg", price: 62000 }], aliases: ["dada ayam", "fillet ayam", "dada fillet", "chicken breast", "chicken breasts", "chicken fillet"] },
  { id: "daging-sapi", cat: "lauk", name: { id: "Daging sapi has", en: "Beef (topside)" }, sell: [{ unit: "kg", price: 135000 }], aliases: ["daging sapi", "daging", "sapi", "beef", "daging rendang"] },
  { id: "lele", cat: "lauk", name: { id: "Ikan lele segar", en: "Fresh catfish" }, sell: [{ unit: "kg", price: 28000 }], aliases: ["lele", "ikan lele", "iwak lele", "catfish"] },
  { id: "nila", cat: "lauk", name: { id: "Ikan nila", en: "Tilapia" }, sell: [{ unit: "kg", price: 34000 }], aliases: ["nila", "ikan nila", "iwak nila", "tilapia"] },
  { id: "udang", cat: "lauk", name: { id: "Udang kupas", en: "Peeled prawns" }, sell: [{ unit: "kg", price: 98000 }], aliases: ["udang", "udang kupas", "urang", "prawn", "prawns", "shrimp", "shrimps"] },
  { id: "telur", cat: "lauk", name: { id: "Telur ayam", en: "Eggs" }, sell: [{ unit: "kg", price: 29000 }, { unit: "butir", price: 2000 }], aliases: ["telur", "telor", "endhog", "endog", "egg", "eggs"] },
  { id: "tahu", cat: "lauk", name: { id: "Tahu putih", en: "Tofu" }, sell: [{ unit: "buah", price: 1000 }], aliases: ["tahu", "tahu putih", "tau putih", "tofu"] },
  { id: "tempe", cat: "lauk", name: { id: "Tempe", en: "Tempeh" }, sell: [{ unit: "papan", price: 6000 }], aliases: ["tempe", "tempeh"] },

  // dapur
  { id: "beras", cat: "dapur", name: { id: "Beras pandan wangi", en: "Pandan rice" }, sell: [{ unit: "kg", price: 16500 }], aliases: ["beras", "beras pandan", "rice"] },
  { id: "minyak", cat: "dapur", name: { id: "Minyak goreng", en: "Cooking oil" }, sell: [{ unit: "liter", price: 19000 }], aliases: ["minyak", "minyak goreng", "lenga", "cooking oil", "oil"] },
  { id: "gula", cat: "dapur", name: { id: "Gula pasir", en: "Sugar" }, sell: [{ unit: "kg", price: 18000 }], aliases: ["gula", "gula pasir", "sugar"] },
  { id: "santan", cat: "dapur", name: { id: "Santan instan 65 ml", en: "Coconut milk 65 ml" }, sell: [{ unit: "bungkus", price: 3500 }], aliases: ["santan", "santen", "coconut milk"] },

  // buah
  { id: "pepaya", cat: "buah", name: { id: "Pepaya California", en: "Papaya" }, sell: [{ unit: "buah", price: 14000 }], aliases: ["pepaya", "kates", "papaya", "papayas"] },
  { id: "pisang", cat: "buah", name: { id: "Pisang raja", en: "Bananas (raja)" }, sell: [{ unit: "sisir", price: 22000 }], aliases: ["pisang", "gedhang", "banana", "bananas"] },
  { id: "jeruk", cat: "buah", name: { id: "Jeruk peras", en: "Juice oranges" }, sell: [{ unit: "kg", price: 20000 }], aliases: ["jeruk", "jeruk peras", "orange", "oranges"] },
];

export const categories: Record<Category, { id: string; en: string; color: string }> = {
  bumbu: { id: "Bumbu", en: "Spices", color: "#f59e0b" },
  sayur: { id: "Sayur", en: "Vegetables", color: "#34d399" },
  lauk: { id: "Lauk", en: "Protein", color: "#f472b6" },
  dapur: { id: "Dapur", en: "Pantry", color: "#60a5fa" },
  buah: { id: "Buah", en: "Fruit", color: "#fb923c" },
};

const byId = new Map(products.map((product) => [product.id, product]));

export function findProduct(id: string): Product | undefined {
  return byId.get(id);
}
