import type {
  Flat,
  Item,
  LineShare,
  Payment,
  PriceObservation,
  Profile,
  ReceiptLine,
  ShoppingRun,
  ShoppingTrip,
  Staple,
} from "./types";
import type { Balance } from "./balances";

/**
 * Sample data for /preview.
 *
 * Chosen to exercise the states that are easy to get wrong and impossible to
 * see on an empty database: a duplicate request from two people, an item gone
 * stale, a ticket with unassigned lines, a price that has jumped, and a
 * balance that needs more than one transfer to clear.
 */

const now = Date.now();
const daysAgo = (n: number) => new Date(now - n * 86_400_000).toISOString();
const minsFromNow = (n: number) => new Date(now + n * 60_000).toISOString();

export const previewFlat: Flat = {
  id: "flat-preview",
  name: "Calle Mallorca 42",
  invite_code: "QK4M7P",
  currency: "EUR",
  country: "ES",
  created_by: "ana",
  created_at: daysAgo(120),
};

const profile = (
  id: string,
  display_name: string,
  avatar_emoji: string,
  extra: Partial<Profile> = {},
): Profile => ({
  id,
  display_name,
  avatar_emoji,
  diet_goal: "none",
  allergies: [],
  excludes: [],
  phone: null,
  created_at: daysAgo(120),
  ...extra,
});

export const previewMembers: Profile[] = [
  profile("ana", "Ana", "🐙", { phone: "612 34 56 78", diet_goal: "high_protein" }),
  profile("marc", "Marc", "🦊", { excludes: ["gluten"], diet_goal: "balanced" }),
  profile("julia", "Júlia", "🐢", { allergies: ["frutos secos"] }),
  profile("pau", "Pau", "🦉", { diet_goal: "low_carb" }),
];

export const previewMe = previewMembers[0];

const item = (
  id: string,
  name: string,
  requested_by: string,
  priority: Item["priority"],
  extra: Partial<Item> = {},
): Item => ({
  id,
  flat_id: previewFlat.id,
  requested_by,
  name,
  normalized_name: name.toLowerCase(),
  qty: 1,
  unit: "ud",
  priority,
  category: null,
  note: null,
  status: "pending",
  bought_trip_id: null,
  snoozed_until: null,
  created_at: daysAgo(2),
  updated_at: daysAgo(2),
  ...extra,
});

export const previewItems: Item[] = [
  item("i1", "Leche entera", "marc", "urgent", { qty: 2, created_at: daysAgo(0) }),
  // Same product, second requester — drives the "wants it too" row.
  item("i2", "Leche", "julia", "high", { normalized_name: "leche" }),
  item("i3", "Papel higiénico", "pau", "urgent", { qty: 1, unit: "paq" }),
  item("i4", "Café molido", "ana", "high", { created_at: daysAgo(1) }),
  item("i5", "Huevos", "ana", "normal", { qty: 12, created_at: daysAgo(3) }),
  item("i6", "Pan de molde", "julia", "normal", { created_at: daysAgo(1) }),
  item("i7", "Tomates", "pau", "normal", { qty: 1, unit: "kg" }),
  item("i8", "Pasta", "marc", "normal", { qty: 2, unit: "paq" }),
  item("i9", "Aceite de oliva", "ana", "low", { qty: 1, unit: "l" }),
  item("i10", "Yogur natural", "julia", "low", { qty: 4 }),
  // Sat there long enough to trigger the "still need this?" nudge.
  item("i11", "Salsa de soja", "ana", "low", { created_at: daysAgo(23) }),
  item("i12", "Bombillas", "pau", "low", { created_at: daysAgo(31) }),
];

// Fix leche's normalized name so both rows group as one product.
previewItems[0].normalized_name = "leche";

