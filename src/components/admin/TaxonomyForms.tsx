"use client";

import { useActionState, useState } from "react";

import { ImageManager } from "@/components/admin/ImageManager";
import { AdminField, FormNotice, adminButton, adminButtonDanger, adminInput, adminTextarea } from "@/components/admin/ui";
import { IDLE } from "@/lib/admin/form";
import { deleteTaxonomy, saveCategory, saveCollection } from "@/lib/admin/catalogue-actions";
import { slugify } from "@/lib/utils";

export interface TaxonomyValues {
  id?: string;
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  sortOrder: number;
  isActive: boolean;
  seoTitle: string;
  seoDescription: string;
  parentId?: string;
  tagline?: string;
  isFeatured?: boolean;
}

export function TaxonomyForm({
  kind,
  initial,
  parents = [],
}: {
  kind: "category" | "collection";
  initial: TaxonomyValues;
  parents?: { id: string; name: string }[];
}) {
  const [state, action, pending] = useActionState(kind === "category" ? saveCategory : saveCollection, IDLE);
  const [deleteState, deleteAction, deleting] = useActionState(deleteTaxonomy, IDLE);
  const [name, setName] = useState(initial.name);
  const [slug, setSlug] = useState(initial.slug);
  const [image, setImage] = useState(initial.imageUrl);
  const error = (key: string) => (state.status === "error" ? state.fieldErrors?.[key] : undefined);
  const prefix = initial.id ?? `new-${kind}`;

  return (
    <div className="space-y-4">
      <form action={action} className="space-y-4">
        <FormNotice state={state} />
        {initial.id ? <input type="hidden" name="id" value={initial.id} /> : null}
        <input type="hidden" name="imageUrl" value={image} />
        <div className="grid gap-4 sm:grid-cols-2">
          <AdminField label="Name" htmlFor={`${prefix}-name`} error={error("name")}>
            <input
              id={`${prefix}-name`}
              name="name"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                if (!initial.id) setSlug(slugify(event.target.value));
              }}
              className={adminInput}
            />
          </AdminField>
          <AdminField label="Web address" htmlFor={`${prefix}-slug`} error={error("slug")} hint={`/${kind === "category" ? "shop/category" : "collections"}/${slug || "…"}`}>
            <input id={`${prefix}-slug`} name="slug" value={slug} onChange={(event) => setSlug(event.target.value)} className={adminInput} />
          </AdminField>
        </div>
        {kind === "collection" ? (
          <AdminField label="Tagline" htmlFor={`${prefix}-tagline`} error={error("tagline")}>
            <input id={`${prefix}-tagline`} name="tagline" defaultValue={initial.tagline ?? ""} className={adminInput} />
          </AdminField>
        ) : (
          <AdminField label="Parent category" htmlFor={`${prefix}-parent`}>
            <select id={`${prefix}-parent`} name="parentId" defaultValue={initial.parentId ?? ""} className={adminInput}>
              <option value="">None (top level)</option>
              {parents
                .filter((parent) => parent.id !== initial.id)
                .map((parent) => (
                  <option key={parent.id} value={parent.id}>
                    {parent.name}
                  </option>
                ))}
            </select>
          </AdminField>
        )}
        <AdminField label="Description" htmlFor={`${prefix}-description`} error={error("description")}>
          <textarea id={`${prefix}-description`} name="description" defaultValue={initial.description} className={`${adminTextarea} min-h-20`} />
        </AdminField>
        <div>
          <p className="mb-1.5 text-[0.7rem] font-medium uppercase tracking-[0.14em] text-espresso/75">Image</p>
          <ImageManager images={image ? [{ url: image, alt: name }] : []} onChange={(images) => setImage(images[0]?.url ?? "")} defaultAlt={name} max={1} />
          {error("imageUrl") ? <p className="mt-1 text-xs text-danger">{error("imageUrl")}</p> : null}
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <AdminField label="Sort order" htmlFor={`${prefix}-sort`} error={error("sortOrder")}>
            <input id={`${prefix}-sort`} name="sortOrder" defaultValue={String(initial.sortOrder)} inputMode="numeric" className={adminInput} />
          </AdminField>
          <label className="flex items-center gap-2.5 pt-6 text-sm">
            <input type="checkbox" name="isActive" defaultChecked={initial.isActive} className="size-4 accent-espresso" /> Visible in the shop
          </label>
          {kind === "collection" ? (
            <label className="flex items-center gap-2.5 pt-6 text-sm">
              <input type="checkbox" name="isFeatured" defaultChecked={initial.isFeatured} className="size-4 accent-espresso" /> Featured
            </label>
          ) : null}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <AdminField label="SEO title" htmlFor={`${prefix}-seoTitle`}>
            <input id={`${prefix}-seoTitle`} name="seoTitle" defaultValue={initial.seoTitle} maxLength={70} className={adminInput} />
          </AdminField>
          <AdminField label="SEO description" htmlFor={`${prefix}-seoDescription`}>
            <input id={`${prefix}-seoDescription`} name="seoDescription" defaultValue={initial.seoDescription} maxLength={170} className={adminInput} />
          </AdminField>
        </div>
        <button type="submit" className={adminButton} disabled={pending}>
          {pending ? "Saving…" : initial.id ? "Save" : `Create ${kind}`}
        </button>
      </form>
      {initial.id ? (
        <form
          action={deleteAction}
          onSubmit={(event) => {
            if (!window.confirm(`Delete this ${kind}?`)) event.preventDefault();
          }}
          className="space-y-3 border-t border-line pt-4"
        >
          <FormNotice state={deleteState} />
          <input type="hidden" name="kind" value={kind} />
          <input type="hidden" name="id" value={initial.id} />
          <button type="submit" className={adminButtonDanger} disabled={deleting}>
            {deleting ? "Deleting…" : `Delete ${kind}`}
          </button>
        </form>
      ) : null}
    </div>
  );
}
