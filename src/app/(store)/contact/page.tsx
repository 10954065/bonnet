import { Mail, MapPin, Phone, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { PageIntro } from "@/components/editorial/PageIntro";
import { Reveal } from "@/components/motion/Reveal";
import { buttonClasses } from "@/components/ui/Button";
import { InstagramIcon, WhatsAppIcon } from "@/components/ui/icons";
import { getStoreSettings } from "@/lib/content/queries";
import { whatsappLink } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Contact & Customer Care",
  description: "Get in touch about orders, delivery, sizing and returns.",
  alternates: { canonical: "/contact" },
};

const faqs = [
  {
    q: "How do I choose a bonnet size?",
    a: "Our standard bonnets fit most hairstyles. For long braids, locs or a lot of volume, choose an oversized style or the XL size where offered.",
  },
  {
    q: "How long does delivery take?",
    a: "Local delivery is usually 1–2 business days and nationwide delivery 2–5 business days once your order is dispatched. See our shipping page for details.",
  },
  {
    q: "Which payment methods do you accept?",
    a: "We accept cards and mobile money through Paystack's secure checkout.",
  },
  {
    q: "Can I change or cancel my order?",
    a: "Contact us as soon as possible. If your order has not been dispatched, we will do our best to help.",
  },
];

export default async function ContactPage() {
  const settings = await getStoreSettings();
  const whatsapp = whatsappLink(settings.whatsappNumber, `Hello ${settings.storeName}, I have a question.`);

  return (
    <div className="container-luxe pb-24 pt-16 lg:pb-36 lg:pt-24">
      <PageIntro
        eyebrow="Customer care"
        title="We're here to help."
        intro="Questions about an order, delivery or choosing the right piece? Reach us on WhatsApp for the quickest reply, or by email."
      />

      <div className="mt-16 grid gap-16 lg:mt-24 lg:grid-cols-12">
        <Reveal className="space-y-8 lg:col-span-5">
          {whatsapp ? (
            <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={buttonClasses({ size: "lg", className: "w-full sm:w-auto" })}>
              <WhatsAppIcon size={18} /> Chat on WhatsApp
            </a>
          ) : null}
          <ul className="space-y-5 border-t border-line pt-8 text-[0.97rem]">
            {settings.contactEmail ? (
              <li className="flex items-center gap-4">
                <Mail size={18} strokeWidth={1.25} aria-hidden="true" className="text-gold-deep" />
                <a href={`mailto:${settings.contactEmail}`} className="link-underline">
                  {settings.contactEmail}
                </a>
              </li>
            ) : null}
            {settings.contactPhone ? (
              <li className="flex items-center gap-4">
                <Phone size={18} strokeWidth={1.25} aria-hidden="true" className="text-gold-deep" />
                <a href={`tel:${settings.contactPhone.replace(/\s/g, "")}`} className="link-underline">
                  {settings.contactPhone}
                </a>
              </li>
            ) : null}
            {settings.businessAddress ? (
              <li className="flex items-center gap-4">
                <MapPin size={18} strokeWidth={1.25} aria-hidden="true" className="text-gold-deep" />
                <span>{settings.businessAddress}</span>
              </li>
            ) : null}
            {settings.instagramUrl ? (
              <li className="flex items-center gap-4">
                <InstagramIcon size={18} className="text-gold-deep" />
                <a href={settings.instagramUrl} target="_blank" rel="noopener noreferrer" className="link-underline">
                  Instagram
                </a>
              </li>
            ) : null}
          </ul>
          <p className="text-sm text-muted">
            Looking for an order? Use <Link href="/order-lookup" className="link-underline-static">order lookup</Link> or sign
            in to <Link href="/account/orders" className="link-underline-static">your account</Link>.
          </p>
        </Reveal>

        <div className="lg:col-span-6 lg:col-start-7">
          <h2 className="font-serif text-title">Frequently asked</h2>
          <div className="mt-8 border-t border-line">
            {faqs.map((faq) => (
              <details key={faq.q} className="group border-b border-line">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-6 font-serif text-xl [&::-webkit-details-marker]:hidden">
                  {faq.q}
                  <Plus size={18} strokeWidth={1.25} aria-hidden="true" className="shrink-0 transition-transform duration-500 group-open:rotate-45" />
                </summary>
                <p className="pb-6 pr-10 text-[0.97rem] leading-relaxed text-espresso/80">{faq.a}</p>
              </details>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