export const previewStaples: Staple[] = [
  {
    normalized_name: "leche",
    display_name: "Leche entera",
    purchases: 9,
    avg_interval_days: 4.2,
    last_bought: daysAgo(6),
    days_since: 6,
  },
  {
    normalized_name: "pan de molde",
    display_name: "Pan de molde",
    purchases: 7,
    avg_interval_days: 3.5,
    last_bought: daysAgo(5),
    days_since: 5,
  },
  {
    normalized_name: "platanos",
    display_name: "Plátanos",
    purchases: 5,
    avg_interval_days: 7.1,
    last_bought: daysAgo(8),
    days_since: 8,
  },
  {
    normalized_name: "detergente",
    display_name: "Detergente",
    purchases: 4,
    avg_interval_days: 26,
    last_bought: daysAgo(24),
    days_since: 24,
  },
];

const price = (
  name: string,
  cents: number,
  daysBack: number,
  store = "Mercadona",
): PriceObservation => ({
  id: `p-${name}-${daysBack}`,
  flat_id: previewFlat.id,
  normalized_name: name,
  display_name: name,
  store,
  unit_price_cents: cents,
  unit: "ud",
  trip_id: null,
  observed_at: daysAgo(daysBack),
});

export const previewPrices: PriceObservation[] = [
  price("leche entera", 129, 6),
  price("leche entera", 125, 13),
  price("leche entera", 129, 20),
  price("leche", 129, 6),
  price("leche", 125, 13),
  price("leche", 129, 20),
  price("café molido", 389, 9),
  price("café molido", 375, 25),
  price("café molido", 389, 40),
  price("huevos", 245, 5),
  price("huevos", 239, 14),
  price("huevos", 245, 28),
  price("pan de molde", 165, 5),
  price("pan de molde", 159, 9),
  price("pan de molde", 165, 16),
  price("tomates", 219, 4),
  price("tomates", 189, 12),
  price("tomates", 185, 22),
  price("pasta", 95, 11),
  price("pasta", 92, 24),
  price("pasta", 95, 38),
  // Olive oil has jumped — exercises the "up from usual" flag.
  price("aceite de oliva", 1090, 3),
  price("aceite de oliva", 845, 30),
  price("aceite de oliva", 830, 55),
  price("papel higiénico", 449, 18),
  price("papel higiénico", 435, 40),
  price("papel higiénico", 449, 62),
];

export const previewTrip: ShoppingTrip = {
  id: "trip-preview",
  flat_id: previewFlat.id,
  shopper_id: "ana",
  store: "Mercadona",
  purchased_at: daysAgo(0),
  receipt_path: null,
  receipt_total_cents: 4218,
  parsed_total_cents: 4218,
  status: "draft",
  scanned_with: "claude-sonnet-5",
  created_at: daysAgo(0),
};

const line = (
  id: string,
  line_no: number,
  name: string,
  total_cents: number,
  extra: Partial<ReceiptLine> = {},
): ReceiptLine => ({
  id,
  flat_id: previewFlat.id,
  trip_id: previewTrip.id,
  line_no,
  raw_text: name.toUpperCase().slice(0, 18),
  name,
  normalized_name: name.toLowerCase(),
  qty: 1,
  unit_price_cents: total_cents,
  total_cents,
  matched_item_id: null,
  match_confidence: null,
  category: null,
  is_shared: false,
  needs_review: false,
  created_at: daysAgo(0),
  ...extra,
});

