"use client";

import { useReducedMotion } from "motion/react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

import { cn } from "@/lib/utils";

import type { ViewerApi, ViewerDesign, ViewerReport } from "./types";
import { useQuality, useWebGL, ViewerBoundary } from "./viewer-support";

// three.js downloads in the background once the page has settled (see useLoadEarly).
const BonnetCanvas = dynamic(() => import("./BonnetCanvas"), { ssr: false });

/** If the browser hasn't loaded the scene in the background, start this far before it scrolls into view. */
const PRELOAD_MARGIN = "1200px 0px";
/** Longest wait for an idle moment after the page loads before loading the 3D scene anyway. */
const IDLE_TIMEOUT_MS = 2500;

/** Visitors who asked to save data only download three.js when they approach the section. */
function savesData() {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return Boolean(connection?.saveData);
}

/**
 * Starts loading the 3D scene once the page has loaded and the browser is idle,
 * so it's ready by the time someone scrolls down to it.
 */
function useLoadEarly(enabled: boolean, start: () => void) {
  useEffect(() => {
    if (!enabled || savesData()) return;
    let idle: number | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => {
      if (typeof window.requestIdleCallback === "function") idle = window.requestIdleCallback(start, { timeout: IDLE_TIMEOUT_MS });
      else timer = setTimeout(start, IDLE_TIMEOUT_MS);
    };
    if (document.readyState === "complete") schedule();
    else window.addEventListener("load", schedule, { once: true });
    return () => {
      window.removeEventListener("load", schedule);
      if (idle !== undefined) window.cancelIdleCallback(idle);
      if (timer) clearTimeout(timer);
    };
  }, [enabled, start]);
}

/**
 * A gently swaying 3D bonnet for marketing sections (the homepage). No toolbar
 * and no scroll or touch capture: a mouse drag turns it, the page scrolls as usual.
 * It loads in the background and draws its first frame before it is seen; until
 * then a quiet "preparing" note shows. `fallback` (the illustration) is only for
 * devices that can't run 3D, or if the model fails.
 */
export function BonnetShowcase({ design, fallback, label, className }: { design: ViewerDesign; fallback: ReactNode; label: string; className?: string }) {
  const webgl = useWebGL();
  const quality = useQuality();
  const reducedMotion = Boolean(useReducedMotion());
  const container = useRef<HTMLDivElement>(null);
  const apiRef = useRef<ViewerApi | null>(null);
  const [load, setLoad] = useState(false);
  const [onScreen, setOnScreen] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  const startLoading = useCallback(() => setLoad(true), []);
  useLoadEarly(webgl === true && !load, startLoading);

  useEffect(() => {
    const node = container.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const preload = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) setLoad(true);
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

  const show3d = webgl === true && load && !failed;
  const showFallback = webgl === false || failed;
  const status = webgl === false ? "unsupported" : failed ? "error" : ready ? "ready" : "loading";

  return (
    <div ref={container} className={cn("relative", className)} data-testid="bonnet-showcase" data-status={status}>
      {show3d ? (
        <div className={cn("absolute inset-0 cursor-grab transition-opacity duration-500 ease-luxe active:cursor-grabbing", ready ? "opacity-100" : "opacity-0")}>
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
      {showFallback ? <div className="pointer-events-none absolute inset-0">{fallback}</div> : null}
      {!showFallback && !ready ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center" role="status" data-testid="showcase-loading">
          <span className="text-[0.68rem] uppercase tracking-[0.18em] text-cream/45 motion-safe:animate-pulse">Preparing your bonnet…</span>
        </div>
      ) : null}
    </div>
  );
}
