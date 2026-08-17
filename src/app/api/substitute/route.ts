import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { NextResponse, type NextRequest } from "next/server";
import { getFlatContext } from "@/lib/flat";
import { substitutionSchema } from "@/lib/substitution-schema";
import { DIET_GOAL_LABEL } from "@/lib/types";

export const maxDuration = 60;

const MODEL = process.env.SUBSTITUTE_MODEL ?? "claude-sonnet-5";

const SYSTEM = `Someone is standing in a Spanish supermarket. What they came for is not on the shelf. Tell them what to pick up instead.

They are shopping for a whole flat, so an alternative only counts if it works for every person listed.

Allergies are absolute. Never offer something containing an allergen, in any quantity, and never rely on a person spotting it. Where an allergen commonly hides in a processed product — wheat in soy sauce, gluten or celery in stock cubes, nuts in pesto, milk powder in dark chocolate — either avoid it or put the exact wording to check on the label in the caution field. Do not assume a brand is free of anything.

Stated exclusions (no meat, no gluten by choice, no lactose) are respected the same way in practice, but the caution field should be honest about which is which.

Diet goals are preferences, not rules. Mention them only where an option meaningfully helps or hurts one.

Give two to four options, best first. Prefer things actually stocked by Mercadona, Lidl, Carrefour or Dia, and everyday enough that a student flat would cook with them. If the honest answer is that nothing substitutes well, say so in the note rather than padding the list.

Be brief. They are holding a basket.`;

export async function POST(request: NextRequest) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json(
      { error: "Substitutions are not configured. Add ANTHROPIC_API_KEY." },
      { status: 501 },
    );
  }

  const context = await getFlatContext();
  if (!context) {
    return NextResponse.json({ error: "Join a flat first." }, { status: 403 });
  }

  const { item, reason } = (await request.json().catch(() => ({}))) as {
    item?: string;
    reason?: string;
  };

  if (!item?.trim()) {
    return NextResponse.json(
      { error: "Say what you were looking for." },
      { status: 400 },
    );
  }

  const people = context.members
    .map((member) => {
      const parts = [`- ${member.display_name}`];
      if (member.allergies.length > 0) {
        parts.push(`ALLERGIC TO: ${member.allergies.join(", ")}`);
      }
      if (member.excludes.length > 0) {
        parts.push(`does not eat: ${member.excludes.join(", ")}`);
      }
      if (member.diet_goal !== "none") {
        parts.push(`goal: ${DIET_GOAL_LABEL[member.diet_goal]}`);
      }
      return parts.join(" | ");
    })
    .join("\n");

  const prompt = [
    `Looking for: ${item.trim()}`,
    reason?.trim() ? `Problem: ${reason.trim()}` : "Problem: not on the shelf.",
    "",
    `Shopping for ${context.members.length} people:`,
    people,
  ].join("\n");

  try {
    const client = new Anthropic();
    const response = await client.messages.parse({
      model: MODEL,
      max_tokens: 4000,
      system: SYSTEM,
      output_config: {
        // Low effort: this is a lookup against known constraints, and the
        // person is standing in an aisle waiting for it.
        effort: "low",
        format: zodOutputFormat(substitutionSchema),
      },
      messages: [{ role: "user", content: prompt }],
    });

    if (response.stop_reason === "refusal" || !response.parsed_output) {
      return NextResponse.json(
        { error: "Could not come up with anything. Try naming it differently." },
        { status: 502 },
      );
    }

    return NextResponse.json(response.parsed_output);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not reach the model.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
