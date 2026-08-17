export type ItemPriority = "low" | "normal" | "high" | "urgent";
export type ItemStatus = "pending" | "bought" | "cancelled";
export type TripStatus = "draft" | "settled";
export type DietGoal =
  | "none"
  | "balanced"
  | "high_protein"
  | "low_carb"
  | "low_fat";

export const PRIORITY_ORDER: Record<ItemPriority, number> = {
  urgent: 0,
  high: 1,
  normal: 2,
  low: 3,
};

export const PRIORITY_LABEL: Record<ItemPriority, string> = {
  urgent: "Need it today",
  high: "Would really like it",
  normal: "Whenever",
  low: "Only if it's easy",
};

/** Short form for chips and dense rows. */
export const PRIORITY_SHORT: Record<ItemPriority, string> = {
  urgent: "Today",
  high: "Soon",
  normal: "Whenever",
  low: "If easy",
};

export const DIET_GOAL_LABEL: Record<DietGoal, string> = {
  none: "No particular goal",
  balanced: "Balanced",
  high_protein: "High protein",
  low_carb: "Low carb",
  low_fat: "Low fat",
};

export const UNITS = ["ud", "kg", "g", "l", "ml", "paq", "bote", "lata"] as const;
export type Unit = (typeof UNITS)[number];

export type Profile = {
  id: string;
  display_name: string;
  avatar_emoji: string;
  diet_goal: DietGoal;
  allergies: string[];
  excludes: string[];
  /** For Bizum. Optional — settling up works without it, just with more typing. */
  phone: string | null;
  created_at: string;
};

export type Flat = {
  id: string;
  name: string;
  invite_code: string;
  currency: string;
  country: string;
  created_by: string | null;
  created_at: string;
};

export type FlatMember = {
  flat_id: string;
  user_id: string;
  role: string;
  joined_at: string;
};

export type Item = {
  id: string;
  flat_id: string;
  requested_by: string;
  name: string;
  normalized_name: string;
  qty: number;
  unit: string;
  priority: ItemPriority;
  category: string | null;
  note: string | null;
  status: ItemStatus;
  bought_trip_id: string | null;
  /** Set when someone dismisses a "still need this?" nudge. */
  snoozed_until: string | null;
  created_at: string;
  updated_at: string;
};

export type ShoppingTrip = {
  id: string;
  flat_id: string;
  shopper_id: string;
  store: string | null;
  purchased_at: string;
  receipt_path: string | null;
  receipt_total_cents: number | null;
  parsed_total_cents: number;
  status: TripStatus;
  scanned_with: string | null;
  created_at: string;
};

export type ReceiptLine = {
  id: string;
  flat_id: string;
  trip_id: string;
  line_no: number;
  raw_text: string | null;
  name: string;
  normalized_name: string;
  qty: number;
  unit_price_cents: number | null;
  total_cents: number;
  matched_item_id: string | null;
  match_confidence: number | null;
  category: string | null;
  is_shared: boolean;
  /**
   * True when nobody on the list asked for this, so the app refuses to guess
   * who pays. The trip cannot settle while any line is still in this state.
   */
  needs_review: boolean;
  created_at: string;
};

export type ShoppingRun = {
  id: string;
  flat_id: string;
  shopper_id: string;
  store: string | null;
  note: string | null;
  announced_at: string;
  closes_at: string;
  ended_at: string | null;
  trip_id: string | null;
};

/** A product this flat rebuys, with how often, from `flat_staples`. */
export type Staple = {
  normalized_name: string;
  display_name: string;
  purchases: number;
  avg_interval_days: number;
  last_bought: string;
  days_since: number;
};

export type LineShare = {
  id: string;
  flat_id: string;
  line_id: string;
  user_id: string;
  amount_cents: number;
};

export type Payment = {
  id: string;
  flat_id: string;
  from_user: string;
  to_user: string;
  amount_cents: number;
  note: string | null;
  created_by: string | null;
  created_at: string;
};

export type PriceObservation = {
  id: string;
  flat_id: string;
  normalized_name: string;
  display_name: string;
  store: string | null;
  unit_price_cents: number;
  unit: string;
  trip_id: string | null;
  observed_at: string;
};

/** Supermarkets a flat in Spain is realistically walking to. */
export const STORES = [
  "Mercadona",
  "Lidl",
  "Carrefour",
  "Dia",
  "Alcampo",
  "Consum",
  "Aldi",
  "Eroski",
  "Otro",
] as const;
