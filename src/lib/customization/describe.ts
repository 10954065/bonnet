import { describePersonalization, parseStoredPersonalization } from "@/lib/personalization/options";

import { parseStoredConfiguration } from "./configuration";
import { describeChoices } from "./options";

/**
 * Everything a customer chose for one ordered piece, as label/value rows:
 * the embroidery plus any studio options, and the design's ID. Used by the
 * order pages, the production queue and order emails.
 */
export function describeOrderedDesign(stored: unknown): { rows: { label: string; value: string }[]; configurationId: string | null } | null {
  const personalization = parseStoredPersonalization(stored);
  if (!personalization) return null;
  const configuration = parseStoredConfiguration(stored);
  return {
    rows: [...describePersonalization(personalization), ...(configuration ? describeChoices(configuration.choices) : [])],
    configurationId: configuration?.id ?? null,
  };
}
