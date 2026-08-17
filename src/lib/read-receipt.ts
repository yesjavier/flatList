import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { receiptSchema, type ParsedReceipt } from "./receipt-schema";

/**
 * Reading a supermarket ticket.
 *
 * Sonnet 5 does the work: it is the first Sonnet-tier model with
 * high-resolution vision, which is what faded thermal print needs, and at
 * roughly two cents a ticket. Opus 5 is held back for the receipts Sonnet
 * says it struggled with — see `needsSecondOpinion` — so the expensive model
 * only runs when it will actually change the answer.
 */

const FAST_MODEL = process.env.RECEIPT_MODEL ?? "claude-sonnet-5";
const CAREFUL_MODEL = process.env.RECEIPT_MODEL_FALLBACK ?? "claude-opus-5";

export type PendingItem = {
  id: string;
  name: string;
  qty: number;
  unit: string;
  requestedBy: string;
};

const SYSTEM = `You read Spanish supermarket tickets and turn them into structured line items.

How these tickets are printed:
- Prices use a comma as the decimal separator. "3,49" is three euros forty-nine, which is 349 cents.
- Product names are abbreviated and truncated to the printer width: "L.ENT PASCUAL" is "Leche entera Pascual", "PLAT.CANARIAS" is "Plátano de Canarias". Expand them.
- Items sold by weight print as a weight line then a price: "0,532 kg x 2,45 EUR/kg". The qty is the weight, the unit is kg.
- Discounts, coupons and container deposits print as negative amounts. Keep them as lines with a negative total_cents.
- Some tickets print quantity in a leading column: "2 AGUA 1,5L 0,90" means two units.

Do not include as lines: the TOTAL, subtotals, the IVA/tax breakdown table, payment method, change given, loyalty card details, addresses, or the shop's footer text. Those belong in total_cents or nowhere.

Every total_cents is an integer number of cents. Never return euros as a decimal.

You are also given the flat's outstanding shopping list. For each line, decide whether it fulfils one of those requests and copy that item's id into matched_item_id. Match on the product, not the wording: "LECHE ENT 1L" fulfils a request for "leche". Do not match a request to more than one line. When nothing fits, use null and a confidence of 0.

Be honest in the legibility field. If part of the ticket is creased, cut off, or too faint to read, say "partial" or "poor" and note what you could not make out. A flagged uncertainty gets checked by a person; a confident guess becomes a wrong charge.`;

function buildPrompt(items: PendingItem[]): string {
  if (items.length === 0) {
    return "The flat's list is empty, so every matched_item_id should be null. Read the ticket below.";
  }
  const list = items
    .map(
      (i) =>
        `- id=${i.id} | ${i.name}${i.qty !== 1 || i.unit !== "ud" ? ` (${i.qty} ${i.unit})` : ""}`,
    )
    .join("\n");
  return `The flat's outstanding list:\n${list}\n\nRead the ticket below and match its lines against that list.`;
}

/**
 * Worth spending Opus on when the cheap pass admits it struggled, returned
 * nothing, or produced lines that do not add up to the printed total.
 */
export function needsSecondOpinion(receipt: ParsedReceipt): boolean {
  if (receipt.legibility === "poor") return true;
  if (receipt.lines.length === 0) return true;

  if (receipt.total_cents != null && receipt.total_cents > 0) {
    const summed = receipt.lines.reduce((s, l) => s + l.total_cents, 0);
    const drift = Math.abs(summed - receipt.total_cents);
    // More than 2% adrift, or over a euro out, means a line was misread.
    if (drift > Math.max(100, receipt.total_cents * 0.02)) return true;
  }

  return false;
}

export type ReadResult = {
  receipt: ParsedReceipt;
  model: string;
  escalated: boolean;
};

async function runModel(
  client: Anthropic,
  model: string,
  imageBase64: string,
  mediaType: "image/jpeg" | "image/png" | "image/webp",
  items: PendingItem[],
): Promise<ParsedReceipt> {
  const response = await client.messages.parse({
    model,
    max_tokens: 8000,
    system: SYSTEM,
    output_config: {
      effort: "medium",
      format: zodOutputFormat(receiptSchema),
    },
    messages: [
      {
        role: "user",
        content: [
          {
            type: "image",
            source: { type: "base64", media_type: mediaType, data: imageBase64 },
          },
          { type: "text", text: buildPrompt(items) },
        ],
      },
    ],
  });

  if (response.stop_reason === "refusal") {
    throw new Error("The model declined to read this image.");
  }
  if (!response.parsed_output) {
    throw new Error("Could not read a receipt out of that photo.");
  }
  return response.parsed_output;
}

export async function readReceipt(
  imageBase64: string,
  mediaType: "image/jpeg" | "image/png" | "image/webp",
  items: PendingItem[],
): Promise<ReadResult> {
  const client = new Anthropic();

  const first = await runModel(client, FAST_MODEL, imageBase64, mediaType, items);
  if (!needsSecondOpinion(first)) {
    return { receipt: first, model: FAST_MODEL, escalated: false };
  }

  try {
    const second = await runModel(
      client,
      CAREFUL_MODEL,
      imageBase64,
      mediaType,
      items,
    );
    return { receipt: second, model: CAREFUL_MODEL, escalated: true };
  } catch {
    // The careful pass is an improvement, not a requirement. If it fails we
    // still have a usable draft — the review screen is where a human fixes it.
    return { receipt: first, model: FAST_MODEL, escalated: false };
  }
}
