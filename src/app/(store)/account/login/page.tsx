import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { SignInForm } from "@/components/account/AuthForms";
import { AuthFormSkeleton, AuthShell } from "@/components/account/AuthShell";
import { safeNextPath } from "@/lib/auth/guards";
import { getSessionUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Sign in", robots: { index: false, follow: true } };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

async function LoginForm({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const next = safeNextPath(params.next, "/account");
  if (await getSessionUser()) redirect(next);
  return <SignInForm next={next} />;
}

export default function LoginPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <AuthShell
      eyebrow="Your account"
      title="Welcome back."
      intro="Sign in to view your orders, saved addresses and wishlist."
      footer={
        <p>
          New here?{" "}
          <Link href="/account/register" className="link-underline-static text-espresso">
            Create an account
          </Link>
        </p>
      }
    >
      <Suspense fallback={<AuthFormSkeleton />}>
        <LoginForm searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}
