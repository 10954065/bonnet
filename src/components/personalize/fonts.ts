import { Great_Vibes, Kaushan_Script } from "next/font/google";

import type { LetteringFontId } from "@/lib/personalization/options";

/**
 * Lettering faces for the personalisation preview. Not preloaded: they only
 * download on pages that actually render a bonnet preview.
 */
const signature = Great_Vibes({ weight: "400", subsets: ["latin", "latin-ext"], variable: "--font-signature", display: "swap", preload: false });
const brush = Kaushan_Script({ weight: "400", subsets: ["latin", "latin-ext"], variable: "--font-brush", display: "swap", preload: false });

export const letteringFontVariables = `${signature.variable} ${brush.variable}`;

export interface LetteringStyle {
  fontFamily: string;
  /** Size in preview units before fitting to the band. */
  fontSize: number;
  fontWeight: number;
  letterSpacing: string;
  uppercase: boolean;
}

export const LETTERING_STYLES: Record<LetteringFontId, LetteringStyle> = {
  signature: { fontFamily: "var(--font-signature), cursive", fontSize: 94, fontWeight: 400, letterSpacing: "0", uppercase: false },
  brush: { fontFamily: "var(--font-brush), cursive", fontSize: 72, fontWeight: 400, letterSpacing: "0.01em", uppercase: false },
  classic: { fontFamily: "var(--font-serif)", fontSize: 54, fontWeight: 600, letterSpacing: "0.14em", uppercase: true },
  modern: { fontFamily: "var(--font-sans)", fontSize: 42, fontWeight: 700, letterSpacing: "0.26em", uppercase: true },
};
