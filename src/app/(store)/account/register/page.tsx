import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { RegisterForm } from "@/components/account/AuthForms";
import { AuthFormSkeleton, AuthShell } from "@/components/account/AuthShell";
import { safeNextPath } from "@/lib/auth/guards";
import { getSessionUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Create an account", robots: { index: false, follow: true } };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

async function Form({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const next = safeNextPath(params.next, "/account");
  if (await getSessionUser()) redirect(next);
  return <RegisterForm next={next} />;
}

export default function RegisterPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <AuthShell
      eyebrow="Join us"
      title="Create your account."
      intro="Track orders, save your delivery details and keep a wishlist of pieces you love."
      footer={
        <p>
          Already have an account?{" "}
          <Link href="/account/login" className="link-underline-static text-espresso">
            Sign in
          </Link>
        </p>
      }
    >
      <Suspense fallback={<AuthFormSkeleton />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}
