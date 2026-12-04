"use client";

import { useReducedMotion } from "motion/react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";

import type { ViewerApi, ViewerDesign, ViewerReport } from "./types";
import { useQuality, useWebGL, ViewerBoundary } from "./viewer-support";

// three.js only downloads once the section is close to the screen.
const BonnetCanvas = dynamic(() => import("./BonnetCanvas"), { ssr: false });

/** Start loading the 3D scene this far before it scrolls into view. */
const PRELOAD_MARGIN = "400px 0px";

/**
 * A slowly turning 3D bonnet for marketing sections (the homepage). No toolbar
 * and no scroll or touch capture: a mouse drag turns it, the page scrolls as usual.
 * `fallback` (the illustration) shows until the model is ready, and stays when
 * the device can't run 3D or the model fails.
 */
export function BonnetShowcase({ design, fallback, label, className }: { design: ViewerDesign; fallback: ReactNode; label: string; className?: string }) {
  const webgl = useWebGL();
  const quality = useQuality();
  const reducedMotion = Boolean(useReducedMotion());
  const container = useRef<HTMLDivElement>(null);
  const apiRef = useRef<ViewerApi | null>(null);
  const [near, setNear] = useState(false);
  const [onScreen, setOnScreen] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const node = container.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const preload = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) setNear(true);
    }, { rootMargin: PRELOAD_MARGIN });
    const visible = new IntersectionObserver(([entry]) => setOnScreen(Boolean(entry?.isIntersecting)));
    preload.observe(node);
    visible.observe(node);
    return () => {
      preload.disconnect();
      visible.disconnect();
    };
  }, []);

  const report = useCallback((facts: Partial<ViewerReport>) => {
    const node = container.current;
    if (!node) return;
    for (const [key, value] of Object.entries(facts)) {
      node.dataset[key] = Array.isArray(value) ? value.join(",") : String(value);
    }
    if (facts.status === "ready") setReady(true);
  }, []);

  const onError = useCallback(() => setFailed(true), []);

  const show3d = webgl === true && near && !failed;
  const status = webgl === false ? "unsupported" : failed ? "error" : ready ? "ready" : "loading";

  return (
    <div ref={container} className={cn("relative", className)} data-testid="bonnet-showcase" data-status={status}>
      {show3d ? (
        <div className={cn("absolute inset-0 cursor-grab transition-opacity duration-1000 ease-luxe active:cursor-grabbing", ready ? "opacity-100" : "opacity-0")}>
          <ViewerBoundary onError={onError} fallback={null}>
            <BonnetCanvas
              design={design}
              quality={quality}
              apiRef={apiRef}
              report={report}
              reducedMotion={reducedMotion}
              label={label}
              showcase={{ paused: !onScreen }}
            />
          </ViewerBoundary>
        </div>
      ) : null}
      <div
        aria-hidden={show3d && ready ? true : undefined}
        className={cn("pointer-events-none absolute inset-0 transition-opacity duration-1000 ease-luxe", show3d && ready ? "opacity-0" : "opacity-100")}
      >
        {fallback}
      </div>
    </div>
  );
}
