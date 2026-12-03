import { z } from "zod";

import { GHANA_REGIONS } from "@/config/store";

/** Normalises Ghanaian phone numbers to +233XXXXXXXXX. Accepts 0XX…, 233XX… and +233XX…. */
export function normalizeGhanaPhone(input: string): string | null {
  const digits = input.replace(/[\s\-()]/g, "");
  const match = /^(?:\+?233|0)([235]\d{8})$/.exec(digits);
  return match ? `+233${match[1]}` : null;
}

const name = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `Please enter your ${label}.`)
    .max(60, `${label[0].toUpperCase()}${label.slice(1)} is too long.`);

export const contactSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254)
    .pipe(z.email("Please enter a valid email address.")),
  firstName: name("first name"),
  lastName: name("last name"),
  phone: z
    .string()
    .trim()
    .transform((value, context) => {
      const normalized = normalizeGhanaPhone(value);
      if (!normalized) {
        context.addIssue({ code: "custom", message: "Please enter a valid Ghanaian phone number, e.g. 024 123 4567." });
        return z.NEVER;
      }
      return normalized;
    }),
});

export const deliverySchema = z
  .object({
    deliveryMethod: z.enum(["DELIVERY", "PICKUP"], { error: "Please choose a delivery option." }),
    region: z.string().trim().optional(),
    city: z.string().trim().max(80).optional(),
    addressLine: z.string().trim().max(200).optional(),
    instructions: z.string().trim().max(300).optional(),
  })
  .superRefine((value, context) => {
    if (value.deliveryMethod !== "DELIVERY") return;
    if (!value.region || !(GHANA_REGIONS as readonly string[]).includes(value.region)) {
      context.addIssue({ code: "custom", path: ["region"], message: "Please choose your region." });
    }
    if (!value.city || value.city.length < 2) {
      context.addIssue({ code: "custom", path: ["city"], message: "Please enter your town or city." });
    }
    if (!value.addressLine || value.addressLine.length < 5) {
      context.addIssue({ code: "custom", path: ["addressLine"], message: "Please enter your delivery address or GhanaPost GPS." });
    }
  });

export const checkoutSchema = z.object({
  contact: contactSchema,
  delivery: deliverySchema,
  idempotencyKey: z.uuid(),
  saveAddress: z.boolean().optional(),
});

export type CheckoutInput = z.input<typeof checkoutSchema>;
export type CheckoutData = z.output<typeof checkoutSchema>;
export type ContactInput = z.input<typeof contactSchema>;
export type DeliveryInput = z.input<typeof deliverySchema>;

/** Flattens Zod issues into { "contact.email": "message" } for inline form errors. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".");
    if (!result[key]) result[key] = issue.message;
  }
  return result;
}
