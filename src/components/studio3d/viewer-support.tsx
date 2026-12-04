"use client";

import { Component, useSyncExternalStore, type ReactNode } from "react";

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

/** True/false once known in the browser; null while rendering on the server. */
export function useWebGL(): boolean | null {
  return useSyncExternalStore(subscribeNever, detectWebGL, () => null);
}

/** Phones and low-memory devices get a lighter mesh. */
function detectQuality(): "high" | "low" {
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  return coarse || memory < 4 || window.innerWidth < 768 ? "low" : "high";
}
export function useQuality(): "high" | "low" {
  return useSyncExternalStore(subscribeNever, detectQuality, () => "low");
}

/** Catches a crashed 3D scene so the page around it keeps working. */
export class ViewerBoundary extends Component<{ onError: () => void; fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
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
