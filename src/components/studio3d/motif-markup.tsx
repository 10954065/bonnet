import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";

import { MotifShape } from "@/components/personalize/motifs";
import type { MotifId } from "@/lib/personalization/options";

const cache = new Map<string, string>();

/**
 * SVG markup of a motif, rendered from the same component the 2D preview
 * uses so the embroidered motif matches it exactly.
 */
export function motifMarkup(motif: Exclude<MotifId, "none">, fill: string, detail: string): string {
  const key = `${motif}|${fill}|${detail}`;
  const cached = cache.get(key);
  if (cached) return cached;
  const host = document.createElement("div");
  const root = createRoot(host);
  flushSync(() =>
    root.render(
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="256" height="256">
        <MotifShape motif={motif} fill={fill} detail={detail} />
      </svg>,
    ),
  );
  const markup = host.innerHTML;
  root.unmount();
  cache.set(key, markup);
  return markup;
}
