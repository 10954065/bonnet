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
    hairAccessories: {
      src: unsplash("1744177762258-c98418b7a4eb"),
      alt: "Gold hair claw resting on natural linen",
      credit: "saronita / Unsplash",
    },
    silkEssentials: {
      src: unsplash("1606259457945-67dc66271ee6"),
      alt: "Soft folds of ivory satin",
      credit: "Susan Wilkinson / Unsplash",
    },
    beautyRituals: {
      src: unsplash("1687435703153-88f6bc0cdcff"),
      alt: "Blush eye mask beside a cup of tea",
      credit: "Skinby DrG / Unsplash",
    },
  },
  social: [
    { src: unsplash("1777795530508-005312461d00"), alt: "Satin scrunchies styled with fresh fruit" },
    { src: unsplash("1779282618089-440f8d031ca7"), alt: "Evening portrait with a sleek updo" },
    { src: unsplash("1619043518800-7f14be467dca"), alt: "Lustrous folds of white silk" },
    { src: unsplash("1744177762256-e2594b4894b6"), alt: "Gold hair claw on ivory" },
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
  scrunchiesStill: unsplash("1777795530508-005312461d00"),
  scrunchiesStillAlt: unsplash("1777795530529-57a18bb4e99f"),
  scrunchiePair: unsplash("1671272981038-970ceaa8edb6"),
  scrunchieTable: unsplash("1671272980311-9055ae800653"),
  satinCream: unsplash("1606259457945-67dc66271ee6"),
  satinChampagne: unsplash("1777566131335-c9b37dcbcdbd"),
  silkWhite: unsplash("1619043518800-7f14be467dca"),
  bedLinen: unsplash("1698746043955-42b03ddedfcb"),
  pillow: unsplash("1629949008790-ca50382f7f98"),
  clawGold: unsplash("1744177762258-c98418b7a4eb"),
  clawGoldAlt: unsplash("1744177762256-e2594b4894b6"),
  combClips: unsplash("1774301844178-c9ce96b76d92"),
  eyeMask: unsplash("1687435703153-88f6bc0cdcff"),
  fabricWood: unsplash("1594734415578-00fc9540929b"),
  beigeFolds: unsplash("1770457732642-505ffd11c062"),
} as const;
