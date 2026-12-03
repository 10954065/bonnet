import type { Metadata } from "next";
import { Suspense } from "react";

import { VerifyEmailForm } from "@/components/account/AuthForms";
import { AuthFormSkeleton, AuthShell } from "@/components/account/AuthShell";

export const metadata: Metadata = { title: "Confirm your email", robots: { index: false, follow: false } };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

async function Form({ searchParams }: { searchParams: SearchParams }) {
  const { token } = await searchParams;
  // Confirmation is a deliberate button press (POST), so link scanners in email clients can't consume the token.
  return <VerifyEmailForm token={typeof token === "string" ? token : ""} />;
}

export default function VerifyEmailPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <AuthShell eyebrow="Email" title="Confirm your email." intro="One tap and your account is verified — any earlier orders placed with this email will appear in your account.">
      <Suspense fallback={<AuthFormSkeleton />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}
