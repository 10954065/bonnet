"use client";

import Link from "next/link";
import { useActionState, type ReactNode } from "react";

import { Button } from "@/components/ui/Button";
import {
  register,
  requestPasswordReset,
  resetPassword,
  signIn,
  verifyEmail,
  type AuthFormState,
} from "@/lib/auth/actions";
import { cn } from "@/lib/utils";

const initial: AuthFormState = { status: "idle" };

export const authInputClass =
  "h-12 w-full border border-espresso/25 bg-ivory px-4 text-[0.95rem] outline-none transition-colors placeholder:text-taupe focus:border-espresso aria-invalid:border-danger";

export function FormField({
  label,
  name,
  error,
  hint,
  children,
}: {
  label: string;
  name: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block" htmlFor={name}>
      <span className="mb-2 block text-xs font-medium uppercase tracking-[0.14em] text-espresso/80">{label}</span>
      {children}
      {hint && !error ? <span className="mt-1.5 block text-xs text-muted">{hint}</span> : null}
      {error ? (
        <span role="alert" className="mt-1.5 block text-xs text-danger">
          {error}
        </span>
      ) : null}
    </label>
  );
}

export function FormMessage({ state }: { state: AuthFormState }) {
  if (state.status === "idle") return null;
  return (
    <p
      role={state.status === "error" ? "alert" : "status"}
      className={cn(
        "border px-4 py-3 text-sm",
        state.status === "error" ? "border-danger/40 bg-danger/5 text-danger" : "border-success/40 bg-success/5 text-success",
      )}
    >
      {state.message}
    </p>
  );
}

function fieldError(state: AuthFormState, name: string): string | undefined {
  return state.status === "error" ? state.fieldErrors?.[name] : undefined;
}

export function SignInForm({ next, area = "store" }: { next?: string; area?: "store" | "admin" }) {
  const [state, action, pending] = useActionState(signIn, initial);
  return (
    <form action={action} className="space-y-5" noValidate>
      <FormMessage state={state} />
      <input type="hidden" name="next" value={next ?? ""} />
      <input type="hidden" name="area" value={area} />
      <FormField label="Email" name="email" error={fieldError(state, "email")}>
        <input id="email" name="email" type="email" autoComplete="email" required className={authInputClass} aria-invalid={Boolean(fieldError(state, "email"))} />
      </FormField>
      <FormField label="Password" name="password" error={fieldError(state, "password")}>
        <input id="password" name="password" type="password" autoComplete="current-password" required className={authInputClass} />
      </FormField>
      {area === "store" ? (
        <div className="flex justify-end">
          <Link href="/account/forgot-password" className="text-xs text-muted underline-offset-4 hover:text-espresso hover:underline">
            Forgotten your password?
          </Link>
        </div>
      ) : null}
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}

export function RegisterForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState(register, initial);
  return (
    <form action={action} className="space-y-5" noValidate>
      <FormMessage state={state} />
      <input type="hidden" name="next" value={next ?? ""} />
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField label="First name" name="firstName" error={fieldError(state, "firstName")}>
          <input id="firstName" name="firstName" autoComplete="given-name" required className={authInputClass} />
        </FormField>
        <FormField label="Last name" name="lastName" error={fieldError(state, "lastName")}>
          <input id="lastName" name="lastName" autoComplete="family-name" required className={authInputClass} />
        </FormField>
      </div>
      <FormField label="Email" name="email" error={fieldError(state, "email")}>
        <input id="email" name="email" type="email" autoComplete="email" required className={authInputClass} />
      </FormField>
      <FormField label="Password" name="password" error={fieldError(state, "password")} hint="At least 10 characters.">
        <input id="password" name="password" type="password" autoComplete="new-password" required minLength={10} className={authInputClass} />
      </FormField>
      <label className="flex items-start gap-3 text-xs leading-relaxed text-muted">
        <input type="checkbox" name="marketingOptIn" className="mt-0.5 size-4 accent-espresso" />
        Send me new arrivals and exclusive offers. You can unsubscribe at any time.
      </label>
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Creating account…" : "Create account"}
      </Button>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, initial);
  return (
    <form action={action} className="space-y-5" noValidate>
      <FormMessage state={state} />
      <FormField label="Email" name="email" error={fieldError(state, "email")}>
        <input id="email" name="email" type="email" autoComplete="email" required className={authInputClass} />
      </FormField>
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Sending…" : "Send reset link"}
      </Button>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(resetPassword, initial);
  return (
    <form action={action} className="space-y-5" noValidate>
      <FormMessage state={state} />
      <input type="hidden" name="token" value={token} />
      <FormField label="New password" name="password" error={fieldError(state, "password")} hint="At least 10 characters.">
        <input id="password" name="password" type="password" autoComplete="new-password" required minLength={10} className={authInputClass} />
      </FormField>
      <FormField label="Confirm password" name="confirm" error={fieldError(state, "confirm")}>
        <input id="confirm" name="confirm" type="password" autoComplete="new-password" required className={authInputClass} />
      </FormField>
      <Button type="submit" size="lg" className="w-full" disabled={pending || !token}>
        {pending ? "Saving…" : "Set new password"}
      </Button>
    </form>
  );
}

export function VerifyEmailForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(verifyEmail, initial);
  if (state.status === "success") return <FormMessage state={state} />;
  return (
    <form action={action} className="space-y-5">
      <FormMessage state={state} />
      <input type="hidden" name="token" value={token} />
      <Button type="submit" size="lg" disabled={pending || !token}>
        {pending ? "Confirming…" : "Confirm my email"}
      </Button>
    </form>
  );
}
