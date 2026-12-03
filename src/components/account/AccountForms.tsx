"use client";

import { useActionState, useState, useTransition, type ReactNode } from "react";

import { FormField, FormMessage, authInputClass } from "@/components/account/AuthForms";
import { Button } from "@/components/ui/Button";
import { GHANA_REGIONS } from "@/config/store";
import { changePassword, deleteAddress, saveAddress, updateProfile } from "@/lib/account/actions";
import { resendVerification, type AuthFormState } from "@/lib/auth/actions";

const initial: AuthFormState = { status: "idle" };

function errorFor(state: AuthFormState, name: string): string | undefined {
  return state.status === "error" ? state.fieldErrors?.[name] : undefined;
}

export function ProfileForm({
  profile,
}: {
  profile: { firstName: string; lastName: string; phone: string; marketingOptIn: boolean };
}) {
  const [state, action, pending] = useActionState(updateProfile, initial);
  return (
    <form action={action} className="space-y-5" noValidate>
      <FormMessage state={state} />
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField label="First name" name="firstName" error={errorFor(state, "firstName")}>
          <input id="firstName" name="firstName" defaultValue={profile.firstName} autoComplete="given-name" className={authInputClass} />
        </FormField>
        <FormField label="Last name" name="lastName" error={errorFor(state, "lastName")}>
          <input id="lastName" name="lastName" defaultValue={profile.lastName} autoComplete="family-name" className={authInputClass} />
        </FormField>
      </div>
      <FormField label="Phone" name="phone" error={errorFor(state, "phone")} hint="Used for delivery updates.">
        <input id="phone" name="phone" type="tel" defaultValue={profile.phone} autoComplete="tel" placeholder="024 000 0000" className={authInputClass} />
      </FormField>
      <label className="flex items-start gap-3 text-sm text-espresso/80">
        <input type="checkbox" name="marketingOptIn" defaultChecked={profile.marketingOptIn} className="mt-0.5 size-4 accent-espresso" />
        Email me about new arrivals and offers.
      </label>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save details"}
      </Button>
    </form>
  );
}

export function PasswordForm() {
  const [state, action, pending] = useActionState(changePassword, initial);
  return (
    <form action={action} className="space-y-5" noValidate>
      <FormMessage state={state} />
      <FormField label="Current password" name="current" error={errorFor(state, "current")}>
        <input id="current" name="current" type="password" autoComplete="current-password" className={authInputClass} />
      </FormField>
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField label="New password" name="password" error={errorFor(state, "password")}>
          <input id="password" name="password" type="password" autoComplete="new-password" minLength={10} className={authInputClass} />
        </FormField>
        <FormField label="Confirm" name="confirm" error={errorFor(state, "confirm")}>
          <input id="confirm" name="confirm" type="password" autoComplete="new-password" className={authInputClass} />
        </FormField>
      </div>
      <Button type="submit" variant="outline" disabled={pending}>
        {pending ? "Updating…" : "Change password"}
      </Button>
    </form>
  );
}

export function ResendVerificationButton() {
  const [pending, startTransition] = useTransition();
  const [state, setState] = useState<AuthFormState>(initial);
  return (
    <div className="space-y-3">
      <FormMessage state={state} />
      <Button
        variant="link"
        disabled={pending}
        onClick={() => startTransition(async () => setState(await resendVerification()))}
      >
        {pending ? "Sending…" : "Send a new confirmation link"}
      </Button>
    </div>
  );
}

export type AddressFormValues = {
  id?: string;
  label?: string | null;
  firstName: string;
  lastName: string;
  phone: string;
  region: string;
  city: string;
  addressLine: string;
  instructions?: string | null;
  isDefault?: boolean;
};

