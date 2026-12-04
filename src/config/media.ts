/**
 * TEMPORARY EDITORIAL IMAGERY
 *
 * These are free-licence photographs from Unsplash (https://unsplash.com/license)
 * used as stand-ins until the client supplies original campaign and product
 * photography. None of them depict the client's actual products.
 *
 * Homepage imagery is editable in /admin/content; these values only seed it.
 * See docs/IMAGE-REPLACEMENT.md for sizes, crops and the replacement process.
 */

const unsplash = (id: string) => `https://images.unsplash.com/photo-${id}`;

export const media = {
  hero: {
    src: unsplash("1631831831430-8447cf883291"),
    alt: "Portrait of a woman wearing a soft blush head wrap",
    credit: "olufemi Tolowoetan / Unsplash",
  },
  editorialBanner: {
    src: unsplash("1777566131335-c9b37dcbcdbd"),
    alt: "Flowing champagne satin fabric catching warm light",
    credit: "Nataliya Melnychuk / Unsplash",
  },
  brandStory: {
    src: unsplash("1781184921114-cff561eb51c3"),
    alt: "Studio portrait of a woman in a sculptural head wrap against a dark backdrop",
    credit: "Bunting Kargbo / Unsplash",
  },
  collections: {
    satinBonnets: {
      src: unsplash("1681597107084-0d7f22e3225d"),
      alt: "Woman wearing a lustrous teal satin head wrap",
      credit: "Divine Effiong / Unsplash",
    },
    personalisedBonnets: {
      src: unsplash("1781184921203-f12a852b6b85"),
      alt: "Profile view of a sculptural head wrap",
      credit: "Unsplash",
    },
    oversizedBonnets: {
      src: unsplash("1793140546316-da84af104dd9"),
      alt: "Black and white portrait with a patterned head wrap",
      credit: "Unsplash",
    },
    bonnetsToGift: {
      src: unsplash("1761420570875-b449d17e09fa"),
      alt: "Portrait in a beaded head wrap",
      credit: "Unsplash",
    },
  },
  social: [
    { src: unsplash("1681597107084-0d7f22e3225d"), alt: "Woman wearing a lustrous teal satin head wrap" },
    { src: unsplash("1779282618089-440f8d031ca7"), alt: "Evening portrait with a sleek updo" },
    { src: unsplash("1619043518800-7f14be467dca"), alt: "Lustrous folds of white silk" },
    { src: unsplash("1606259457945-67dc66271ee6"), alt: "Soft folds of ivory satin" },
    { src: unsplash("1793140546316-da84af104dd9"), alt: "Black and white portrait with a patterned head wrap" },
    { src: unsplash("1761420570875-b449d17e09fa"), alt: "Portrait in a beaded head wrap and dark sunglasses" },
  ],
} as const;

/** Sample product imagery used only by the development seed. */
export const sampleProductImages = {
  bonnetTeal: unsplash("1681597107084-0d7f22e3225d"),
  bonnetBlush: unsplash("1631831831430-8447cf883291"),
  wrapStudio: unsplash("1781184921114-cff561eb51c3"),
  wrapStudioAlt: unsplash("1781184921203-f12a852b6b85"),
  wrapMono: unsplash("1793140546316-da84af104dd9"),
  wrapBeaded: unsplash("1761420570875-b449d17e09fa"),
  satinChampagne: unsplash("1777566131335-c9b37dcbcdbd"),
} as const;
