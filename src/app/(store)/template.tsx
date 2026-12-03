import type { ReactNode } from "react";

/** Re-mounts on every navigation, giving each page a soft fade-in. */
export default function StoreTemplate({ children }: { children: ReactNode }) {
  return <div className="animate-fade-in">{children}</div>;
}
