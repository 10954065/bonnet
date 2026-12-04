import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { ProductForm } from "@/components/admin/ProductForm";
import { AdminPageHeader, AdminSkeleton } from "@/components/admin/ui";
import { EMPTY_PRODUCT, getCategoryOptions, getCollectionOptions } from "@/lib/admin/catalog";
import { requireStaff } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "New product" };

async function NewProduct() {
  await requireStaff("/admin/products/new");
  const [categories, collections] = await Promise.all([getCategoryOptions(), getCollectionOptions()]);
  return <ProductForm initial={EMPTY_PRODUCT} categories={categories} collections={collections} />;
}

export default function NewProductPage() {
  return (
    <>
      <Link href="/admin/products" className="mb-4 inline-block text-sm text-muted hover:text-espresso">
        ← All products
      </Link>
      <AdminPageHeader eyebrow="Catalogue" title="New product" description="Saved as a draft until you set it to Active." />
      <Suspense fallback={<AdminSkeleton />}>
        <NewProduct />
      </Suspense>
    </>
  );
}
