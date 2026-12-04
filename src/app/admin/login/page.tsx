import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { SignInForm } from "@/components/account/AuthForms";
import { AuthFormSkeleton } from "@/components/account/AuthShell";
import { Wordmark } from "@/components/ui/Wordmark";
import { safeNextPath } from "@/lib/auth/guards";
import { getSessionUser, isStaff } from "@/lib/auth/session";
import { brand } from "@/config/brand";

export const metadata: Metadata = { title: "Admin sign in", robots: { index: false, follow: false } };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

async function AdminLoginForm({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const next = safeNextPath(params.next, "/admin");
  const user = await getSessionUser();
  if (user && isStaff(user)) redirect(next.startsWith("/admin") ? next : "/admin");
  return (
    <>
      {params.error === "forbidden" ? (
        <p role="alert" className="mb-5 border border-danger/40 bg-danger/5 px-4 py-3 text-sm text-danger">
          That account doesn&apos;t have access to the admin.
        </p>
      ) : null}
      <SignInForm next={next.startsWith("/admin") ? next : "/admin"} area="admin" />
    </>
  );
}

export default function AdminLoginPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main className="flex min-h-svh items-center justify-center bg-night px-4 py-16">
      <div className="w-full max-w-md bg-ivory p-8 sm:p-12">
        <div className="mb-10 flex flex-col items-center text-center">
          <Wordmark name={brand.name} className="text-[2rem]" />
          <p className="mt-4 text-[0.62rem] uppercase tracking-[0.3em] text-gold-deep">Atelier admin</p>
        </div>
        <Suspense fallback={<AuthFormSkeleton />}>
          <AdminLoginForm searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}
