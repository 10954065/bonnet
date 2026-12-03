"use client";

import { Check, Lock, MapPin, Store, Truck } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState, useTransition, type ReactNode } from "react";

import { EASE_LUXE } from "@/components/motion/Reveal";
import { Button } from "@/components/ui/Button";
import { GHANA_REGIONS } from "@/config/store";
import type { CartView } from "@/lib/cart/types";
import { placeOrder, quoteCheckout, type CheckoutQuote } from "@/lib/checkout/actions";
import { contactSchema, deliverySchema, fieldErrors } from "@/lib/checkout/schema";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";

export interface ZoneOption {
  region: string;
  method: "LOCAL" | "NATIONWIDE" | "PICKUP";
  feePesewas: number;
  etaLabel: string | null;
}

interface CheckoutFormProps {
  cart: CartView;
  zones: ZoneOption[];
  pickup: { enabled: boolean; address: string | null };
  prefill: {
    email: string;
    firstName: string;
    lastName: string;
    phone: string;
    region: string;
    city: string;
    addressLine: string;
    instructions: string;
  };
  isSignedIn: boolean;
  paymentsReady: boolean;
  whatsappUrl: string | null;
}

type Step = 1 | 2 | 3;

const inputClass =
  "h-12 w-full border border-espresso/25 bg-ivory px-4 text-[0.95rem] outline-none transition-colors placeholder:text-taupe focus:border-espresso aria-invalid:border-danger";

