/**
 * Brand identity — the single place to rebrand the store.
 *
 * Replace the values below with the client's real brand. Runtime-editable
 * values (contact details, social links, announcement copy, logo) are seeded
 * from here into the `StoreSettings` table and can then be changed by the
 * client from /admin/settings without a deploy.
 *
 * Colours are mirrored as CSS custom properties in `src/app/globals.css`
 * (the `--color-*` tokens). Update both when changing the palette.
 */
export const brand = {
  name: "AURA",
  shortName: "AURA",
  descriptor: "Luxury Hair & Beauty Rituals",
  tagline: "Your beauty. Your ritual. Your softness.",
  description:
    "Thoughtfully curated satin bonnets, silk essentials and hair accessories for your hair, your beauty and your everyday rituals.",
  legalName: "AURA Beauty",
  /** Optional logo image. When null, the typographic wordmark is used. */
  logoUrl: null as string | null,
  locale: "en-GH",
  country: "GH",

  colors: {
    ivory: "#F8F5F0",
    champagne: "#EDE3D5",
    espresso: "#261C18",
    taupe: "#8A786A",
    gold: "#B89B72",
    night: "#211916",
    cream: "#F8F4ED",
    line: "#E7DED3",
  },

  contact: {
    email: "hello@aura-rituals.com",
    phone: "+233 20 000 0000",
    /** International format without "+" or spaces, used for wa.me links. */
    whatsapp: "233200000000",
    address: "Accra, Ghana",
  },

  social: {
    instagram: "https://instagram.com/",
    tiktok: "https://tiktok.com/",
    facebook: null as string | null,
  },

  announcements: [
    "Your everyday hair ritual, reimagined",
    "Complimentary delivery on qualifying orders",
  ],

  /** Credit for the agency that built the site. Set to null to hide. */
  builtBy: "Sunleon Router Enterprise" as string | null,
} as const;

export type Brand = typeof brand;
