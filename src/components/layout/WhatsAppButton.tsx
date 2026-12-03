import { WhatsAppIcon } from "@/components/ui/icons";
import { getStoreSettings } from "@/lib/content/queries";
import { whatsappLink } from "@/lib/utils";

/** Floating WhatsApp shortcut for customer support. Hidden when no number is configured. */
export async function WhatsAppButton() {
  const settings = await getStoreSettings();
  const href = whatsappLink(settings.whatsappNumber, `Hello ${settings.storeName}, I have a question.`);
  if (!href) return null;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Chat with ${settings.storeName} on WhatsApp`}
      className="group fixed bottom-24 right-4 z-40 flex size-12 items-center justify-center rounded-full bg-espresso text-cream shadow-[0_18px_40px_-16px_rgba(33,25,22,0.7)] transition-transform duration-500 ease-luxe hover:-translate-y-0.5 lg:bottom-8 lg:right-8 lg:size-14"
    >
      <WhatsAppIcon size={22} />
      <span className="pointer-events-none absolute right-full mr-3 hidden whitespace-nowrap bg-espresso px-3 py-2 text-[0.6875rem] uppercase tracking-[0.18em] text-cream opacity-0 transition-opacity duration-300 group-hover:opacity-100 lg:block">
        Chat with us
      </span>
    </a>
  );
}
