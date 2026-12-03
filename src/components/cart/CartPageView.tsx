"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";

import { Button, ButtonLink, buttonClasses } from "@/components/ui/Button";
import { formatMoney } from "@/lib/money";

import { CartLine } from "./CartLine";
import { FreeDeliveryProgress } from "./FreeDeliveryProgress";
import { useStorefront } from "./StorefrontProvider";

export function CartPageView() {
  const { cart, ready, applyCode, removeCode, pending } = useStorefront();
  const [code, setCode] = useState("");

  if (!ready) {
    return (
      <div className="mt-12 grid gap-12 lg:grid-cols-12" aria-busy="true">
        <div className="space-y-4 lg:col-span-7">
          <div className="skeleton h-36" />
          <div className="skeleton h-36" />
        </div>
        <div className="skeleton h-72 lg:col-span-4 lg:col-start-9" />
      </div>
    );
  }

  if (cart.lines.length === 0) {
    return (
      <div className="flex flex-col items-center py-24 text-center">
        <p className="font-serif text-4xl italic">Your bag is empty.</p>
        <p className="mt-4 text-muted">Begin with a piece for your everyday ritual.</p>
        <ButtonLink href="/shop" size="lg" className="mt-10">
          Discover the collection
        </ButtonLink>
      </div>
    );
  }

  const onApply = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = await applyCode(code);
    if (result.ok) setCode("");
  };

  const discountAmount = cart.discount?.amountPesewas ?? 0;

  return (
    <div className="mt-12 grid gap-14 lg:grid-cols-12">
      <ul className="divide-y divide-line border-y border-line lg:col-span-7">
        {cart.lines.map((line) => (
          <CartLine key={line.id} line={line} size="md" />
        ))}
      </ul>

      <aside aria-labelledby="summary-heading" className="lg:col-span-4 lg:col-start-9">
        <div className="bg-cream p-6 lg:sticky lg:top-28 lg:p-8">
          <h2 id="summary-heading" className="font-serif text-2xl">
            Order summary
          </h2>

          <div className="mt-6">
            <FreeDeliveryProgress cart={cart} />
          </div>

          <dl className="mt-6 space-y-3 border-t border-line pt-6 text-sm">
            <div className="flex justify-between">
              <dt>Subtotal</dt>
              <dd className="tabular-nums">{formatMoney(cart.subtotalPesewas)}</dd>
            </div>
            {cart.discount ? (
              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-2">
                  Discount
                  <span className="border border-espresso/20 px-2 py-0.5 text-[0.7rem] tracking-[0.12em]">{cart.discount.code}</span>
                  <button type="button" onClick={() => void removeCode()} aria-label="Remove discount code" disabled={pending}>
                    <X size={13} strokeWidth={1.5} aria-hidden="true" />
                  </button>
                </dt>
                <dd className="tabular-nums text-gold-deep">−{formatMoney(discountAmount)}</dd>
              </div>
            ) : null}
            <div className="flex justify-between text-muted">
              <dt>Delivery</dt>
              <dd>Calculated at checkout</dd>
            </div>
          </dl>

          {cart.discountError ? (
            <p role="alert" className="mt-4 text-xs text-danger">
              {cart.discountError.code}: {cart.discountError.message}
            </p>
          ) : null}

          {!cart.discount ? (
            <form onSubmit={onApply} className="mt-6 flex gap-2">
              <label htmlFor="discount-code" className="sr-only">
                Discount code
              </label>
              <input
                id="discount-code"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                placeholder="Discount code"
                autoComplete="off"
                maxLength={40}
                className="h-12 min-w-0 flex-1 border border-espresso/25 bg-ivory px-4 text-sm uppercase tracking-[0.1em] outline-none placeholder:normal-case placeholder:tracking-normal focus:border-espresso"
              />
              <Button type="submit" variant="outline" disabled={pending || code.trim().length === 0}>
                Apply
              </Button>
            </form>
          ) : null}

          <div className="mt-6 flex items-baseline justify-between border-t border-line pt-6">
            <span className="eyebrow">Estimated total</span>
            <span className="text-2xl font-medium tabular-nums">{formatMoney(cart.subtotalPesewas - discountAmount)}</span>
          </div>

          {cart.hasIssues ? (
            <p role="alert" className="mt-4 text-xs text-danger">
              Some items need your attention before you can check out.
            </p>
          ) : null}
          <Link href="/checkout" aria-disabled={cart.hasIssues} className={buttonClasses({ size: "lg", className: "mt-6 w-full" })}>
            Proceed to checkout
          </Link>
          <Link href="/shop" className="mt-4 block text-center text-xs uppercase tracking-[0.16em] text-muted hover:text-espresso">
            Continue shopping
          </Link>
        </div>
      </aside>
    </div>
  );
}
