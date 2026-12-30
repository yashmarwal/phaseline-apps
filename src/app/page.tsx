import Mark from "@/components/landing/Mark";
import "@/components/landing/landing.css";

const OMNI_URL = process.env.NEXT_PUBLIC_OMNI_URL;

const Arrow = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
);

type App = { name: string; blurb: string; price?: string; per?: string; status: "Live" | "Coming soon" | "Link not set"; href?: string; visual: React.ReactNode; cta: string };

const apps: App[] = [
  {
    name: "Spotter OS",
    blurb: "Gym management: members, fee due dates, payments and free-trial requests.",
    price: "₹999 a month",
    per: "per gym",
    status: "Live",
    href: "/gym",
    cta: "Open Spotter OS",
    visual: <span className="hub-tile"><Mark letters="SO" className="hub-tile-mark hub-logo-so" /></span>,
  },
  {
    name: "Campus Core",
    blurb: "School management: student records, fee collection and receipts for schools and pre-schools.",
    price: "₹5,999 a month",
    per: "per school",
    status: "Coming soon",
    cta: "",
    visual: <span className="hub-tile"><Mark letters="CC" className="hub-tile-mark hub-logo-cc" /></span>,
  },
  {
    name: "Omni B2B",
    blurb: "Phaseline's B2B product. Opens its own site.",
    status: OMNI_URL ? "Live" : "Link not set",
    href: OMNI_URL,
    cta: "Open Omni B2B",
    // eslint-disable-next-line @next/next/no-img-element -- an SVG logo, nothing for the image optimiser to do
    visual: <span className="hub-tile hub-tile-light"><img src="/brand/omni-logo.svg" alt="" width={1818} height={1017} className="hub-tile-logo hub-logo-ob" /></span>,
  },
];

export default function Hub() {
  return (
    <div className="lp auth-lp hub-theme">
      <main className="hub-main">
        <header className="hub-head">
          <p className="hub-kicker">Phaseline</p>
          <h1>Apps for the people who run the place</h1>
          <p>Each app is built for the owner and the front desk, installs from your browser, and is paid for monthly. No app asks your members to log in.</p>
        </header>

        <ul className="hub-list">
          {apps.map((a) => {
            const body = (
              <>
                <span className="hub-visual">{a.visual}</span>
                <span className="hub-body">
                  <span className="hub-name">{a.name}</span>
                  <span className="hub-blurb">{a.blurb}</span>
                </span>
                <span className="hub-foot">
                  <span className="hub-price">{a.price}{a.per && <small>{a.per}</small>}</span>
                  <span className={`hub-chip ${a.status === "Live" ? "hub-chip-live" : ""}`}>{a.status}</span>
                  <span className="hub-go-slot">{a.href && <span className="hub-go" aria-hidden="true"><Arrow /></span>}</span>
                </span>
              </>
            );
            return (
              <li key={a.name}>
                {a.href ? <a href={a.href} className="hub-card" aria-label={`${a.cta}: ${a.blurb}`}>{body}</a> : <div className="hub-card hub-card-off">{body}</div>}
              </li>
            );
          })}
        </ul>

        <footer className="hub-foot-link">
          <a className="tap" href="https://phaseline.in">phaseline.in</a>
        </footer>
      </main>
    </div>
  );
}
