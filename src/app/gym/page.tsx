import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { GYM_PRICE_LABEL, GYM_PRICE_RUPEES } from "@/lib/pricing";
import Landing from "@/components/landing/Landing";
import { gymLanding } from "./landing";

export const metadata: Metadata = {
  title: "Spotter OS: gym management for owners and the front desk",
  description: `Record payments, see overdue members and fees due this week, and call or WhatsApp in one tap. ${GYM_PRICE_LABEL} a month, cancel any time.`,
  alternates: { canonical: "/gym" },
  openGraph: { type: "website", siteName: "Spotter OS", title: "Spotter OS: every fee recorded, every overdue member one tap away", description: `Gym management for the owner and the front desk. ${GYM_PRICE_LABEL} a month.`, url: "/gym", images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Phaseline Apps: management apps for gyms and schools" }] },
  twitter: { card: "summary_large_image", images: ["/opengraph-image"] },
};

export default async function GymLanding() {
  // the page must stay up even if the database is down; it only needs the session to send logged-in owners straight to the app
  if (await getSession().catch(() => null)) redirect("/gym/app");
  const ld = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "Spotter OS",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web, installable on Android, iPhone and computers",
    description: "Gym management for the owner and the front desk: members, fee due dates, payments, alerts and free-trial requests.",
    offers: { "@type": "Offer", price: String(GYM_PRICE_RUPEES), priceCurrency: "INR", description: "Per month, paid by autopay" },
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <Landing c={gymLanding} />
    </>
  );
}
