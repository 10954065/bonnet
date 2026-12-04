"use client";

import { Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState, type ReactNode } from "react";

import { ImageManager, type ManagedImage } from "@/components/admin/ImageManager";
import { AdminField, FormNotice, Panel, adminButton, adminButtonDanger, adminInput, adminTextarea } from "@/components/admin/ui";
import { storeConfig } from "@/config/store";
import { IDLE } from "@/lib/admin/form";
import { deleteProduct, saveProduct } from "@/lib/admin/product-actions";
import { slugify } from "@/lib/utils";

export interface VariantRow {
  id?: string;
  name: string;
  sku: string;
  color: string;
  colorHex: string;
  size: string;
  price: string;
  stock: string;
  isActive: boolean;
}

export interface ProductFormValues {
  id?: string;
  name: string;
  slug: string;
  sku: string;
  shortDescription: string;
  description: string;
  details: string;
  careInstructions: string;
  price: string;
  compareAtPrice: string;
  status: "DRAFT" | "ACTIVE" | "ARCHIVED";
  badge: string;
  categoryId: string;
  collectionIds: string[];
  isFeatured: boolean;
  isBestseller: boolean;
  isPersonalizable: boolean;
  personalizationFee: string;
  tags: string;
  seoTitle: string;
  seoDescription: string;
  variants: VariantRow[];
  images: ManagedImage[];
}

const BADGES = [
  { value: "", label: "No badge" },
  { value: "BESTSELLER", label: "Bestseller" },
  { value: "NEW_ARRIVAL", label: "New" },
  { value: "LIMITED_EDITION", label: "Limited edition" },
  { value: "SALE", label: "Sale" },
];

function Section({ title, children, description }: { title: string; description?: string; children: ReactNode }) {
  return (
    <Panel title={title}>
      {description ? <p className="-mt-1 mb-5 text-xs text-muted">{description}</p> : null}
      <div className="space-y-5">{children}</div>
    </Panel>
  );
}

