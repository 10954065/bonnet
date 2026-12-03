"use client";

import { Minus, Plus } from "lucide-react";

import { cn } from "@/lib/utils";

interface QuantityStepperProps {
  value: number;
  min?: number;
  max: number;
  onChange: (value: number) => void;
  disabled?: boolean;
  label: string;
  size?: "sm" | "md";
}

export function QuantityStepper({ value, min = 1, max, onChange, disabled, label, size = "md" }: QuantityStepperProps) {
  const box = size === "sm" ? "h-9" : "h-12";
  const button = size === "sm" ? "w-9" : "w-12";
  return (
    <div role="group" aria-label={label} className={cn("inline-flex items-center border border-espresso/25", box)}>
      <button
        type="button"
        onClick={() => onChange(value - 1)}
        disabled={disabled || value <= min}
        aria-label="Decrease quantity"
        className={cn("flex h-full items-center justify-center transition-colors hover:bg-champagne disabled:opacity-35", button)}
      >
        <Minus size={14} strokeWidth={1.5} aria-hidden="true" />
      </button>
      <output aria-live="polite" className="min-w-8 text-center text-sm tabular-nums">
        {value}
      </output>
      <button
        type="button"
        onClick={() => onChange(value + 1)}
        disabled={disabled || value >= max}
        aria-label="Increase quantity"
        className={cn("flex h-full items-center justify-center transition-colors hover:bg-champagne disabled:opacity-35", button)}
      >
        <Plus size={14} strokeWidth={1.5} aria-hidden="true" />
      </button>
    </div>
  );
}
