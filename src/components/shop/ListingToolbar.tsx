"use client";

import { ChevronDown, SlidersHorizontal, X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState, useTransition } from "react";

import { EASE_LUXE } from "@/components/motion/Reveal";
import { Button } from "@/components/ui/Button";
import { buildListQuery } from "@/lib/catalog/params";
import { SORT_OPTIONS, type ColorOption, type ProductListParams, type SortKey } from "@/lib/catalog/types";
import { cn } from "@/lib/utils";

type Query = Omit<ProductListParams, "category" | "collection" | "segment">;

interface ListingToolbarProps {
  basePath: string;
  query: Query;
  total: number;
  facets: { colors: ColorOption[]; priceRange: { min: number; max: number } };
}

export function ListingToolbar({ basePath, query, total, facets }: ListingToolbarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [isNavigating, startTransition] = useTransition();

  const navigate = (next: Query) => {
    startTransition(() => {
      router.push(`${basePath}${buildListQuery({ ...next, page: undefined })}`, { scroll: false });
    });
  };

  const activeCount =
    (query.colors?.length ?? 0) + (query.minPrice !== undefined || query.maxPrice !== undefined ? 1 : 0) + (query.inStockOnly ? 1 : 0);

  return (
    <>
      <div
        className={cn(
          "flex items-center justify-between gap-4 border-y border-line py-3 transition-opacity",
          isNavigating && "opacity-60",
        )}
        data-pathname={pathname}
      >
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="eyebrow flex h-10 items-center gap-2.5"
          aria-haspopup="dialog"
        >
          <SlidersHorizontal size={15} strokeWidth={1.4} aria-hidden="true" />
          Filter{activeCount > 0 ? ` (${activeCount})` : ""}
        </button>
        <p className="hidden text-xs uppercase tracking-[0.18em] text-muted sm:block">
          {total} {total === 1 ? "piece" : "pieces"}
        </p>
        <label className="relative flex items-center gap-2">
          <span className="eyebrow hidden text-muted sm:inline">Sort</span>
          <select
            value={query.sort ?? "featured"}
            onChange={(event) => navigate({ ...query, sort: event.target.value as SortKey })}
            className="eyebrow h-10 cursor-pointer appearance-none bg-transparent pr-6 text-right outline-none"
            aria-label="Sort products"
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <ChevronDown size={14} strokeWidth={1.4} aria-hidden="true" className="pointer-events-none absolute right-0" />
        </label>
      </div>

      <FilterDrawer
        open={open}
        onClose={() => setOpen(false)}
        query={query}
        facets={facets}
        onApply={(next) => {
          setOpen(false);
          navigate(next);
        }}
      />
    </>
  );
}

interface FilterDrawerProps {
  open: boolean;
  onClose: () => void;
  query: Query;
  facets: ListingToolbarProps["facets"];
  onApply: (query: Query) => void;
}

function FilterDrawer({ open, onClose, query, facets, onApply }: FilterDrawerProps) {
  const [colors, setColors] = useState<string[]>(query.colors ?? []);
  const [min, setMin] = useState(query.minPrice?.toString() ?? "");
  const [max, setMax] = useState(query.maxPrice?.toString() ?? "");
  const [inStock, setInStock] = useState(Boolean(query.inStockOnly));
  const [lastQuery, setLastQuery] = useState(query);

  // Re-sync the draft when the applied filters change (e.g. a chip was removed).
  if (lastQuery !== query) {
    setLastQuery(query);
    setColors(query.colors ?? []);
    setMin(query.minPrice?.toString() ?? "");
    setMax(query.maxPrice?.toString() ?? "");
    setInStock(Boolean(query.inStockOnly));
  }

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  const toNumber = (value: string) => (value.trim() === "" ? undefined : Math.max(0, Math.round(Number(value))));

  return (
    <AnimatePresence>
      {open ? (
        <>
          <motion.div
            key="filter-backdrop"
            aria-hidden="true"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[80] bg-night/40"
          />
          <motion.aside
            key="filter-panel"
            role="dialog"
            aria-modal="true"
            aria-label="Filter products"
            initial={{ x: "-100%" }}
            animate={{ x: 0 }}
            exit={{ x: "-100%" }}
            transition={{ duration: 0.6, ease: EASE_LUXE }}
            className="fixed inset-y-0 left-0 z-[81] flex w-full max-w-[420px] flex-col bg-ivory text-espresso"
          >
            <div className="flex h-16 shrink-0 items-center justify-between border-b border-line px-6">
              <h2 className="font-serif text-2xl">Filter</h2>
              <button type="button" onClick={onClose} aria-label="Close filters" className="-mr-2 flex size-11 items-center justify-center">
                <X size={22} strokeWidth={1.25} aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 space-y-10 overflow-y-auto px-6 py-8">
              <fieldset>
                <legend className="eyebrow mb-4">Price (GH₵)</legend>
                <div className="flex items-center gap-3">
                  <label className="flex-1">
                    <span className="sr-only">Minimum price</span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      placeholder={`${facets.priceRange.min}`}
                      value={min}
                      onChange={(event) => setMin(event.target.value)}
                      className="h-12 w-full border border-espresso/25 bg-transparent px-4 text-sm outline-none focus:border-espresso"
                    />
                  </label>
                  <span aria-hidden="true" className="text-muted">
                    –
                  </span>
                  <label className="flex-1">
                    <span className="sr-only">Maximum price</span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      placeholder={`${facets.priceRange.max}`}
                      value={max}
                      onChange={(event) => setMax(event.target.value)}
                      className="h-12 w-full border border-espresso/25 bg-transparent px-4 text-sm outline-none focus:border-espresso"
                    />
                  </label>
                </div>
              </fieldset>

              {facets.colors.length > 0 ? (
                <fieldset>
                  <legend className="eyebrow mb-4">Colour</legend>
                  <ul className="grid grid-cols-2 gap-x-4 gap-y-3">
                    {facets.colors.map((color) => {
                      const checked = colors.includes(color.name);
                      return (
                        <li key={color.name}>
                          <label className="flex cursor-pointer items-center gap-3 text-sm">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setColors((current) =>
                                  checked ? current.filter((value) => value !== color.name) : [...current, color.name],
                                )
                              }
                              className="peer sr-only"
                            />
                            <span
                              aria-hidden="true"
                              className="size-5 rounded-full border border-espresso/20 ring-espresso ring-offset-2 ring-offset-ivory peer-checked:ring-1 peer-focus-visible:ring-1"
                              style={{ backgroundColor: color.hex ?? "transparent" }}
                            />
                            {color.name}
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                </fieldset>
              ) : null}

              <fieldset>
                <legend className="eyebrow mb-4">Availability</legend>
                <label className="flex cursor-pointer items-center gap-3 text-sm">
                  <input type="checkbox" checked={inStock} onChange={(event) => setInStock(event.target.checked)} className="size-4 accent-espresso" />
                  In stock only
                </label>
              </fieldset>
            </div>

            <div className="grid shrink-0 grid-cols-2 gap-3 border-t border-line p-6">
              <Button
                variant="outline"
                onClick={() => onApply({ q: query.q, sort: query.sort })}
              >
                Clear all
              </Button>
              <Button
                onClick={() =>
                  onApply({
                    ...query,
                    colors: colors.length > 0 ? colors : undefined,
                    minPrice: toNumber(min),
                    maxPrice: toNumber(max),
                    inStockOnly: inStock || undefined,
                  })
                }
              >
                Apply
              </Button>
            </div>
          </motion.aside>
        </>
      ) : null}
    </AnimatePresence>
  );
}
