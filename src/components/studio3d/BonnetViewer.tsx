"use client";

import { useGLTF, useProgress } from "@react-three/drei";
import { Minus, Plus, RotateCcw, RotateCw, Undo2 } from "lucide-react";
import { useReducedMotion } from "motion/react";
import dynamic from "next/dynamic";
import { Component, useCallback, useRef, useState, useSyncExternalStore, type MutableRefObject, type ReactNode } from "react";

import { cn } from "@/lib/utils";

import type { ViewerApi, ViewerDesign, ViewerReport, ViewName } from "./types";

// three.js only downloads when a viewer is actually on screen.
const BonnetCanvas = dynamic(() => import("./BonnetCanvas"), { ssr: false });

const VIEWS: { id: ViewName; label: string }[] = [
  { id: "front", label: "Front" },
  { id: "side", label: "Side" },
  { id: "back", label: "Back" },
  { id: "top", label: "Top" },
  { id: "inside", label: "Inside" },
];

let webglSupport: boolean | null = null;
function detectWebGL(): boolean {
  if (webglSupport !== null) return webglSupport;
  try {
    const canvas = document.createElement("canvas");
    webglSupport = Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
  } catch {
    webglSupport = false;
  }
  return webglSupport;
}
const subscribeNever = () => () => {};
function useWebGL(): boolean | null {
  return useSyncExternalStore(subscribeNever, detectWebGL, () => null);
}

/** Phones and low-memory devices get a lighter mesh. */
function detectQuality(): "high" | "low" {
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  return coarse || memory < 4 || window.innerWidth < 768 ? "low" : "high";
}
function useQuality(): "high" | "low" {
  return useSyncExternalStore(subscribeNever, detectQuality, () => "low");
}

