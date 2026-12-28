import Link from "next/link";
import "@/components/landing/landing.css";
import Brand from "@/components/landing/Brand";
import LegalLinks from "@/components/LegalLinks";
import { gymLanding } from "./landing";

/** Log in, sign up and password pages: the landing page's header, palette and card, so the accent matches the site. */
export default function AuthShell({ title, intro, back = true, children }: { title: string; intro?: React.ReactNode; back?: boolean; children: React.ReactNode }) {
  const b = gymLanding.brand;
  return (
    <div className="lp auth-lp">
      <header className="lp-header">
        <div className="lp-wrap lp-header-row lp-header-doc">
          <Link prefetch={false} href="/gym" className="lp-brand" aria-label={`${b.name} home`}><Brand name={b.name} mark={b.mark} /></Link>
          {back && <Link prefetch={false} href="/gym" className="lp-btn lp-btn-quiet lp-btn-sm">Back to the site</Link>}
        </div>
      </header>
      <main className="auth-main">
        <div className="auth-card">
          <h1 className="auth-title">{title}</h1>
          {intro && <p className="auth-intro">{intro}</p>}
          {children}
        </div>
        <LegalLinks className="auth-legal" />
      </main>
    </div>
  );
}
