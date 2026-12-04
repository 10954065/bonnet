"use client";

import { ArrowDown, ArrowUp, ImagePlus, Trash2 } from "lucide-react";
import Image from "next/image";
import { useRef, useState } from "react";

import { adminButtonGhost, adminInput } from "@/components/admin/ui";
import { IMAGE_HOSTS, isAllowedImageUrl } from "@/lib/admin/form";
import { uploadImage } from "@/lib/admin/upload-actions";

export interface ManagedImage {
  url: string;
  alt: string;
}

/** Ordered image list with uploads, alt text and reordering. The first image is the main one. */
export function ImageManager({
  images,
  onChange,
  defaultAlt,
  max = 12,
}: {
  images: ManagedImage[];
  onChange: (images: ManagedImage[]) => void;
  defaultAlt: string;
  max?: number;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [linkUrl, setLinkUrl] = useState("");

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setBusy(true);
    setError(null);
    let next = [...images];
    for (const file of Array.from(files).slice(0, Math.max(0, max - next.length))) {
      const form = new FormData();
      form.set("file", file);
      const result = await uploadImage(form).catch(() => ({ ok: false as const, error: "Upload failed. Please try again." }));
      if (result.ok) {
        next = [...next, { url: result.url, alt: defaultAlt }];
        onChange(next);
      } else {
        setError(result.error);
        break;
      }
    }
    setBusy(false);
    if (fileRef.current) fileRef.current.value = "";
  }

  function move(index: number, delta: number) {
    const target = index + delta;
    if (target < 0 || target >= images.length) return;
    const next = [...images];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  }

  function addLink() {
    const url = linkUrl.trim();
    if (!isAllowedImageUrl(url)) {
      setError(`Image links must be https:// links from ${IMAGE_HOSTS.join(" or ")}. Other images: download and upload them instead.`);
      return;
    }
    setError(null);
    onChange([...images, { url, alt: defaultAlt }]);
    setLinkUrl("");
  }

  return (
    <div className="space-y-4">
      {images.length > 0 ? (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {images.map((image, index) => (
            <li key={`${image.url}-${index}`} className="border border-line bg-white/60">
              <div className="relative aspect-[4/5] bg-sand">
                <Image src={image.url} alt="" fill sizes="240px" className="object-cover" />
                {index === 0 ? <span className="absolute left-2 top-2 bg-night px-2 py-0.5 text-[0.6rem] uppercase tracking-[0.14em] text-cream">Main</span> : null}
              </div>
              <div className="space-y-2 p-2.5">
                <input
                  value={image.alt}
                  onChange={(event) => onChange(images.map((entry, i) => (i === index ? { ...entry, alt: event.target.value } : entry)))}
                  aria-label={`Description of image ${index + 1}`}
                  placeholder="Describe the image"
                  className={`${adminInput} h-9 text-xs`}
                />
                <div className="flex justify-between">
                  <div className="flex gap-1">
                    <button type="button" onClick={() => move(index, -1)} disabled={index === 0} aria-label="Move earlier" className="flex size-8 items-center justify-center border border-line disabled:opacity-30">
                      <ArrowUp size={14} aria-hidden="true" />
                    </button>
                    <button type="button" onClick={() => move(index, 1)} disabled={index === images.length - 1} aria-label="Move later" className="flex size-8 items-center justify-center border border-line disabled:opacity-30">
                      <ArrowDown size={14} aria-hidden="true" />
                    </button>
                  </div>
                  <button type="button" onClick={() => onChange(images.filter((_, i) => i !== index))} aria-label="Remove image" className="flex size-8 items-center justify-center border border-line text-danger">
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">No images yet. The first image is used on product cards and in search results.</p>
      )}

      {images.length < max ? (
        <div className="flex flex-col gap-3 sm:flex-row">
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple hidden onChange={(event) => void handleFiles(event.target.files)} />
          <button type="button" onClick={() => fileRef.current?.click()} disabled={busy} className={adminButtonGhost}>
            <ImagePlus size={15} aria-hidden="true" /> {busy ? "Uploading…" : "Upload images"}
          </button>
          <div className="flex flex-1 gap-2">
            <input value={linkUrl} onChange={(event) => setLinkUrl(event.target.value)} placeholder="…or paste an https:// image link" aria-label="Image link" className={adminInput} />
            <button type="button" onClick={addLink} className={adminButtonGhost} disabled={!linkUrl.trim()}>
              Add
            </button>
          </div>
        </div>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : null}
      <p className="text-xs text-muted">JPEG, PNG, WebP or AVIF up to 5 MB. Portrait images (4:5) look best.</p>
    </div>
  );
}
