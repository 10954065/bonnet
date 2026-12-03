import type { Metadata } from "next";
import Link from "next/link";

import { ForgotPasswordForm } from "@/components/account/AuthForms";
import { AuthShell } from "@/components/account/AuthShell";

export const metadata: Metadata = { title: "Reset your password", robots: { index: false, follow: false } };

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      eyebrow="Password"
      title="Forgotten it?"
      intro="Enter the email on your account and we'll send you a secure link to choose a new password."
      footer={
        <Link href="/account/login" className="link-underline-static text-espresso">
          Back to sign in
        </Link>
      }
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}
