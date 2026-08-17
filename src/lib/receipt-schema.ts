import { z } from "zod";

/**
 * Shape Claude returns when reading a ticket.
 *
 * Deliberately free of numeric range constraints: structured outputs does not
 * support `minimum`/`maximum`, and the SDK would have to strip them anyway.
 * Range checking happens after parsing, where a bad value can be reported
 * against a specific line instead of failing the whole scan.
 */

export const CATEGORIES = [
  "produce",
  "dairy",
  "meat_fish",
  "bakery",
  "pantry",
  "frozen",
  "drinks",
  "household",
  "personal_care",
  "other",
] as const;

export const receiptLineSchema = z.object({
  raw_text: z
    .string()
    .describe("The line exactly as printed, abbreviations and all."),
  name: z
    .string()
    .describe(
      "The product in readable Spanish, abbreviations expanded. 'L.ENT PASCUAL 1L' becomes 'Leche entera Pascual 1L'.",
    ),
  qty: z
    .number()
    .describe("Units, or the weight when sold by weight. 1 when not printed."),
  unit: z
    .enum(["ud", "kg", "g", "l", "ml", "paq", "bote", "lata"])
    .describe("Unit for qty. Use 'ud' for anything sold by the piece."),
  unit_price_cents: z
    .number()
    .nullable()
    .describe("Price per unit in cents, or null when the ticket omits it."),
  total_cents: z
    .number()
    .describe(
      "What this line adds to the bill, in cents. Negative for discounts and refunds.",
    ),
  category: z.enum(CATEGORIES),
  matched_item_id: z
    .string()
    .nullable()
    .describe(
      "id of the requested item this line fulfils, copied exactly from the list given to you. null when it matches nothing.",
    ),
  match_confidence: z
    .number()
    .describe("How sure the match is, 0 to 1. Use 0 when matched_item_id is null."),
});

export const receiptSchema = z.object({
  store: z
    .string()
    .nullable()
    .describe("Supermarket name, e.g. Mercadona, Lidl, Carrefour, Dia."),
  purchased_at: z
    .string()
    .nullable()
    .describe("Date on the ticket as YYYY-MM-DD, or null if unreadable."),
  total_cents: z
    .number()
    .nullable()
    .describe("The TOTAL printed on the ticket, in cents."),
  lines: z.array(receiptLineSchema),
  legibility: z
    .enum(["clear", "partial", "poor"])
    .describe(
      "clear: every line readable. partial: some lines guessed. poor: much of the ticket is unreadable.",
    ),
  notes: z
    .string()
    .nullable()
    .describe("Anything the person reviewing this should check by hand."),
});

export type ParsedReceipt = z.infer<typeof receiptSchema>;
export type ParsedReceiptLine = z.infer<typeof receiptLineSchema>;
