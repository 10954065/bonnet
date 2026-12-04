import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { ProductForm } from "@/components/admin/ProductForm";
import { AdminPageHeader, AdminSkeleton, StatusBadge } from "@/components/admin/ui";
import { getCategoryOptions, getCollectionOptions, getProductFormValues } from "@/lib/admin/catalog";
import { requireStaff } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Edit product" };

/** Never prerendered; one placeholder lets the admin shell prerender. */
export function generateStaticParams() {
  return [{ id: "preview" }];
}

async function EditProduct({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireStaff(`/admin/products/${encodeURIComponent(id)}`);
  const [product, categories, collections] = await Promise.all([getProductFormValues(id.slice(0, 40)), getCategoryOptions(), getCollectionOptions()]);
  if (!product) notFound();
  return (
    <>
      <AdminPageHeader
        eyebrow="Catalogue"
        title={product.name}
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <StatusBadge status={product.status} />
            <Link href={`/admin/products/${product.id}/customization`} className="text-sm text-espresso underline-offset-4 hover:underline" data-testid="studio-setup-link">
              3D studio set-up →
            </Link>
            {product.status === "ACTIVE" ? (
              <Link href={`/products/${product.slug}`} target="_blank" className="text-sm text-muted underline-offset-4 hover:text-espresso hover:underline">
                View in shop ↗
              </Link>
            ) : null}
          </div>
        }
      />
      <ProductForm key={product.id} initial={product} categories={categories} collections={collections} />
    </>
  );
}

export default function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <>
      <Link href="/admin/products" className="mb-4 inline-block text-sm text-muted hover:text-espresso">
        ← All products
      </Link>
      <Suspense fallback={<AdminSkeleton />}>
        <EditProduct params={params} />
      </Suspense>
    </>
  );
}
