// Loyalty points and shop rules — one place, shared by the client, the server API and the dashboard.
//
// Value of a point: 100 points = ₪5 (1 point ≈ 5 agorot).
// Earning: 5 points per recycled piece (counted up to 20 pieces a pickup) and
//          1 point per ₪10 spent, credited when the order is delivered.
// Spending: in blocks of 100 points, only on orders of ₪150+, and at most 10% of the subtotal.

export const POINTS_BLOCK = 100; // points per redemption step
export const BLOCK_VALUE = 5; // ₪ off per block
export const POINTS_PER_PIECE = 5; // recycling
export const MAX_PIECES_PER_PICKUP = 20;
export const POINTS_PER_SHEKEL = 0.1; // purchases: 1 point per ₪10
export const MIN_ORDER_FOR_POINTS = 150; // ₪
export const MAX_DISCOUNT_SHARE = 0.1; // of the subtotal

/** Points a pickup earns for a number of collected pieces. */
export const pickupPoints = (pieces: number) => Math.max(0, Math.min(pieces, MAX_PIECES_PER_PICKUP)) * POINTS_PER_PIECE;

/** Points an order earns once delivered (on what was actually paid for goods). */
export const orderPoints = (goodsPaid: number) => Math.max(0, Math.floor(goodsPaid * POINTS_PER_SHEKEL));

/** The largest discount a balance can buy on this subtotal. */
export function redeemable(points: number, subtotal: number) {
  if (subtotal < MIN_ORDER_FOR_POINTS) return { discount: 0, pointsUsed: 0 };
  const capBlocks = Math.floor((subtotal * MAX_DISCOUNT_SHARE) / BLOCK_VALUE);
  const blocks = Math.max(0, Math.min(Math.floor(points / POINTS_BLOCK), capBlocks));
  return { discount: blocks * BLOCK_VALUE, pointsUsed: blocks * POINTS_BLOCK };
}

/** ₪ value of a balance (for display). */
export const pointsWorth = (points: number) => Math.floor(points / POINTS_BLOCK) * BLOCK_VALUE;

// ---- Shipping (₪). Palestine is local; the rest of the Arab region and the world are flat rates. ----
export const LOCAL_COUNTRIES = ["Palestine"];
export const REGION_COUNTRIES = ["Jordan", "Egypt", "Lebanon", "United Arab Emirates", "Saudi Arabia", "Qatar", "Kuwait", "Bahrain", "Oman"];
export const SHIPPING = { local: 20, region: 70, world: 110, freeLocalFrom: 300 };

export const COUNTRIES = [
  "Palestine", "Jordan", "Egypt", "Lebanon", "United Arab Emirates", "Saudi Arabia", "Qatar", "Kuwait", "Bahrain", "Oman",
  "Spain", "France", "Germany", "Italy", "United Kingdom", "Netherlands", "Belgium", "Sweden", "Russia", "China", "Turkey",
  "United States", "Canada", "Mexico", "Chile", "Australia", "Other",
];

export function shippingFee(country: string, subtotal: number) {
  if (LOCAL_COUNTRIES.includes(country)) return subtotal >= SHIPPING.freeLocalFrom ? 0 : SHIPPING.local;
  if (REGION_COUNTRIES.includes(country)) return SHIPPING.region;
  return SHIPPING.world;
}

const COUNTRY_CODES: Record<string, string> = {
  Palestine: "PS", Jordan: "JO", Egypt: "EG", Lebanon: "LB", "United Arab Emirates": "AE", "Saudi Arabia": "SA", Qatar: "QA",
  Kuwait: "KW", Bahrain: "BH", Oman: "OM", Spain: "ES", France: "FR", Germany: "DE", Italy: "IT", "United Kingdom": "GB",
  Netherlands: "NL", Belgium: "BE", Sweden: "SE", Russia: "RU", China: "CN", Turkey: "TR", "United States": "US", Canada: "CA",
  Mexico: "MX", Chile: "CL", Australia: "AU",
};

/** A country's name in the reader's language ("Other" and unknown names come back as stored). */
export function countryName(country: string | undefined, locale: string): string {
  if (!country) return "";
  const code = COUNTRY_CODES[country];
  if (!code) return country;
  try {
    return new Intl.DisplayNames([locale], { type: "region" }).of(code) ?? country;
  } catch {
    return country;
  }
}
