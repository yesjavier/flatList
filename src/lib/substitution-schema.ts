import { z } from "zod";

export const alternativeSchema = z.object({
  name: z
    .string()
    .describe("The substitute, named as you'd find it on a Spanish shelf."),
  why: z
    .string()
    .describe("One sentence on how it stands in for the original."),
  works_for_everyone: z
    .boolean()
    .describe(
      "true only if it is safe and acceptable for every flatmate listed, allergies included.",
    ),
  caution: z
    .string()
    .nullable()
    .describe(
      "Who it does not suit, or the label wording to check. null when there is genuinely nothing to flag.",
    ),
});

export const substitutionSchema = z.object({
  alternatives: z.array(alternativeSchema),
  note: z
    .string()
    .nullable()
    .describe("Anything else worth knowing while standing in the aisle."),
});

export type Substitutions = z.infer<typeof substitutionSchema>;
export type Alternative = z.infer<typeof alternativeSchema>;
