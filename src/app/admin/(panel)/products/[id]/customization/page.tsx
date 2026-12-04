import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { CustomizationEditor } from "@/components/admin/customization/CustomizationEditor";
import { AdminPageHeader, AdminSkeleton } from "@/components/admin/ui";
import { getCustomizationEditorData } from "@/lib/admin/customization";
import { requireStaff } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "3D studio set-up" };

/** Never prerendered; one placeholder lets the admin shell prerender. */
export function generateStaticParams() {
  return [{ id: "preview" }];
}

async function Editor({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireStaff(`/admin/products/${encodeURIComponent(id)}/customization`);
  const initial = await getCustomizationEditorData(id.slice(0, 40));
  if (!initial) notFound();
  return (
    <>
      <Link href={`/admin/products/${initial.productId}`} className="mb-4 inline-block text-sm text-muted hover:text-espresso">
        ← {initial.productName}
      </Link>
      <AdminPageHeader
        eyebrow="3D customisation studio"
        title={initial.productName}
        description="How this bonnet is built, its 3D model, and the sizes, patterns, linings and extras customers can choose — with their prices."
        actions={
          initial.productStatus === "ACTIVE" && initial.isPersonalizable ? (
            <Link
              href={`/personalise?product=${encodeURIComponent(initial.productSlug)}`}
              target="_blank"
              className="text-sm text-muted underline-offset-4 hover:text-espresso hover:underline"
            >
              Open in the studio ↗
            </Link>
          ) : null
        }
      />
      <CustomizationEditor key={initial.productId} initial={initial} />
    </>
  );
}

export default function CustomizationPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <Editor params={params} />
    </Suspense>
  );
}
