import type { Metadata } from "next";
import { Suspense } from "react";

import { PageIntro } from "@/components/editorial/PageIntro";
import { UnsubscribeForm } from "@/components/newsletter/UnsubscribeForm";

export const metadata: Metadata = {
  title: "Unsubscribe",
  robots: { index: false, follow: false },
};

async function UnsubscribeBody({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const { token } = await searchParams;
  const value = typeof token === "string" ? token : "";
  return <UnsubscribeForm token={value} />;
}

export default function UnsubscribePage({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  return (
    <div className="container-luxe max-w-2xl pb-28 pt-20 lg:pb-40 lg:pt-28">
      <PageIntro eyebrow="Newsletter" title="Unsubscribe" intro="Sorry to see you go. Confirm below and we'll stop sending you marketing emails." />
      <div className="mt-10">
        <Suspense fallback={<div className="skeleton h-12 w-56" />}>
          <UnsubscribeBody searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}