export const previewLines: ReceiptLine[] = [
  line("l1", 0, "Leche entera Pascual 1L", 258, {
    raw_text: "L.ENT PASCUAL 1L",
    qty: 2,
    unit_price_cents: 129,
    matched_item_id: "i1",
    match_confidence: 0.94,
  }),
  line("l2", 1, "Café molido natural 250g", 389, {
    raw_text: "CAFE MOL NAT 250",
    matched_item_id: "i4",
    match_confidence: 0.91,
  }),
  line("l3", 2, "Huevos frescos M x12", 245, {
    raw_text: "HUEVOS M DOC",
    matched_item_id: "i5",
    match_confidence: 0.88,
  }),
  line("l4", 3, "Pan de molde integral", 165, {
    raw_text: "PAN MOLDE INTEG",
    matched_item_id: "i6",
    match_confidence: 0.85,
  }),
  line("l5", 4, "Tomate pera", 219, {
    raw_text: "TOMATE PERA KG",
    qty: 1.14,
    unit_price_cents: 192,
    matched_item_id: "i7",
    match_confidence: 0.79,
  }),
  line("l6", 5, "Papel higiénico 12 rollos", 449, {
    raw_text: "P.HIGIENICO 12R",
    matched_item_id: "i3",
    match_confidence: 0.93,
  }),
  line("l7", 6, "Aceite de oliva virgen 1L", 1090, {
    raw_text: "AC OLIVA VIRG 1L",
    matched_item_id: "i9",
    match_confidence: 0.9,
  }),
  // The pile that has to be dealt with before this can settle.
  line("l8", 7, "Cerveza Estrella 6x33cl", 379, {
    raw_text: "CERV ESTRELLA 6",
    needs_review: true,
  }),
  line("l9", 8, "Chocolate negro 70%", 189, {
    raw_text: "CHOCO NEGRO 70",
    needs_review: true,
  }),
  line("l10", 9, "Bolsas de basura 30L", 215, {
    raw_text: "BOLSA BASURA 30L",
    needs_review: true,
  }),
  line("l11", 10, "Helado vainilla", 349, {
    raw_text: "HELADO VAINILLA",
    needs_review: true,
  }),
  line("l12", 11, "Descuento tarjeta", -27, {
    raw_text: "DTO TARJETA",
    needs_review: true,
  }),
  line("l13", 12, "Bolsa reutilizable", 15, {
    raw_text: "BOLSA REUTIL",
    needs_review: true,
  }),
  line("l14", 13, "Pasta espirales 500g", 190, {
    raw_text: "PASTA ESPIR 500",
    qty: 2,
    unit_price_cents: 95,
    matched_item_id: "i8",
    match_confidence: 0.87,
  }),
];

const shareFor = (lineId: string, userId: string, cents: number): LineShare => ({
  id: `s-${lineId}-${userId}`,
  flat_id: previewFlat.id,
  line_id: lineId,
  user_id: userId,
  amount_cents: cents,
});

export const previewShares: LineShare[] = [
  shareFor("l1", "marc", 258),
  shareFor("l2", "ana", 389),
  shareFor("l3", "ana", 245),
  shareFor("l4", "julia", 165),
  shareFor("l5", "pau", 219),
  shareFor("l6", "pau", 449),
  shareFor("l7", "ana", 1090),
  shareFor("l14", "marc", 190),
];

export const previewBalances: Balance[] = [
  { userId: "ana", netCents: 2410 },
  { userId: "marc", netCents: -1205 },
  { userId: "julia", netCents: -705 },
  { userId: "pau", netCents: -500 },
];

export const previewShopCounts: Record<string, number> = {
  ana: 5,
  marc: 3,
  julia: 1,
  pau: 1,
};

export const previewPayments: Payment[] = [
  {
    id: "pay1",
    flat_id: previewFlat.id,
    from_user: "marc",
    to_user: "ana",
    amount_cents: 1840,
    note: null,
    created_by: "marc",
    created_at: daysAgo(9),
  },
  {
    id: "pay2",
    flat_id: previewFlat.id,
    from_user: "julia",
    to_user: "ana",
    amount_cents: 920,
    note: null,
    created_by: "julia",
    created_at: daysAgo(17),
  },
];

export const previewRun: ShoppingRun = {
  id: "run-preview",
  flat_id: previewFlat.id,
  shopper_id: "marc",
  store: "Lidl",
  note: null,
  announced_at: new Date(now - 3 * 60_000).toISOString(),
  closes_at: minsFromNow(12),
  ended_at: null,
  trip_id: null,
};

export const previewTrips: ShoppingTrip[] = [
  previewTrip,
  {
    ...previewTrip,
    id: "trip-2",
    store: "Lidl",
    purchased_at: daysAgo(5),
    receipt_total_cents: 2865,
    parsed_total_cents: 2865,
    status: "settled",
    shopper_id: "marc",
  },
  {
    ...previewTrip,
    id: "trip-3",
    store: "Carrefour",
    purchased_at: daysAgo(11),
    receipt_total_cents: 6142,
    parsed_total_cents: 6142,
    status: "settled",
    shopper_id: "ana",
  },
];

export const previewListNames = previewItems.map((i) => i.name);
