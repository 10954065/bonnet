import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";

import { AdminPageHeader, AdminSkeleton, EmptyState, Pagination, StatusBadge, adminButton, adminInput, tableClasses } from "@/components/admin/ui";
import { storeConfig } from "@/config/store";
import type { Prisma } from "@/generated/prisma/client";
import { requireStaff } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { formatMoney, toPesewas } from "@/lib/money";

export const metadata: Metadata = { title: "Products" };

const PAGE_SIZE = 30;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

async function ProductsTable({ searchParams }: { searchParams: SearchParams }) {
  await requireStaff("/admin/products");
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 80) : "";
  const status = typeof params.status === "string" && ["DRAFT", "ACTIVE", "ARCHIVED"].includes(params.status) ? params.status : "";
  const page = Math.max(1, Number.parseInt(typeof params.page === "string" ? params.page : "1", 10) || 1);

  const where: Prisma.ProductWhereInput = {};
  if (status) where.status = status as "DRAFT" | "ACTIVE" | "ARCHIVED";
  if (q) {
    const contains = { contains: q, mode: "insensitive" as const };
    where.OR = [{ name: contains }, { sku: contains }, { variants: { some: { sku: contains } } }];
  }

  const [total, products] = await Promise.all([
    db.product.count({ where }),
    db.product.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        name: true,
        sku: true,
        price: true,
        status: true,
        isSample: true,
        isPersonalizable: true,
        category: { select: { name: true } },
        images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true } },
        variants: { select: { stock: true, isActive: true } },
      },
    }),
  ]);
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <>
      <form className="mb-6 flex flex-col gap-3 sm:flex-row" role="search">
        <input name="q" defaultValue={q} placeholder="Search name or SKU" aria-label="Search products" className={`${adminInput} sm:max-w-sm`} />
        <select name="status" defaultValue={status} aria-label="Filter by status" className={`${adminInput} sm:w-44`}>
          <option value="">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="DRAFT">Draft</option>
          <option value="ARCHIVED">Archived</option>
        </select>
        <button type="submit" className={adminButton}>
          Apply
        </button>
      </form>

      {products.length === 0 ? (
        <EmptyState
          title={q || status ? "No products match." : "No products yet."}
          action={
            <Link href="/admin/products/new" className={adminButton}>
              Add your first product
            </Link>
          }
        />
      ) : (
        <div className={tableClasses.wrap}>
          <table className={tableClasses.table}>
            <thead className={tableClasses.head}>
              <tr>
                <th className={tableClasses.th}>Product</th>
                <th className={tableClasses.th}>Category</th>
                <th className={tableClasses.th}>Stock</th>
                <th className={tableClasses.th}>Status</th>
                <th className={`${tableClasses.th} text-right`}>Price</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => {
                const stock = product.variants.filter((variant) => variant.isActive).reduce((sum, variant) => sum + variant.stock, 0);
                const low = product.variants.some((variant) => variant.isActive && variant.stock <= storeConfig.catalog.lowStockThreshold);
                return (
                  <tr key={product.id} className={tableClasses.row}>
                    <td className={tableClasses.td}>
                      <Link href={`/admin/products/${product.id}`} className="flex items-center gap-3 hover:text-gold-deep">
                        <span className="relative size-12 shrink-0 overflow-hidden bg-sand">
                          {product.images[0] ? <Image src={product.images[0].url} alt="" fill sizes="48px" className="object-cover" /> : null}
                        </span>
                        <span>
                          <span className="block font-medium">{product.name}</span>
                          <span className="block text-xs text-muted">
                            {product.sku}
                            {product.isPersonalizable ? " · ✶ personalisable" : ""}
                            {product.isSample ? " · sample" : ""}
                          </span>
                        </span>
                      </Link>
                    </td>
                    <td className={`${tableClasses.td} text-muted`}>{product.category?.name ?? "—"}</td>
                    <td className={tableClasses.td}>
                      <span className={stock === 0 ? "font-medium text-danger" : low ? "text-gold-deep" : ""}>{stock === 0 ? "Sold out" : stock}</span>
                      <span className="ml-1 text-xs text-muted">· {product.variants.length} options</span>
                    </td>
                    <td className={tableClasses.td}>
                      <StatusBadge status={product.status} />
                    </td>
                    <td className={`${tableClasses.td} text-right tabular-nums`}>{formatMoney(toPesewas(product.price))}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <Pagination
        page={page}
        pageCount={pageCount}
        hrefFor={(target) => `/admin/products?${new URLSearchParams({ ...(q ? { q } : {}), ...(status ? { status } : {}), page: String(target) })}`}
      />
    </>
  );
}

export default function AdminProductsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <AdminPageHeader
        eyebrow="Catalogue"
        title="Products"
        description="Everything in the shop — stock, prices, images and personalisation."
        actions={
          <Link href="/admin/products/new" className={adminButton}>
            New product
          </Link>
        }
      />
      <Suspense fallback={<AdminSkeleton />}>
        <ProductsTable searchParams={searchParams} />
      </Suspense>
    </>
  );
}
