import type { Metadata } from "next";
import type { ReactNode } from "react";

import { AdminShell } from "@/components/admin/AdminShell";
import { getStoreSettings } from "@/lib/content/queries";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · Admin" },
  robots: { index: false, follow: false },
};

/** Static chrome only — every admin page checks staff access itself, inside its own Suspense boundary. */
export default async function AdminPanelLayout({ children }: { children: ReactNode }) {
  const settings = await getStoreSettings();
  return <AdminShell storeName={settings.storeName}>{children}</AdminShell>;
}