class ViewerBoundary extends Component<{ onError: () => void; fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function ToolButton({ label, onClick, children, pressed }: { label: string; onClick: () => void; children: ReactNode; pressed?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      className={cn(
        "flex h-9 min-w-9 shrink-0 items-center justify-center px-2 text-[0.66rem] sm:px-2.5 sm:text-[0.68rem] uppercase tracking-[0.14em] text-espresso/80 transition-colors hover:bg-espresso/8 hover:text-espresso focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold-deep",
        pressed && "bg-espresso text-cream hover:bg-espresso hover:text-cream",
      )}
    >
      {children}
    </button>
  );
}

/**
 * The interactive 3D bonnet with its toolbar, loading and error states.
 * Without WebGL (or if the model fails to load) it shows `fallback`
 * instead and says why.
 */
export function BonnetViewer({
  design,
  fallback,
  label,
  className,
  apiRef: externalApi,
  notice,
}: {
  design: ViewerDesign;
  /** Shown when 3D can't run on this device. */
  fallback: ReactNode;
  label: string;
  className?: string;
  apiRef?: MutableRefObject<ViewerApi | null>;
  /** Small note in the corner (e.g. "Reference model"). */
  notice?: ReactNode;
}) {
  const webgl = useWebGL();
  const quality = useQuality();
  const reducedMotion = Boolean(useReducedMotion());
  const container = useRef<HTMLDivElement>(null);
  const ownApi = useRef<ViewerApi | null>(null);
  const apiRef = externalApi ?? ownApi;
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [view, setView] = useState<ViewName | "custom">("custom");
  const [ready, setReady] = useState(false);
  const { active, progress } = useProgress();

  const report = useCallback((facts: Partial<ViewerReport>) => {
    const node = container.current;
    if (!node) return;
    for (const [key, value] of Object.entries(facts)) {
      node.dataset[key] = Array.isArray(value) ? value.join(",") : String(value);
    }
    if (facts.status === "ready") setReady(true);
    if (facts.view) setView(facts.view);
  }, []);

  const onError = useCallback(() => {
    setFailed(true);
    if (container.current) container.current.dataset.status = "error";
  }, []);

  const retry = () => {
    if (design.modelUrl) useGLTF.clear(design.modelUrl);
    setFailed(false);
    setReady(false);
    setAttempt((value) => value + 1);
  };

  if (webgl === false) {
    return (
      <div className={cn("relative", className)} data-testid="bonnet-viewer" data-status="unsupported">
        {fallback}
        <p className="absolute inset-x-0 bottom-3 px-4 text-center text-xs text-muted">
          3D preview isn&apos;t available on this device, so here&apos;s an illustration of your design.
        </p>
      </div>
    );
  }

  const errorState = (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center">
      <div className="w-full max-w-sm opacity-90">{fallback}</div>
      <p className="max-w-xs text-sm text-muted">
        The 3D model couldn&apos;t load. You can keep designing — this illustration updates as you choose.
      </p>
      <button type="button" onClick={retry} className="text-xs uppercase tracking-[0.16em] underline underline-offset-4">
        Try again
      </button>
    </div>
  );

  return (
    <div
      ref={container}
      className={cn("relative flex flex-col select-none", className)}
      data-testid="bonnet-viewer"
      data-status={failed ? "error" : "loading"}
      data-construction={design.construction.style}
    >
      <div className="relative min-h-0 flex-1 touch-none">
        {failed ? (
          errorState
        ) : webgl === null ? null : (
          <ViewerBoundary key={attempt} onError={onError} fallback={errorState}>
            <BonnetCanvas design={design} quality={quality} apiRef={apiRef} report={report} reducedMotion={reducedMotion} label={label} />
          </ViewerBoundary>
        )}

        {!failed && (!ready || active) ? (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center" role="status" aria-live="polite">
            <span className="bg-ivory/85 px-4 py-2 text-xs uppercase tracking-[0.16em] text-muted backdrop-blur-sm" data-testid="viewer-loading">
              {active && progress > 0 && progress < 100 ? `Loading 3D model… ${Math.round(progress)}%` : "Preparing your bonnet…"}
            </span>
          </div>
        ) : null}

        {notice ? <div className="pointer-events-none absolute left-3 top-3 max-w-[70%]">{notice}</div> : null}
        {!failed ? (
          <p className="pointer-events-none absolute inset-x-0 bottom-2 hidden text-center text-[0.68rem] text-muted sm:block" aria-hidden="true">
            Drag to turn · scroll or pinch to zoom
          </p>
        ) : null}
      </div>

      {!failed ? (
        <div className="relative flex justify-center border-t border-line/70 bg-ivory/70 px-2 py-1.5">
          <div className="flex max-w-full items-center overflow-x-auto" role="toolbar" aria-label="3D view controls">
            {VIEWS.map((entry) => (
              <ToolButton key={entry.id} label={`${entry.label} view`} pressed={view === entry.id} onClick={() => apiRef.current?.setView(entry.id)}>
                {entry.label}
              </ToolButton>
            ))}
            <span className="mx-1 h-5 w-px bg-line" aria-hidden="true" />
            <span className="hidden sm:contents">
              <ToolButton label="Turn left" onClick={() => apiRef.current?.rotate(-1)}>
                <RotateCcw size={15} aria-hidden="true" />
              </ToolButton>
              <ToolButton label="Turn right" onClick={() => apiRef.current?.rotate(1)}>
                <RotateCw size={15} aria-hidden="true" />
              </ToolButton>
            </span>
            <ToolButton label="Zoom out" onClick={() => apiRef.current?.zoom(-1)}>
              <Minus size={15} aria-hidden="true" />
            </ToolButton>
            <ToolButton label="Zoom in" onClick={() => apiRef.current?.zoom(1)}>
              <Plus size={15} aria-hidden="true" />
            </ToolButton>
            <ToolButton label="Reset view" onClick={() => apiRef.current?.reset()}>
              <Undo2 size={15} aria-hidden="true" />
            </ToolButton>
          </div>
        </div>
      ) : null}
    </div>
  );
}
