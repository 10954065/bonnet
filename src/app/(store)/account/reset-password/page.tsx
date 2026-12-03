import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { ResetPasswordForm } from "@/components/account/AuthForms";
import { AuthFormSkeleton, AuthShell } from "@/components/account/AuthShell";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false, follow: false } };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

async function Form({ searchParams }: { searchParams: SearchParams }) {
  const { token } = await searchParams;
  if (typeof token !== "string" || token.length < 20) {
    return (
      <p className="text-espresso/80">
        This link is incomplete.{" "}
        <Link href="/account/forgot-password" className="link-underline-static text-espresso">
          Request a new one
        </Link>
        .
      </p>
    );
  }
  return <ResetPasswordForm token={token} />;
}

export default function ResetPasswordPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <AuthShell eyebrow="Password" title="Choose a new password." intro="For your security, this signs you out on every other device.">
      <Suspense fallback={<AuthFormSkeleton />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}