export function AddressForm({ address, onDone }: { address?: AddressFormValues; onDone?: () => void }) {
  const [state, action, pending] = useActionState(async (prev: AuthFormState, formData: FormData) => {
    const result = await saveAddress(prev, formData);
    if (result.status === "success") onDone?.();
    return result;
  }, initial);
  const prefix = address?.id ?? "new";
  const id = (name: string) => `${prefix}-${name}`;
  return (
    <form action={action} className="space-y-5" noValidate>
      <FormMessage state={state} />
      {address?.id ? <input type="hidden" name="id" value={address.id} /> : null}
      <FormField label="Label (optional)" name={id("label")} error={errorFor(state, "label")}>
        <input id={id("label")} name="label" defaultValue={address?.label ?? ""} placeholder="Home, Office…" className={authInputClass} />
      </FormField>
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField label="First name" name={id("firstName")} error={errorFor(state, "firstName")}>
          <input id={id("firstName")} name="firstName" defaultValue={address?.firstName ?? ""} autoComplete="given-name" className={authInputClass} />
        </FormField>
        <FormField label="Last name" name={id("lastName")} error={errorFor(state, "lastName")}>
          <input id={id("lastName")} name="lastName" defaultValue={address?.lastName ?? ""} autoComplete="family-name" className={authInputClass} />
        </FormField>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField label="Phone" name={id("phone")} error={errorFor(state, "phone")}>
          <input id={id("phone")} name="phone" type="tel" defaultValue={address?.phone ?? ""} autoComplete="tel" className={authInputClass} />
        </FormField>
        <FormField label="Region" name={id("region")} error={errorFor(state, "region")}>
          <select id={id("region")} name="region" defaultValue={address?.region ?? ""} className={authInputClass}>
            <option value="" disabled>
              Choose a region
            </option>
            {GHANA_REGIONS.map((region) => (
              <option key={region} value={region}>
                {region}
              </option>
            ))}
          </select>
        </FormField>
      </div>
      <FormField label="Town / city" name={id("city")} error={errorFor(state, "city")}>
        <input id={id("city")} name="city" defaultValue={address?.city ?? ""} autoComplete="address-level2" className={authInputClass} />
      </FormField>
      <FormField label="Address, landmark or digital address" name={id("addressLine")} error={errorFor(state, "addressLine")}>
        <input id={id("addressLine")} name="addressLine" defaultValue={address?.addressLine ?? ""} autoComplete="street-address" className={authInputClass} />
      </FormField>
      <FormField label="Delivery notes (optional)" name={id("instructions")} error={errorFor(state, "instructions")}>
        <input id={id("instructions")} name="instructions" defaultValue={address?.instructions ?? ""} className={authInputClass} />
      </FormField>
      <label className="flex items-center gap-3 text-sm text-espresso/80">
        <input type="checkbox" name="isDefault" defaultChecked={address?.isDefault} className="size-4 accent-espresso" />
        Use as my default address
      </label>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Save address"}
      </Button>
    </form>
  );
}

export function EditableAddress({ address, summary }: { address: AddressFormValues & { id: string }; summary: ReactNode }) {
  const [editing, setEditing] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (editing) {
    return (
      <div>
        <AddressForm address={address} onDone={() => setEditing(false)} />
        <Button variant="link" className="mt-4" onClick={() => setEditing(false)}>
          Cancel
        </Button>
      </div>
    );
  }
  return (
    <div>
      {summary}
      <div className="mt-5 flex gap-5">
        <Button variant="link" onClick={() => setEditing(true)}>
          Edit
        </Button>
        <Button
          variant="link"
          disabled={pending}
          onClick={() => {
            if (!window.confirm("Remove this address?")) return;
            startTransition(async () => {
              const result = await deleteAddress(address.id);
              if (result.status === "error") setError(result.message);
            });
          }}
        >
          {pending ? "Removing…" : "Remove"}
        </Button>
      </div>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function NewAddress() {
  const [open, setOpen] = useState(false);
  const [formKey, setFormKey] = useState(0);
  if (!open) {
    return (
      <Button variant="outline" onClick={() => setOpen(true)}>
        Add an address
      </Button>
    );
  }
  return (
    <div className="border border-line p-6 sm:p-8">
      <h2 className="mb-6 font-serif text-2xl">New address</h2>
      <AddressForm
        key={formKey}
        onDone={() => {
          setOpen(false);
          setFormKey((value) => value + 1);
        }}
      />
    </div>
  );
}
