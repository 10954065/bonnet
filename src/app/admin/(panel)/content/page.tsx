import type { Metadata } from "next";
import { Suspense } from "react";

import { ContentEditor } from "@/components/admin/ContentEditor";
import { AdminPageHeader, AdminSkeleton, StatusBadge } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth/guards";
import { defaultContent } from "@/lib/content/defaults";
import { getSections } from "@/lib/content/queries";
import { HOMEPAGE_SECTION_KEYS, SECTION_KEYS, SECTION_LABELS, type SectionKey } from "@/lib/content/schemas";

export const metadata: Metadata = { title: "Homepage & pages" };

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

async function Sections() {
  await requireStaff("/admin/content");
  const sections = await getSections();
  const homepage = [...HOMEPAGE_SECTION_KEYS].sort((a, b) => sections[a].sortOrder - sections[b].sortOrder);
  const pages = SECTION_KEYS.filter((key) => !HOMEPAGE_SECTION_KEYS.includes(key));

  const block = (key: SectionKey, onHomepage: boolean) => (
    <details key={key} className="group border border-line bg-white/50 open:bg-white/70">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 [&::-webkit-details-marker]:hidden">
        <span className="flex items-center gap-3">
          {onHomepage ? <span className="w-6 text-xs tabular-nums text-muted">{sections[key].sortOrder}</span> : null}
          <span className="font-serif text-xl">{SECTION_LABELS[key]}</span>
        </span>
        <span className="flex items-center gap-3">
          {onHomepage && !sections[key].isEnabled ? <StatusBadge status="ARCHIVED" label="Hidden" /> : null}
          <span className="text-xs text-muted group-open:hidden">Edit</span>
          <span className="hidden text-xs text-muted group-open:inline">Close</span>
        </span>
      </summary>
      <div className="border-t border-line px-5 py-6">
        <ContentEditor
          sectionKey={key}
          content={sections[key].content as { [key: string]: Json }}
          defaults={defaultContent[key] as { [key: string]: Json }}
          isEnabled={sections[key].isEnabled}
          sortOrder={sections[key].sortOrder}
          showPlacement={onHomepage && key !== "hero"}
        />
      </div>
    </details>
  );

  return (
    <div className="space-y-10">
      <section>
        <h2 className="eyebrow mb-4">Homepage, in order</h2>
        <div className="space-y-3">{homepage.map((key) => block(key, true))}</div>
      </section>
      <section>
        <h2 className="eyebrow mb-4">Pages</h2>
        <div className="space-y-3">{pages.map((key) => block(key, false))}</div>
      </section>
    </div>
  );
}

export default function ContentPage() {
  return (
    <>
      <AdminPageHeader
        eyebrow="Storefront"
        title="Homepage & pages"
        description="Edit words, images and buttons. Every change is checked before it goes live, and the hero always leads the homepage."
      />
      <Suspense fallback={<AdminSkeleton />}>
        <Sections />
      </Suspense>
    </>
  );
}
