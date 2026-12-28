"use client";
import { logout } from "@/app/actions";

/** Log out, and delete the pages this phone saved for offline use, so the next person cannot open them. */
export default function LogoutForm({ children }: { children: React.ReactNode }) {
  return (
    <form action={logout} onSubmit={() => { navigator.serviceWorker?.controller?.postMessage("clear"); window.caches?.keys().then((ks) => ks.filter((k) => k.startsWith("pl-")).forEach((k) => window.caches.delete(k))); }}>
      {children}
    </form>
  );
}
