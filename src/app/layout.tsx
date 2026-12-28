import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Phaseline Apps", template: "%s | Phaseline Apps" },
  description: "Management apps for gyms, by Phaseline.",
  metadataBase: new URL(process.env.APP_URL ?? "http://localhost:3000"),
  applicationName: "Phaseline Apps",
  openGraph: { type: "website", siteName: "Phaseline Apps", title: "Phaseline Apps", description: "Management apps for gyms, by Phaseline." },
  manifest: "/manifest.webmanifest",
  icons: { apple: "/gym/icon/180" },
  appleWebApp: { capable: true, title: "Phaseline Apps", statusBarStyle: "default" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", colorScheme: "light" };

// No cookie or database read here: every page that does not need the signed-in gym stays a plain page the CDN can cache.
// The gym theme is added by the signed-in layout (src/app/gym/app/layout.tsx).
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
