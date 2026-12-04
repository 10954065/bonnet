import Link from "next/link";
import type { ReactNode } from "react";

import type { AdminFormState } from "@/lib/admin/form";
import { cn, enumLabel } from "@/lib/utils";

/**
 * Admin design kit — the storefront's palette and type, tuned for dense,
 * legible operational screens.
 */

export const adminInput =
  "h-11 w-full border border-espresso/20 bg-white/70 px-3.5 text-sm outline-none transition-colors placeholder:text-taupe/70 focus:border-espresso focus:bg-white aria-invalid:border-danger disabled:opacity-60";
export const adminTextarea =
  "min-h-28 w-full border border-espresso/20 bg-white/70 px-3.5 py-3 text-sm leading-relaxed outline-none transition-colors placeholder:text-taupe/70 focus:border-espresso focus:bg-white aria-invalid:border-danger";
export const adminButton =
  "inline-flex h-11 items-center justify-center gap-2 bg-espresso px-5 text-xs font-medium uppercase tracking-[0.16em] text-cream transition-colors hover:bg-night disabled:cursor-not-allowed disabled:opacity-50";
export const adminButtonGhost =
  "inline-flex h-11 items-center justify-center gap-2 border border-espresso/25 px-5 text-xs font-medium uppercase tracking-[0.16em] text-espresso transition-colors hover:border-espresso disabled:opacity-50";
export const adminButtonDanger =
  "inline-flex h-11 items-center justify-center gap-2 border border-danger/40 px-5 text-xs font-medium uppercase tracking-[0.16em] text-danger transition-colors hover:bg-danger hover:text-white disabled:opacity-50";

export function AdminPageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="mb-8 flex flex-col gap-5 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow ? <p className="eyebrow mb-2 text-muted">{eyebrow}</p> : null}
        <h1 className="font-serif text-4xl font-light leading-tight lg:text-5xl">{title}</h1>
        {description ? <p className="mt-2 max-w-2xl text-sm text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-3">{actions}</div> : null}
    </header>
  );
}

export function Panel({ title, actions, children, className }: { title?: string; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("min-w-0 border border-line bg-white/50", className)}>
      {title ? (
        <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-4">
          <h2 className="eyebrow text-espresso">{title}</h2>
          {actions}
        </div>
      ) : null}
      <div className="p-5">{children}</div>
    </section>
  );
}

export function StatCard({ label, value, hint, href }: { label: string; value: string; hint?: string; href?: string }) {
  const body = (
    <>
      <p className="eyebrow text-muted">{label}</p>
      <p className="mt-3 font-serif text-4xl font-light tabular-nums">{value}</p>
      {hint ? <p className="mt-1.5 text-xs text-muted">{hint}</p> : null}
    </>
  );
  const className = "block border border-line bg-white/50 p-5 transition-colors";
  return href ? (
    <Link href={href} className={cn(className, "hover:border-espresso/40")}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  );
}

const STATUS_TONES: Record<string, string> = {
  PAID: "bg-success/10 text-success",
  SUBSCRIBED: "bg-success/10 text-success",
  ACTIVE: "bg-success/10 text-success",
  DELIVERED: "bg-success/10 text-success",
  PROCESSING: "bg-gold/15 text-gold-deep",
  SHIPPED: "bg-espresso/10 text-espresso",
  PENDING_PAYMENT: "bg-champagne text-espresso/80",
  PENDING: "bg-champagne text-espresso/80",
  UNPAID: "bg-champagne text-espresso/80",
  DRAFT: "bg-champagne text-espresso/80",
  CANCELLED: "bg-danger/10 text-danger",
  FAILED: "bg-danger/10 text-danger",
  REFUNDED: "bg-taupe/15 text-taupe",
  ARCHIVED: "bg-taupe/15 text-taupe",
  UNSUBSCRIBED: "bg-taupe/15 text-taupe",
};

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  return (
    <span className={cn("inline-flex items-center whitespace-nowrap px-2 py-1 text-[0.66rem] font-medium uppercase tracking-[0.12em]", STATUS_TONES[status] ?? "bg-champagne text-espresso")}>
      {label ?? enumLabel(status)}
    </span>
  );
}

export function AdminField({
  label,
  htmlFor,
  error,
  hint,
  children,
  className,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="mb-1.5 block text-[0.7rem] font-medium uppercase tracking-[0.14em] text-espresso/75">
        {label}
      </label>
      {children}
      {error ? (
        <p role="alert" className="mt-1.5 text-xs text-danger">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-xs text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

export function FormNotice({ state }: { state: AdminFormState }) {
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

export const tableClasses = {
  wrap: "overflow-x-auto border border-line bg-white/50",
  table: "w-full min-w-[720px] text-left text-sm",
  head: "border-b border-line bg-champagne/40 text-[0.68rem] uppercase tracking-[0.14em] text-espresso/70",
  th: "px-4 py-3 font-medium",
  row: "border-b border-line/70 last:border-0 transition-colors hover:bg-champagne/25",
  td: "px-4 py-3 align-middle",
};

export function EmptyState({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="border border-dashed border-espresso/20 px-6 py-14 text-center">
      <p className="font-serif text-2xl italic">{title}</p>
      {body ? <p className="mx-auto mt-2 max-w-md text-sm text-muted">{body}</p> : null}
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}

export function Pagination({ page, pageCount, hrefFor }: { page: number; pageCount: number; hrefFor: (page: number) => string }) {
  if (pageCount <= 1) return null;
  return (
    <nav aria-label="Pagination" className="mt-6 flex items-center justify-between text-sm">
      {page > 1 ? (
        <Link href={hrefFor(page - 1)} className="link-underline-static">
          ← Previous
        </Link>
      ) : (
        <span />
      )}
      <span className="text-muted">
        Page {page} of {pageCount}
      </span>
      {page < pageCount ? (
        <Link href={hrefFor(page + 1)} className="link-underline-static">
          Next →
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}

export function AdminSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true">
      <div className="skeleton h-10 w-1/3" />
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="skeleton h-28" />
        <div className="skeleton h-28" />
        <div className="skeleton h-28" />
      </div>
      <div className="skeleton h-64" />
    </div>
  );
}
