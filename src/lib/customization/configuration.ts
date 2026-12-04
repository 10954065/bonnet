import { z } from "zod";

import { constructionSchema, type Construction } from "./construction";
import { OPTION_KINDS, patternDataSchema, type ResolvedChoice } from "./options";

/**
 * The complete design as ordered: stored inside OrderItem.personalization so
 * the bonnet can be re-drawn exactly as it was bought, even if the product's
 * options, prices or model change later. Client-safe parsing helpers.
 */

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);

export const storedConfigurationSchema = z.object({
  /** Stable identifier of this exact design, e.g. CFG-7K2M9-QXA4D. */
  id: z.string().regex(/^CFG-[0-9A-Z]{5}-[0-9A-Z]{5}$/),
  choices: z
    .array(z.object({ kind: z.enum(OPTION_KINDS), code: z.string().max(40), label: z.string().max(120), pricePesewas: z.number().int().min(0) }))
    .max(12),
  headCircumferenceCm: z.number().min(30).max(80),
  construction: constructionSchema,
  modelUrl: z.string().max(1000).nullable(),
  liningHex: hex.nullable(),
  pattern: patternDataSchema.extend({ inkHex: hex.nullable() }).nullable(),
});
export type StoredConfiguration = z.infer<typeof storedConfigurationSchema>;

/** Reads the configuration from a stored personalisation snapshot — null for older or standard items. */
export function parseStoredConfiguration(personalization: unknown): StoredConfiguration | null {
  if (typeof personalization !== "object" || personalization === null || !("configuration" in personalization)) return null;
  const parsed = storedConfigurationSchema.safeParse((personalization as { configuration: unknown }).configuration);
  return parsed.success ? parsed.data : null;
}

export interface ConfigurationSnapshotInput {
  id: string;
  choices: ResolvedChoice[];
  headCircumferenceCm: number;
  construction: Construction;
  modelUrl: string | null;
  liningHex: string | null;
  pattern: StoredConfiguration["pattern"];
}

export function buildConfigurationSnapshot(input: ConfigurationSnapshotInput): StoredConfiguration {
  return storedConfigurationSchema.parse(input);
}
