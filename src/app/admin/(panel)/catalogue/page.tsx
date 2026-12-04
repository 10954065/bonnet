import type { Metadata } from "next";
import { Suspense } from "react";

import { TaxonomyForm, type TaxonomyValues } from "@/components/admin/TaxonomyForms";
import { AdminPageHeader, AdminSkeleton, Panel, StatusBadge } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth/guards";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Categories & collections" };

const blank: TaxonomyValues = { name: "", slug: "", description: "", imageUrl: "", sortOrder: 0, isActive: true, seoTitle: "", seoDescription: "" };

function Entry({ title, meta, active, children }: { title: string; meta: string; active: boolean; children: React.ReactNode }) {
  return (
    <details className="group border-b border-line last:border-0">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-3.5 text-sm [&::-webkit-details-marker]:hidden">
        <span>
          <span className="font-medium">{title}</span>
          <span className="ml-2 text-xs text-muted">{meta}</span>
        </span>
        <span className="flex items-center gap-3">
          {!active ? <StatusBadge status="ARCHIVED" label="Hidden" /> : null}
          <span className="text-xs text-muted group-open:hidden">Edit</span>
          <span className="hidden text-xs text-muted group-open:inline">Close</span>
        </span>
      </summary>
      <div className="pb-6 pt-2">{children}</div>
    </details>
  );
}

async function Catalogue() {
  await requireStaff("/admin/catalogue");
  const [categories, collections] = await Promise.all([
    db.category.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], include: { parent: { select: { name: true } }, _count: { select: { products: true } } } }),
    db.collection.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], include: { _count: { select: { products: true } } } }),
  ]);
  const parents = categories.filter((category) => !category.parentId).map((category) => ({ id: category.id, name: category.name }));
  const values = (row: (typeof categories)[number] | (typeof collections)[number]): TaxonomyValues => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description ?? "",
    imageUrl: row.imageUrl ?? "",
    sortOrder: row.sortOrder,
    isActive: row.isActive,
    seoTitle: row.seoTitle ?? "",
    seoDescription: row.seoDescription ?? "",
  });

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <Panel title={`Categories · ${categories.length}`}>
        <p className="-mt-1 mb-4 text-xs text-muted">The shop menu and filters. One level of nesting (e.g. Bonnets › Satin Bonnets).</p>
        <div>
          {categories.map((category) => (
            <Entry key={category.id} title={category.parent ? `${category.parent.name} › ${category.name}` : category.name} meta={`${category._count.products} products`} active={category.isActive}>
              <TaxonomyForm kind="category" initial={{ ...values(category), parentId: category.parentId ?? "" }} parents={parents} />
            </Entry>
          ))}
          <Entry title="+ New category" meta="" active>
            <TaxonomyForm kind="category" initial={blank} parents={parents} />
          </Entry>
        </div>
      </Panel>
      <Panel title={`Collections · ${collections.length}`}>
        <p className="-mt-1 mb-4 text-xs text-muted">Curated edits shown on the homepage and the collections page.</p>
        <div>
          {collections.map((collection) => (
            <Entry key={collection.id} title={collection.name} meta={`${collection._count.products} products${collection.isFeatured ? " · featured" : ""}`} active={collection.isActive}>
              <TaxonomyForm kind="collection" initial={{ ...values(collection), tagline: collection.tagline ?? "", isFeatured: collection.isFeatured }} />
            </Entry>
          ))}
          <Entry title="+ New collection" meta="" active>
            <TaxonomyForm kind="collection" initial={{ ...blank, tagline: "", isFeatured: false }} />
          </Entry>
        </div>
      </Panel>
    </div>
  );
}

export default function CataloguePage() {
  return (
    <>
      <AdminPageHeader eyebrow="Catalogue" title="Categories & collections" description="Organise the shop. Changes appear on the storefront straight away." />
      <Suspense fallback={<AdminSkeleton />}>
        <Catalogue />
      </Suspense>
    </>
  );
}
