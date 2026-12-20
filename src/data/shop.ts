/** The fictional shop of the demo. */
export const shop = {
  name: "Segar Bu Wati",
  owner: "Bu Wati",
  city: "Condongcatur, Sleman",
  phone: "+62 812-0000-2211",
  tagline: { id: "Sayur & lauk segar, diantar pagi", en: "Fresh produce, delivered every morning" },
  /** Free delivery from this subtotal, otherwise a flat fee. */
  freeDeliveryFrom: 100_000,
  deliveryFee: 5_000,
  bank: "BCA 000-000-0000 a.n. Segar Bu Wati",
  slots: {
    pagi: { from: "06.00", to: "09.00" },
    siang: { from: "11.00", to: "13.00" },
    sore: { from: "15.00", to: "17.00" },
    malam: { from: "18.00", to: "19.00" },
  },
};

export function deliveryFee(subtotal: number): number {
  if (subtotal <= 0) return 0;
  return subtotal >= shop.freeDeliveryFrom ? 0 : shop.deliveryFee;
}