export function ProductForm({
  initial,
  categories,
  collections,
}: {
  initial: ProductFormValues;
  categories: { id: string; label: string }[];
  collections: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [state, action, pending] = useActionState(saveProduct, IDLE);
  const [deleteState, deleteAction, deleting] = useActionState(deleteProduct, IDLE);
  const [name, setName] = useState(initial.name);
  const [slug, setSlug] = useState(initial.slug);
  const [slugTouched, setSlugTouched] = useState(Boolean(initial.id));
  const [sku, setSku] = useState(initial.sku);
  const [variants, setVariants] = useState<VariantRow[]>(initial.variants);
  const [images, setImages] = useState<ManagedImage[]>(initial.images);
  const [personalizable, setPersonalizable] = useState(initial.isPersonalizable);

  const error = (key: string) => (state.status === "error" ? state.fieldErrors?.[key] : undefined);
  const variantError = state.status === "error" ? Object.entries(state.fieldErrors ?? {}).find(([key]) => key.startsWith("variants"))?.[1] : undefined;
  const imageError = state.status === "error" ? Object.entries(state.fieldErrors ?? {}).find(([key]) => key.startsWith("images"))?.[1] : undefined;

  useEffect(() => {
    if (state.status === "success" && state.redirectTo) router.push(state.redirectTo);
  }, [state, router]);
  useEffect(() => {
    if (deleteState.status === "success" && deleteState.redirectTo) router.push(deleteState.redirectTo);
  }, [deleteState, router]);

  function updateVariant(index: number, patch: Partial<VariantRow>) {
    setVariants((rows) => rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }

  function addVariant() {
    setVariants((rows) => [
      ...rows,
      { name: "", sku: `${sku || "SKU"}-${String(rows.length + 1).padStart(2, "0")}`, color: "", colorHex: "", size: "", price: "", stock: "0", isActive: true },
    ]);
  }

  return (
    <div className="space-y-6">
      <form action={action} className="space-y-6">
        {initial.id ? <input type="hidden" name="id" value={initial.id} /> : null}
        <input type="hidden" name="variants" value={JSON.stringify(variants)} />
        <input type="hidden" name="images" value={JSON.stringify(images)} />
        <FormNotice state={state} />

        <div className="grid gap-6 xl:grid-cols-3">
          <div className="min-w-0 space-y-6 xl:col-span-2">
            <Section title="Basics">
              <AdminField label="Name" htmlFor="name" error={error("name")}>
                <input
                  id="name"
                  name="name"
                  value={name}
                  onChange={(event) => {
                    setName(event.target.value);
                    if (!slugTouched) setSlug(slugify(event.target.value));
                  }}
                  className={adminInput}
                  required
                />
              </AdminField>
              <div className="grid gap-5 sm:grid-cols-2">
                <AdminField label="Web address" htmlFor="slug" error={error("slug")} hint={`/products/${slug || "…"}`}>
                  <input
                    id="slug"
                    name="slug"
                    value={slug}
                    onChange={(event) => {
                      setSlugTouched(true);
                      setSlug(event.target.value);
                    }}
                    className={adminInput}
                  />
                </AdminField>
                <AdminField label="Product SKU" htmlFor="sku" error={error("sku")}>
                  <input id="sku" name="sku" value={sku} onChange={(event) => setSku(event.target.value.toUpperCase())} className={adminInput} />
                </AdminField>
              </div>
              <AdminField label="Short description" htmlFor="shortDescription" error={error("shortDescription")} hint="One line, shown under the name.">
                <input id="shortDescription" name="shortDescription" defaultValue={initial.shortDescription} className={adminInput} />
              </AdminField>
              <AdminField label="Description" htmlFor="description" error={error("description")}>
                <textarea id="description" name="description" defaultValue={initial.description} className={`${adminTextarea} min-h-36`} />
              </AdminField>
              <div className="grid gap-5 sm:grid-cols-2">
                <AdminField label="Details" htmlFor="details" error={error("details")} hint="One per line — shown as a list.">
                  <textarea id="details" name="details" defaultValue={initial.details} className={adminTextarea} />
                </AdminField>
                <AdminField label="Care" htmlFor="careInstructions" error={error("careInstructions")}>
                  <textarea id="careInstructions" name="careInstructions" defaultValue={initial.careInstructions} className={adminTextarea} />
                </AdminField>
              </div>
            </Section>

            <Section title="Images" description="Drag-free ordering: use the arrows. The first image is the main one.">
              <ImageManager images={images} onChange={setImages} defaultAlt={name} />
              {imageError ? <p className="text-sm text-danger">{imageError}</p> : null}
            </Section>

            <Section title="Options & stock" description="Each colour or size is an option with its own stock. Leave price empty to use the product price.">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[860px] text-sm">
                  <thead className="text-left text-[0.66rem] uppercase tracking-[0.12em] text-muted">
                    <tr>
                      <th className="pb-2 pr-2 font-medium">Name</th>
                      <th className="pb-2 pr-2 font-medium">SKU</th>
                      <th className="pb-2 pr-2 font-medium">Colour</th>
                      <th className="pb-2 pr-2 font-medium">Size</th>
                      <th className="pb-2 pr-2 font-medium">Price (GH₵)</th>
                      <th className="pb-2 pr-2 font-medium">Stock</th>
                      <th className="pb-2 pr-2 font-medium">On sale</th>
                      <th className="pb-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {variants.map((row, index) => (
                      <tr key={row.id ?? `new-${index}`} className="align-top">
                        <td className="py-1.5 pr-2">
                          <input value={row.name} onChange={(event) => updateVariant(index, { name: event.target.value })} aria-label={`Option ${index + 1} name`} placeholder="Royal Blue" className={`${adminInput} h-10`} />
                        </td>
                        <td className="py-1.5 pr-2">
                          <input value={row.sku} onChange={(event) => updateVariant(index, { sku: event.target.value.toUpperCase() })} aria-label={`Option ${index + 1} SKU`} className={`${adminInput} h-10 w-40`} />
                        </td>
                        <td className="py-1.5 pr-2">
                          <div className="flex gap-1.5">
                            <input
                              type="color"
                              value={/^#[0-9a-fA-F]{6}$/.test(row.colorHex) ? row.colorHex : "#c9a9a6"}
                              onChange={(event) => updateVariant(index, { colorHex: event.target.value.toUpperCase() })}
                              aria-label={`Option ${index + 1} swatch colour`}
                              className="h-10 w-10 cursor-pointer border border-espresso/20 bg-white p-0.5"
                            />
                            <input value={row.color} onChange={(event) => updateVariant(index, { color: event.target.value })} aria-label={`Option ${index + 1} colour name`} placeholder="Colour" className={`${adminInput} h-10 w-28`} />
                          </div>
                        </td>
                        <td className="py-1.5 pr-2">
                          <input value={row.size} onChange={(event) => updateVariant(index, { size: event.target.value })} aria-label={`Option ${index + 1} size`} placeholder="—" className={`${adminInput} h-10 w-20`} />
                        </td>
                        <td className="py-1.5 pr-2">
                          <input value={row.price} onChange={(event) => updateVariant(index, { price: event.target.value })} inputMode="decimal" aria-label={`Option ${index + 1} price`} placeholder="Default" className={`${adminInput} h-10 w-24`} />
                        </td>
                        <td className="py-1.5 pr-2">
                          <input value={row.stock} onChange={(event) => updateVariant(index, { stock: event.target.value })} inputMode="numeric" aria-label={`Option ${index + 1} stock`} className={`${adminInput} h-10 w-20`} />
                        </td>
                        <td className="py-1.5 pr-2 text-center">
                          <input type="checkbox" checked={row.isActive} onChange={(event) => updateVariant(index, { isActive: event.target.checked })} aria-label={`Option ${index + 1} on sale`} className="mt-3 size-4 accent-espresso" />
                        </td>
                        <td className="py-1.5">
                          <button
                            type="button"
                            onClick={() => setVariants((rows) => rows.filter((_, i) => i !== index))}
                            disabled={variants.length === 1}
                            aria-label={`Remove option ${index + 1}`}
                            className="flex size-10 items-center justify-center border border-line text-danger disabled:opacity-30"
                          >
                            <Trash2 size={14} aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {variantError ? <p className="text-sm text-danger">{variantError}</p> : null}
              <button type="button" onClick={addVariant} className="inline-flex items-center gap-2 text-sm text-espresso hover:text-gold-deep">
                <Plus size={15} aria-hidden="true" /> Add an option
              </button>
            </Section>

            <Section title="Search engines" description="Optional — defaults to the name and short description.">
              <AdminField label="SEO title" htmlFor="seoTitle" error={error("seoTitle")}>
                <input id="seoTitle" name="seoTitle" defaultValue={initial.seoTitle} maxLength={70} className={adminInput} />
              </AdminField>
              <AdminField label="SEO description" htmlFor="seoDescription" error={error("seoDescription")}>
                <textarea id="seoDescription" name="seoDescription" defaultValue={initial.seoDescription} maxLength={170} className={`${adminTextarea} min-h-20`} />
              </AdminField>
            </Section>
          </div>

          <div className="min-w-0 space-y-6">
            <Section title="Visibility">
              <AdminField label="Status" htmlFor="status" error={error("status")} hint="Only active products appear in the shop.">
                <select id="status" name="status" defaultValue={initial.status} className={adminInput}>
                  <option value="DRAFT">Draft</option>
                  <option value="ACTIVE">Active</option>
                  <option value="ARCHIVED">Archived</option>
                </select>
              </AdminField>
              <AdminField label="Badge" htmlFor="badge">
                <select id="badge" name="badge" defaultValue={initial.badge} className={adminInput}>
                  {BADGES.map((badge) => (
                    <option key={badge.value} value={badge.value}>
                      {badge.label}
                    </option>
                  ))}
                </select>
              </AdminField>
              <label className="flex items-center gap-2.5 text-sm">
                <input type="checkbox" name="isFeatured" defaultChecked={initial.isFeatured} className="size-4 accent-espresso" /> Featured
              </label>
              <label className="flex items-center gap-2.5 text-sm">
                <input type="checkbox" name="isBestseller" defaultChecked={initial.isBestseller} className="size-4 accent-espresso" /> Bestseller
              </label>
            </Section>

            <Section title="Price">
              <AdminField label="Price (GH₵)" htmlFor="price" error={error("price")}>
                <input id="price" name="price" defaultValue={initial.price} inputMode="decimal" className={adminInput} />
              </AdminField>
              <AdminField label="Compare-at price" htmlFor="compareAtPrice" error={error("compareAtPrice")} hint="Shows the original price struck through.">
                <input id="compareAtPrice" name="compareAtPrice" defaultValue={initial.compareAtPrice} inputMode="decimal" className={adminInput} />
              </AdminField>
            </Section>

            <Section title="Personalisation">
              <label className="flex items-start gap-2.5 text-sm">
                <input type="checkbox" name="isPersonalizable" checked={personalizable} onChange={(event) => setPersonalizable(event.target.checked)} className="mt-0.5 size-4 accent-espresso" />
                Offer this in the personalisation studio (customers add a name)
              </label>
              {personalizable ? (
                <AdminField label="Name fee (GH₵)" htmlFor="personalizationFee" error={error("personalizationFee")} hint={`Leave empty for the default GH₵${storeConfig.personalization.defaultFee}. Use 0 for free.`}>
                  <input id="personalizationFee" name="personalizationFee" defaultValue={initial.personalizationFee} inputMode="decimal" className={adminInput} />
                </AdminField>
              ) : (
                <input type="hidden" name="personalizationFee" value={initial.personalizationFee} />
              )}
            </Section>

            <Section title="Organisation">
              <AdminField label="Category" htmlFor="categoryId">
                <select id="categoryId" name="categoryId" defaultValue={initial.categoryId} className={adminInput}>
                  <option value="">No category</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.label}
                    </option>
                  ))}
                </select>
              </AdminField>
              <fieldset>
                <legend className="mb-2 text-[0.7rem] font-medium uppercase tracking-[0.14em] text-espresso/75">Collections</legend>
                <div className="space-y-1.5">
                  {collections.map((collection) => (
                    <label key={collection.id} className="flex items-center gap-2.5 text-sm">
                      <input type="checkbox" name="collectionIds" value={collection.id} defaultChecked={initial.collectionIds.includes(collection.id)} className="size-4 accent-espresso" />
                      {collection.name}
                    </label>
                  ))}
                </div>
              </fieldset>
              <AdminField label="Tags" htmlFor="tags" hint="Comma separated — used by search.">
                <input id="tags" name="tags" defaultValue={initial.tags} className={adminInput} />
              </AdminField>
            </Section>
          </div>
        </div>

        <div className="sticky bottom-0 z-10 -mx-4 flex items-center justify-end gap-3 border-t border-line bg-ivory/95 px-4 py-4 backdrop-blur sm:-mx-8 sm:px-8 lg:-mx-12 lg:px-12">
          <button type="submit" className={adminButton} disabled={pending}>
            {pending ? "Saving…" : initial.id ? "Save product" : "Create product"}
          </button>
        </div>
      </form>

      {initial.id ? (
        <Panel title="Danger zone">
          <form
            action={deleteAction}
            className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
            onSubmit={(event) => {
              if (!window.confirm("Delete this product? If it has orders it will be archived instead.")) event.preventDefault();
            }}
          >
            <input type="hidden" name="id" value={initial.id} />
            <p className="text-sm text-muted">Products with orders are archived rather than deleted, so order history stays intact.</p>
            <button type="submit" className={adminButtonDanger} disabled={deleting}>
              {deleting ? "Deleting…" : "Delete product"}
            </button>
          </form>
          <div className="mt-3">
            <FormNotice state={deleteState} />
          </div>
        </Panel>
      ) : null}
    </div>
  );
}
