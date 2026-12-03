"use client";

import { ChevronLeft, ChevronRight, X, ZoomIn } from "lucide-react";
import Image from "next/image";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";

import { EASE_LUXE } from "@/components/motion/Reveal";
import type { ImageData } from "@/lib/catalog/types";
import { cn } from "@/lib/utils";

/**
 * Product gallery.
 * Desktop: thumbnail rail, hover-to-zoom main image. Mobile: swipeable
 * scroll-snap carousel. Any image opens a full-screen lightbox.
 */
export function ProductGallery({ images, productName }: { images: ImageData[]; productName: string }) {
  const [active, setActive] = useState(0);
  const [lightbox, setLightbox] = useState(false);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const count = images.length;

  const go = useCallback((index: number) => setActive(((index % count) + count) % count), [count]);

  useEffect(() => {
    if (!lightbox) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setLightbox(false);
      if (event.key === "ArrowRight") go(active + 1);
      if (event.key === "ArrowLeft") go(active - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [lightbox, active, go]);

  if (count === 0) {
    return <div className="aspect-[4/5] bg-sand" aria-hidden="true" />;
  }

  const onMove = (event: MouseEvent<HTMLButtonElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setZoom({ x: ((event.clientX - rect.left) / rect.width) * 100, y: ((event.clientY - rect.top) / rect.height) * 100 });
  };

  const onScroll = () => {
    const track = trackRef.current;
    if (!track) return;
    const index = Math.round(track.scrollLeft / track.clientWidth);
    if (index !== active) setActive(index);
  };

  return (
    <div>
      {/* Mobile carousel */}
      <div className="relative lg:hidden">
        <div ref={trackRef} onScroll={onScroll} className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto">
          {images.map((image, index) => (
            <button
              key={`${image.url}-${index}`}
              type="button"
              onClick={() => {
                setActive(index);
                setLightbox(true);
              }}
              className="relative aspect-[4/5] w-full shrink-0 snap-center bg-sand"
              aria-label={`View image ${index + 1} of ${count} full screen`}
            >
              <Image
                src={image.url}
                alt={image.alt || productName}
                fill
                sizes="100vw"
                preload={index === 0}
                loading={index === 0 ? "eager" : "lazy"}
                className="object-cover"
              />
            </button>
          ))}
        </div>
        {count > 1 ? (
          <div className="absolute inset-x-0 bottom-4 flex justify-center gap-1.5" aria-hidden="true">
            {images.map((image, index) => (
              <span key={`dot-${image.url}-${index}`} className={cn("h-px w-6 transition-colors", index === active ? "bg-espresso" : "bg-espresso/25")} />
            ))}
          </div>
        ) : null}
      </div>

      {/* Desktop gallery */}
      <div className="hidden gap-5 lg:grid lg:grid-cols-[84px_1fr]">
        <ul className="flex flex-col gap-3" aria-label="Product images">
          {images.map((image, index) => (
            <li key={`thumb-${image.url}-${index}`}>
              <button
                type="button"
                onClick={() => setActive(index)}
                aria-label={`Show image ${index + 1}`}
                aria-current={index === active}
                className={cn(
                  "relative block aspect-[4/5] w-full overflow-hidden bg-sand transition-opacity",
                  index === active ? "opacity-100 ring-1 ring-espresso ring-offset-2 ring-offset-ivory" : "opacity-60 hover:opacity-100",
                )}
              >
                <Image src={image.url} alt="" fill sizes="84px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>

        <button
          type="button"
          onMouseMove={onMove}
          onMouseLeave={() => setZoom(null)}
          onClick={() => setLightbox(true)}
          aria-label="Open full-screen image"
          className="group relative aspect-[4/5] w-full cursor-zoom-in overflow-hidden bg-sand"
        >
          <AnimatePresence initial={false} mode="popLayout">
            <motion.div
              key={active}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.6, ease: EASE_LUXE }}
              className="absolute inset-0"
            >
              <Image
                src={images[active].url}
                alt={images[active].alt || productName}
                fill
                sizes="(min-width: 1024px) 52vw, 100vw"
                quality={85}
                preload={active === 0}
                className="object-cover transition-transform duration-300 ease-out"
                style={zoom ? { transform: "scale(1.9)", transformOrigin: `${zoom.x}% ${zoom.y}%` } : { transform: "scale(1)" }}
              />
            </motion.div>
          </AnimatePresence>
          <span className="pointer-events-none absolute bottom-4 right-4 flex size-10 items-center justify-center rounded-full bg-ivory/90 opacity-0 transition-opacity group-hover:opacity-100">
            <ZoomIn size={16} strokeWidth={1.4} aria-hidden="true" />
          </span>
        </button>
      </div>

      <AnimatePresence>
        {lightbox ? (
          <motion.div
            key="lightbox"
            role="dialog"
            aria-modal="true"
            aria-label={`${productName} images`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
            className="fixed inset-0 z-[95] flex items-center justify-center bg-night/95"
          >
            <button
              type="button"
              onClick={() => setLightbox(false)}
              aria-label="Close"
              className="absolute right-4 top-4 z-10 flex size-12 items-center justify-center text-cream"
              autoFocus
            >
              <X size={26} strokeWidth={1.25} aria-hidden="true" />
            </button>
            <div className="relative h-[86svh] w-[92vw] max-w-5xl">
              <Image src={images[active].url} alt={images[active].alt || productName} fill sizes="92vw" quality={85} className="object-contain" />
            </div>
            {count > 1 ? (
              <>
                <button
                  type="button"
                  onClick={() => go(active - 1)}
                  aria-label="Previous image"
                  className="absolute left-2 top-1/2 flex size-12 -translate-y-1/2 items-center justify-center text-cream lg:left-8"
                >
                  <ChevronLeft size={30} strokeWidth={1} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => go(active + 1)}
                  aria-label="Next image"
                  className="absolute right-2 top-1/2 flex size-12 -translate-y-1/2 items-center justify-center text-cream lg:right-8"
                >
                  <ChevronRight size={30} strokeWidth={1} aria-hidden="true" />
                </button>
                <p className="absolute bottom-6 left-1/2 -translate-x-1/2 text-xs tracking-[0.2em] text-cream/70">
                  {active + 1} / {count}
                </p>
              </>
            ) : null}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