function Field({ label, error, children, hint }: { label: string; error?: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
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

function newKey(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function CheckoutForm({ cart, zones, pickup, prefill, isSignedIn, paymentsReady, whatsappUrl }: CheckoutFormProps) {
  const [step, setStep] = useState<Step>(1);
  const [contact, setContact] = useState({
    email: prefill.email,
    firstName: prefill.firstName,
    lastName: prefill.lastName,
    phone: prefill.phone,
  });
  const [delivery, setDelivery] = useState({
    deliveryMethod: "DELIVERY" as "DELIVERY" | "PICKUP",
    region: prefill.region,
    city: prefill.city,
    addressLine: prefill.addressLine,
    instructions: prefill.instructions,
  });
  const [saveAddress, setSaveAddress] = useState(isSignedIn);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [quote, setQuote] = useState<CheckoutQuote | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState(newKey);
  const [isQuoting, startQuote] = useTransition();
  const [isPaying, startPaying] = useTransition();
  const [redirecting, setRedirecting] = useState(false);

  const canQuote = delivery.deliveryMethod === "PICKUP" || Boolean(delivery.region);

  useEffect(() => {
    if (!canQuote) return;
    let active = true;
    startQuote(async () => {
      const result = await quoteCheckout({ deliveryMethod: delivery.deliveryMethod, region: delivery.region || undefined });
      if (!active) return;
      if (result.ok) {
        setQuote(result.quote);
        setQuoteError(null);
      } else {
        setQuote(null);
        setQuoteError(result.error);
      }
    });
    return () => {
      active = false;
    };
  }, [canQuote, delivery.deliveryMethod, delivery.region]);

  const continueFromContact = () => {
    const parsed = contactSchema.safeParse(contact);
    if (!parsed.success) {
      setErrors(Object.fromEntries(Object.entries(fieldErrors(parsed.error)).map(([key, value]) => [`contact.${key}`, value])));
      return;
    }
    setErrors({});
    setStep(2);
  };

  const continueFromDelivery = () => {
    const parsed = deliverySchema.safeParse(delivery);
    if (!parsed.success) {
      setErrors(Object.fromEntries(Object.entries(fieldErrors(parsed.error)).map(([key, value]) => [`delivery.${key}`, value])));
      return;
    }
    setErrors({});
    setStep(3);
  };

  const pay = () => {
    setFormError(null);
    startPaying(async () => {
      const result = await placeOrder({ contact, delivery, idempotencyKey, saveAddress });
      if (result.ok) {
        setRedirecting(true);
        window.location.assign(result.redirectUrl);
        return;
      }
      setFormError(result.error);
      setIdempotencyKey(newKey());
      if (result.fieldErrors) {
        setErrors(result.fieldErrors);
        if (Object.keys(result.fieldErrors).some((key) => key.startsWith("contact."))) setStep(1);
        else if (Object.keys(result.fieldErrors).some((key) => key.startsWith("delivery."))) setStep(2);
      }
    });
  };

  const selectedZone = zones.find((zone) => zone.region === delivery.region);
  const totals = quote?.totals;
  const lines = quote?.lines ?? cart.lines;
  const busy = isPaying || redirecting;

  const deliveryLabel = !canQuote
    ? "Select your region"
    : totals
      ? totals.freeDeliveryApplied
        ? "Complimentary"
        : totals.deliveryFeePesewas === 0
          ? "Free"
          : formatMoney(totals.deliveryFeePesewas)
      : "…";

  const summary = (
    <div className="bg-cream p-6 lg:p-8">
      <h2 className="font-serif text-2xl">Order summary</h2>
      <ul className="mt-6 divide-y divide-line">
        {lines.map((line) => (
          <li key={line.id} className="flex gap-4 py-4">
            <div className="relative h-20 w-16 shrink-0 overflow-hidden bg-sand">
              {line.imageUrl ? <Image src={line.imageUrl} alt={line.imageAlt} fill sizes="64px" className="object-cover" /> : null}
              <span className="absolute right-0 top-0 flex size-5 items-center justify-center bg-espresso text-[0.65rem] text-cream">
                {line.quantity}
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-serif text-lg leading-tight">{line.productName}</p>
              <p className="text-xs text-muted">{line.variantName}</p>
            </div>
            <p className="text-sm tabular-nums">{formatMoney(line.lineTotalPesewas)}</p>
          </li>
        ))}
      </ul>
      <dl className="mt-4 space-y-2.5 border-t border-line pt-5 text-sm">
        <div className="flex justify-between">
          <dt>Subtotal</dt>
          <dd className="tabular-nums">{formatMoney(totals?.subtotalPesewas ?? cart.subtotalPesewas)}</dd>
        </div>
        {(totals?.discountPesewas ?? 0) > 0 ? (
          <div className="flex justify-between text-gold-deep">
            <dt>Discount{quote?.discountCode ? ` (${quote.discountCode})` : ""}</dt>
            <dd className="tabular-nums">−{formatMoney(totals?.discountPesewas ?? 0)}</dd>
          </div>
        ) : null}
        <div className="flex justify-between">
          <dt>{delivery.deliveryMethod === "PICKUP" ? "Pickup" : "Delivery"}</dt>
          <dd className="tabular-nums">{deliveryLabel}</dd>
        </div>
        {totals && totals.taxPesewas > 0 ? (
          <div className="flex justify-between text-muted">
            <dt>{totals.taxInclusive ? "Includes tax" : "Tax"}</dt>
            <dd className="tabular-nums">{formatMoney(totals.taxPesewas)}</dd>
          </div>
        ) : null}
      </dl>
      {quote?.discountError ? <p className="mt-3 text-xs text-danger">Discount: {quote.discountError}</p> : null}
      <div className="mt-5 flex items-baseline justify-between border-t border-line pt-5">
        <span className="eyebrow">Total</span>
        <span className={cn("text-2xl font-medium tabular-nums transition-opacity", isQuoting && "opacity-50")} data-testid="checkout-total">
          {totals ? formatMoney(totals.totalPesewas) : formatMoney(cart.subtotalPesewas - (cart.discount?.amountPesewas ?? 0))}
        </span>
      </div>
      <p className="mt-2 text-xs text-muted">Prices in Ghanaian cedis (GHS).</p>
    </div>
  );

  const stepHeader = (number: Step, title: string, done: boolean, editable: boolean) => (
    <div className="flex items-center justify-between">
      <h2 className="flex items-center gap-4 font-serif text-[1.75rem] leading-none">
        <span
          className={cn(
            "flex size-8 items-center justify-center rounded-full border font-sans text-sm",
            done ? "border-espresso bg-espresso text-cream" : step === number ? "border-espresso" : "border-espresso/25 text-muted",
          )}
        >
          {done ? <Check size={14} aria-hidden="true" /> : number}
        </span>
        {title}
      </h2>
      {editable ? (
        <button type="button" onClick={() => setStep(number)} className="eyebrow link-underline text-[0.625rem]">
          Edit
        </button>
      ) : null}
    </div>
  );

  const methods = [
    { value: "DELIVERY" as const, title: "Delivery", body: "To your door anywhere in Ghana", Icon: Truck },
    ...(pickup.enabled ? [{ value: "PICKUP" as const, title: "Pickup", body: "Free — we'll message you", Icon: Store }] : []),
  ];

  return (
    <div className="grid gap-10 lg:grid-cols-12 lg:gap-14">
      <details className="group lg:hidden">
        <summary className="flex cursor-pointer list-none items-center justify-between border-y border-line py-4 [&::-webkit-details-marker]:hidden">
          <span className="eyebrow">Show order summary</span>
          <span className="font-medium tabular-nums">{totals ? formatMoney(totals.totalPesewas) : formatMoney(cart.subtotalPesewas)}</span>
        </summary>
        <div className="pt-4">{summary}</div>
      </details>

      <div className="space-y-6 lg:col-span-7">
        {formError ? (
          <div role="alert" className="border border-danger/40 bg-danger/5 px-5 py-4 text-sm text-danger">
            {formError}
          </div>
        ) : null}

        <section aria-labelledby="step-contact" className="border-b border-line pb-8">
          <div id="step-contact">{stepHeader(1, "Contact", step > 1, step > 1)}</div>
          <AnimatePresence initial={false} mode="wait">
            {step === 1 ? (
              <motion.div
                key="contact-form"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.45, ease: EASE_LUXE }}
                className="overflow-hidden"
              >
                <div className="grid gap-5 pt-7 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <Field label="Email" error={errors["contact.email"]}>
                      <input
                        type="email"
                        name="email"
                        autoComplete="email"
                        inputMode="email"
                        value={contact.email}
                        onChange={(event) => setContact({ ...contact, email: event.target.value })}
                        aria-invalid={Boolean(errors["contact.email"])}
                        className={inputClass}
                      />
                    </Field>
                    {!isSignedIn ? (
                      <p className="mt-3 text-xs text-muted">
                        Have an account?{" "}
                        <Link href="/account/login?next=/checkout" className="link-underline-static text-espresso">
                          Sign in
                        </Link>{" "}
                        for faster checkout. Guest checkout is welcome.
                      </p>
                    ) : null}
                  </div>
                  <Field label="First name" error={errors["contact.firstName"]}>
                    <input
                      name="firstName"
                      autoComplete="given-name"
                      value={contact.firstName}
                      onChange={(event) => setContact({ ...contact, firstName: event.target.value })}
                      aria-invalid={Boolean(errors["contact.firstName"])}
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Last name" error={errors["contact.lastName"]}>
                    <input
                      name="lastName"
                      autoComplete="family-name"
                      value={contact.lastName}
                      onChange={(event) => setContact({ ...contact, lastName: event.target.value })}
                      aria-invalid={Boolean(errors["contact.lastName"])}
                      className={inputClass}
                    />
                  </Field>
                  <div className="sm:col-span-2">
                    <Field label="Phone" error={errors["contact.phone"]} hint="For delivery updates, e.g. 024 123 4567">
                      <input
                        type="tel"
                        name="phone"
                        autoComplete="tel"
                        inputMode="tel"
                        value={contact.phone}
                        onChange={(event) => setContact({ ...contact, phone: event.target.value })}
                        aria-invalid={Boolean(errors["contact.phone"])}
                        className={inputClass}
                      />
                    </Field>
                  </div>
                </div>
                <Button className="mt-8 w-full sm:w-auto" size="lg" onClick={continueFromContact}>
                  Continue to delivery
                </Button>
              </motion.div>
            ) : (
              <p key="contact-summary" className="pt-4 text-sm text-espresso/80">
                {contact.firstName} {contact.lastName} · {contact.email} · {contact.phone}
              </p>
            )}
          </AnimatePresence>
        </section>

        <section aria-labelledby="step-delivery" className="border-b border-line pb-8">
          <div id="step-delivery">{stepHeader(2, "Delivery", step > 2, step > 2)}</div>
          <AnimatePresence initial={false} mode="wait">
            {step === 2 ? (
              <motion.div
                key="delivery-form"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.45, ease: EASE_LUXE }}
                className="overflow-hidden"
              >
                <fieldset className="grid gap-3 pt-7 sm:grid-cols-2">
                  <legend className="sr-only">Delivery method</legend>
                  {methods.map(({ value, title, body, Icon }) => (
                    <label
                      key={value}
                      className={cn(
                        "flex cursor-pointer items-start gap-4 border p-5 transition-colors",
                        delivery.deliveryMethod === value ? "border-espresso bg-cream" : "border-espresso/20 hover:border-espresso/50",
                      )}
                    >
                      <input
                        type="radio"
                        name="deliveryMethod"
                        value={value}
                        checked={delivery.deliveryMethod === value}
                        onChange={() => setDelivery({ ...delivery, deliveryMethod: value })}
                        className="mt-1 accent-espresso"
                      />
                      <span>
                        <span className="flex items-center gap-2 font-medium">
                          <Icon size={16} strokeWidth={1.4} aria-hidden="true" /> {title}
                        </span>
                        <span className="mt-1 block text-xs text-muted">{body}</span>
                      </span>
                    </label>
                  ))}
                </fieldset>

                {delivery.deliveryMethod === "DELIVERY" ? (
                  <div className="mt-6 grid gap-5 sm:grid-cols-2">
                    <Field label="Region" error={errors["delivery.region"]}>
                      <select
                        name="region"
                        value={delivery.region}
                        onChange={(event) => setDelivery({ ...delivery, region: event.target.value })}
                        aria-invalid={Boolean(errors["delivery.region"])}
                        className={cn(inputClass, "cursor-pointer")}
                      >
                        <option value="">Select region</option>
                        {GHANA_REGIONS.filter((region) => zones.some((zone) => zone.region === region)).map((region) => (
                          <option key={region} value={region}>
                            {region}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Town / city" error={errors["delivery.city"]}>
                      <input
                        name="city"
                        autoComplete="address-level2"
                        value={delivery.city}
                        onChange={(event) => setDelivery({ ...delivery, city: event.target.value })}
                        aria-invalid={Boolean(errors["delivery.city"])}
                        className={inputClass}
                      />
                    </Field>
                    <div className="sm:col-span-2">
                      <Field label="Address" error={errors["delivery.addressLine"]} hint="House number, street, area or GhanaPost GPS address">
                        <input
                          name="addressLine"
                          autoComplete="street-address"
                          value={delivery.addressLine}
                          onChange={(event) => setDelivery({ ...delivery, addressLine: event.target.value })}
                          aria-invalid={Boolean(errors["delivery.addressLine"])}
                          className={inputClass}
                        />
                      </Field>
                    </div>
                    {selectedZone ? (
                      <p className="flex items-center gap-2 text-sm text-espresso/80 sm:col-span-2">
                        <MapPin size={15} strokeWidth={1.4} aria-hidden="true" className="text-gold-deep" />
                        {selectedZone.method === "LOCAL" ? "Local delivery" : "Nationwide delivery"} ·{" "}
                        {formatMoney(selectedZone.feePesewas, { compact: true })}
                        {selectedZone.etaLabel ? ` · ${selectedZone.etaLabel}` : ""}
                      </p>
                    ) : null}
                  </div>
                ) : pickup.address ? (
                  <p className="mt-6 flex items-start gap-2 text-sm text-espresso/80">
                    <MapPin size={15} strokeWidth={1.4} aria-hidden="true" className="mt-0.5 text-gold-deep" />
                    {pickup.address}
                  </p>
                ) : null}

                <div className="mt-5">
                  <Field label="Delivery instructions (optional)" error={errors["delivery.instructions"]}>
                    <textarea
                      name="instructions"
                      rows={3}
                      maxLength={300}
                      value={delivery.instructions}
                      onChange={(event) => setDelivery({ ...delivery, instructions: event.target.value })}
                      className={cn(inputClass, "h-auto py-3")}
                    />
                  </Field>
                </div>
                {isSignedIn && delivery.deliveryMethod === "DELIVERY" ? (
                  <label className="mt-5 flex items-center gap-3 text-sm">
                    <input type="checkbox" checked={saveAddress} onChange={(event) => setSaveAddress(event.target.checked)} className="size-4 accent-espresso" />
                    Save this address to my account
                  </label>
                ) : null}
                <Button className="mt-8 w-full sm:w-auto" size="lg" onClick={continueFromDelivery}>
                  Continue to payment
                </Button>
              </motion.div>
            ) : step > 2 ? (
              <p key="delivery-summary" className="pt-4 text-sm text-espresso/80">
                {delivery.deliveryMethod === "PICKUP" ? "Pickup" : `${delivery.addressLine}, ${delivery.city}, ${delivery.region}`}
              </p>
            ) : null}
          </AnimatePresence>
        </section>

        <section aria-labelledby="step-payment">
          <div id="step-payment">{stepHeader(3, "Payment", false, false)}</div>
          {step === 3 ? (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE_LUXE }} className="pt-7">
              {quoteError ? (
                <p role="alert" className="mb-5 text-sm text-danger">
                  {quoteError}{" "}
                  <Link href="/cart" className="link-underline-static">
                    Review your bag
                  </Link>
                </p>
              ) : null}
              {paymentsReady ? (
                <p className="flex items-start gap-3 text-sm text-espresso/80">
                  <Lock size={16} strokeWidth={1.4} aria-hidden="true" className="mt-0.5 shrink-0 text-gold-deep" />
                  You&apos;ll complete payment securely with Paystack — card or mobile money. We never see or store your card details.
                </p>
              ) : (
                <div role="status" className="border border-gold/50 bg-cream p-5 text-sm leading-relaxed">
                  Online payment is being set up and isn&apos;t available yet.
                  {whatsappUrl ? (
                    <>
                      {" "}
                      Please{" "}
                      <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="link-underline-static">
                        message us on WhatsApp
                      </a>{" "}
                      to complete your order.
                    </>
                  ) : null}
                </div>
              )}
              <Button
                size="lg"
                className="mt-8 w-full"
                onClick={pay}
                disabled={busy || !paymentsReady || !totals || Boolean(quoteError)}
                data-testid="pay-button"
              >
                {redirecting
                  ? "Redirecting to Paystack…"
                  : isPaying
                    ? "Placing your order…"
                    : totals
                      ? `Pay ${formatMoney(totals.totalPesewas)} securely`
                      : "Pay securely"}
              </Button>
              <p className="mt-4 text-center text-xs text-muted">
                By placing your order you agree to our{" "}
                <Link href="/terms" className="link-underline-static">
                  terms
                </Link>{" "}
                and{" "}
                <Link href="/privacy" className="link-underline-static">
                  privacy policy
                </Link>
                .
              </p>
            </motion.div>
          ) : null}
        </section>
      </div>

      <aside className="hidden lg:col-span-5 lg:block">
        <div className="sticky top-28">{summary}</div>
      </aside>
    </div>
  );
}
