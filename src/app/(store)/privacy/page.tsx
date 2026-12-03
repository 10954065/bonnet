import type { Metadata } from "next";

import { PolicyPage } from "@/components/editorial/PolicyPage";
import { getStoreSettings } from "@/lib/content/queries";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How we collect, use and protect your personal information.",
  alternates: { canonical: "/privacy" },
};

export default async function PrivacyPage() {
  const settings = await getStoreSettings();
  const contact = settings.contactEmail ?? "our customer care team";

  return (
    <PolicyPage
      title="Privacy policy"
      intro={`This policy explains what personal information ${settings.storeName} collects, why, and the choices you have. We process personal data in line with Ghana's Data Protection Act, 2012 (Act 843).`}
      updated="3 December 2026"
      sections={[
        {
          heading: "Information we collect",
          body: (
            <ul>
              <li>Order details: your name, email, phone number and delivery address.</li>
              <li>Account details if you create an account: your email and a securely hashed password.</li>
              <li>Newsletter sign-ups: your email address and the consent you gave.</li>
              <li>Basic technical data needed to run and secure the site, such as IP address for fraud and abuse prevention.</li>
            </ul>
          ),
        },
        {
          heading: "Payments",
          body: (
            <p>
              Payments are processed by Paystack. We never see or store your full card details; Paystack handles them under
              its own security and privacy commitments.
            </p>
          ),
        },
        {
          heading: "How we use your information",
          body: (
            <ul>
              <li>To process, deliver and support your orders.</li>
              <li>To send order confirmations and service messages.</li>
              <li>To send marketing emails, only if you have opted in. You can unsubscribe at any time.</li>
              <li>To keep the store secure and prevent fraud.</li>
            </ul>
          ),
        },
        {
          heading: "Sharing",
          body: (
            <p>
              We share information only with the service providers needed to run the store — payment processing (Paystack),
              email delivery, hosting and delivery partners — and never sell your personal information.
            </p>
          ),
        },
        {
          heading: "Cookies",
          body: (
            <p>
              We use essential cookies to keep your bag and sign-in working. We do not use advertising cookies.
            </p>
          ),
        },
        {
          heading: "Your rights",
          body: (
            <p>
              You can ask to access, correct or delete your personal information by contacting {contact}. You can update your
              account details and saved addresses at any time from your account.
            </p>
          ),
        },
      ]}
    />
  );
}
