import Link from "next/link";
import "./landing.css";
import Icon from "./Icon";
import Brand from "./Brand";
import Effects from "./Effects";
import FilmPlayer from "./FilmPlayer";
import type { LandingConfig, Shot } from "./types";

// One landing-page layout for every Phaseline app, modelled on the OmniB2B site: dark hero with the product on screen, a strip
// of true facts, a problem table, proof rows built on real screens, safety, a first-day timeline, FAQ, one price, a closing call.
// Copy and pictures come from a LandingConfig; nothing app-specific lives here.

const FRAME = { desk: { w: 1650, h: 1032 }, phone: { w: 780, h: 1600 } };

function Picture({ shot, eager = false }: { shot: Shot; eager?: boolean }) {
  return (
    <picture>
      <source media="(max-width: 699px)" srcSet={shot.phone} width={FRAME.phone.w} height={FRAME.phone.h} />
      <img src={shot.desk} alt={shot.alt} width={FRAME.desk.w} height={FRAME.desk.h} decoding="async" {...(eager ? { fetchPriority: "high" as const } : { loading: "lazy" as const })} />
    </picture>
  );
}

function Frame({ shot, url, eager }: { shot: Shot; url: string; eager?: boolean }) {
  return (
    <div className="lp-frame">
      <div className="lp-frame-bar" aria-hidden="true"><span>{url}</span></div>
      <Picture shot={shot} eager={eager} />
    </div>
  );
}

function Head({ kicker, title, lead, id }: { kicker: string; title: string; lead?: React.ReactNode; id?: string }) {
  return (
    <div className="lp-head lp-reveal" id={id}>
      <p className="lp-kicker">{kicker}</p>
      <h2>{title}</h2>
      {lead && <p className="lp-lead">{lead}</p>}
    </div>
  );
}

export default function Landing({ c }: { c: LandingConfig }) {
  const { brand: b } = c;
  const brand = <Brand name={b.name} mark={b.mark} />;
  return (
    <div className="lp">
      {[400, 600, 700].map((w) => <link key={w} rel="preload" href={`/fonts/inter/inter-latin-${w}-normal.woff2`} as="font" type="font/woff2" crossOrigin="anonymous" />)}
      <a className="lp-skip" href="#main">Skip to the content</a>
      <header className="lp-header">
        <div className="lp-wrap lp-header-row">
          <Link prefetch={false} href={b.home} className="lp-brand" aria-label={`${b.name} home`}>{brand}</Link>
          <nav className="lp-nav" aria-label="Main">
            {c.nav.map((l) => <a key={l.href} href={l.href}>{l.label}</a>)}
          </nav>
          <div className="lp-actions-top">
            <Link prefetch={false} className="lp-btn lp-btn-quiet" href={c.login.href}>{c.login.label}</Link>
            <Link prefetch={false} className="lp-btn lp-btn-primary lp-btn-sm" href={c.cta.href}>{c.cta.label}</Link>
          </div>
          <details className="lp-menu">
            <summary>Menu</summary>
            <nav aria-label="Main menu">
              {c.nav.map((l) => <a key={l.href} href={l.href}>{l.label}</a>)}
              <Link prefetch={false} href={c.login.href}>{c.login.label}</Link>
            </nav>
          </details>
        </div>
      </header>

      <main id="main">
        <section className="lp-hero">
          <div className="lp-wrap lp-hero-grid">
            <div>
              <p className={`lp-kicker${c.hero.kickerIcon ? " lp-kicker-icon" : ""}`}>{c.hero.kickerIcon && <Icon name={c.hero.kickerIcon} />}{c.hero.kicker}</p>
              <h1>{c.hero.title}</h1>
              <p className="lp-lead">{c.hero.lead}</p>
              <div className="lp-actions">
                <Link prefetch={false} className="lp-btn lp-btn-accent" href={c.cta.href} data-cta>{c.cta.label}</Link>
                <a className="lp-btn lp-btn-ghost" href={c.hero.secondary.href}>{c.hero.secondary.label}</a>
              </div>
              <ul className="lp-ticks">
                {c.hero.ticks.map((t) => <li key={t}><Icon name="check" />{t}</li>)}
              </ul>
            </div>
            <figure className="lp-hero-art">
              <Frame shot={c.hero.shot} url={b.urlLabel} eager />
              <div className="lp-overlay" aria-hidden="false">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={c.hero.overlay.src} alt={c.hero.overlay.alt} width={FRAME.phone.w} height={FRAME.phone.h} loading="lazy" decoding="async" />
              </div>
              {c.hero.caption && <figcaption>{c.hero.caption}</figcaption>}
            </figure>
          </div>
        </section>

        <section className="lp-trust" aria-label="Facts about the app">
          <ul className="lp-wrap">
            {c.trust.map((t) => <li key={t.text}><Icon name={t.icon} /><span>{t.text}</span></li>)}
          </ul>
        </section>

        <section className="lp-section lp-mist" id={c.problems.id}>
          <div className="lp-wrap">
            <Head kicker={c.problems.kicker} title={c.problems.title} lead={c.problems.lead} />
            <table className="lp-table lp-reveal">
              <thead><tr>{c.problems.cols.map((h, i) => <th key={h} scope="col" className={i === 2 ? "lp-us" : ""}>{h}</th>)}</tr></thead>
              <tbody>
                {c.problems.rows.map((r) => (
                  <tr key={r[0]}>
                    <th scope="row">{r[0]}</th>
                    <td data-label={c.problems.cols[1]} className="lp-them">{r[1]}</td>
                    <td data-label={c.problems.cols[2]} className="lp-us">{r[2]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="lp-section" id={c.proof.id}>
          <div className="lp-wrap">
            <Head kicker={c.proof.kicker} title={c.proof.title} lead={c.proof.lead} />
            {c.proof.rows.map((r, i) => (
              <div key={r.title} className={`lp-proof lp-reveal${i % 2 ? " lp-flip" : ""}`}>
                <div className="lp-proof-text">
                  <p className="lp-kicker">{r.kicker}</p>
                  <h3>{r.title}</h3>
                  {r.body.map((p) => <p key={p}>{p}</p>)}
                  {r.points && <ol className="lp-points">{r.points.map((p) => <li key={p}>{p}</li>)}</ol>}
                </div>
                <figure>
                  <Frame shot={r.shot} url={b.urlLabel} />
                  <figcaption>{r.caption}</figcaption>
                </figure>
              </div>
            ))}
          </div>
        </section>

        {c.film && (
          <section className="lp-section lp-ink" id={c.film.id}>
            <div className="lp-wrap">
              <Head kicker={c.film.kicker} title={c.film.title} lead={c.film.lead} />
              <figure className="lp-film lp-reveal">
                <FilmPlayer src={c.film.src} poster={c.film.poster} width={c.film.width} height={c.film.height} />
                <figcaption>{c.film.note}</figcaption>
                <details className="lp-transcript">
                  <summary>Read the walk-through as text</summary>
                  <ol>{c.film.transcript.map((t) => <li key={t}>{t}</li>)}</ol>
                </details>
              </figure>
            </div>
          </section>
        )}

        {c.spotlight && (
          <section className="lp-section lp-mist" id={c.spotlight.id}>
            <div className="lp-wrap lp-spot">
              <div className="lp-reveal">
                <p className="lp-kicker">{c.spotlight.kicker}</p>
                <h2>{c.spotlight.title}</h2>
                <p className="lp-lead">{c.spotlight.lead}</p>
                <ul className="lp-ticks">{c.spotlight.points.map((p) => <li key={p}><Icon name="check" />{p}</li>)}</ul>
              </div>
              <figure className="lp-reveal">
                <div className="lp-phone">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={c.spotlight.phone} alt={c.spotlight.alt} width={FRAME.phone.w} height={FRAME.phone.h} loading="lazy" decoding="async" />
                </div>
                <figcaption>{c.spotlight.caption}</figcaption>
              </figure>
            </div>
          </section>
        )}

        <section className="lp-section" id={c.steps.id}>
          <div className="lp-wrap lp-split">
            <Head kicker={c.steps.kicker} title={c.steps.title} />
            <ol className="lp-steps lp-reveal">
              {c.steps.items.map((s) => <li key={s.title}><b>{s.title}</b><span>{s.body}</span></li>)}
            </ol>
          </div>
        </section>

        <section className="lp-section lp-mist" id={c.safety.id}>
          <div className="lp-wrap">
            <Head kicker={c.safety.kicker} title={c.safety.title} lead={c.safety.lead} />
            <ul className="lp-safety lp-reveal">
              {c.safety.items.map((s) => <li key={s.title}><Icon name={s.icon} /><h3>{s.title}</h3><p>{s.body}</p></li>)}
            </ul>
            <p className="lp-more"><Link prefetch={false} className="lp-textlink" href={c.safety.link.href}>{c.safety.link.label}</Link></p>
          </div>
        </section>

        <section className="lp-section">
          <div className="lp-wrap lp-split lp-split-even">
            <div className="lp-reveal">
              <p className="lp-kicker">{c.who.kicker}</p>
              <h2>{c.who.title}</h2>
              <ul className="lp-rows">{c.who.rows.map((r) => <li key={r.title}><b>{r.title}</b><span>{r.body}</span></li>)}</ul>
              <p className="lp-note">{c.who.not}</p>
            </div>
            <div className="lp-reveal">
              <p className="lp-kicker">{c.who.also.kicker}</p>
              <h2>{c.who.also.title}</h2>
              <ul className="lp-rows lp-rows-icon">{c.who.also.rows.map((r) => <li key={r.title}><Icon name={r.icon} /><div><b>{r.title}</b><span>{r.body}</span></div></li>)}</ul>
            </div>
          </div>
        </section>

        <section className="lp-section lp-mist" id={c.faq.id}>
          <div className="lp-wrap lp-split">
            <div className="lp-reveal">
              <p className="lp-kicker">{c.faq.kicker}</p>
              <h2>{c.faq.title}</h2>
              <p className="lp-lead lp-lead-sm">{c.faq.lead}</p>
            </div>
            <div className="lp-faq lp-reveal">
              {c.faq.items.map((f) => (
                <details key={f.q} name="faq">
                  <summary>{f.q}<Icon name="chevron" /></summary>
                  <p>{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="lp-section lp-ink" id={c.price.id}>
          <div className="lp-wrap lp-split lp-price">
            <div className="lp-reveal">
              <p className="lp-kicker">{c.price.kicker}</p>
              <h2>{c.price.title}</h2>
              <p className="lp-figure"><span>{c.price.figure}</span> {c.price.unit}</p>
              <div className="lp-actions">
                <Link prefetch={false} className="lp-btn lp-btn-accent" href={c.price.cta.href} data-cta>{c.price.cta.label}</Link>
                <Link prefetch={false} className="lp-btn lp-btn-ghost" href={c.price.second.href}>{c.price.second.label}</Link>
              </div>
            </div>
            <ul className="lp-promises lp-reveal">
              {c.price.points.map((p) => (
                <li key={p.strong}><Icon name="check" /><span><b>{p.strong}</b> {p.text}{p.link && <> <Link prefetch={false} href={p.link.href}>{p.link.label}</Link></>}</span></li>
              ))}
            </ul>
          </div>
        </section>

        <section className="lp-section lp-tint lp-close">
          <div className="lp-wrap lp-close-row lp-reveal">
            <div>
              <h2>{c.close.title}</h2>
              <p className="lp-lead lp-lead-sm">{c.close.lead}</p>
            </div>
            <div className="lp-actions">
              <Link prefetch={false} className="lp-btn lp-btn-primary" href={c.close.cta.href} data-cta>{c.close.cta.label}</Link>
              <Link prefetch={false} className="lp-btn lp-btn-secondary" href={c.close.second.href}>{c.close.second.label}</Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="lp-footer">
        <div className="lp-wrap lp-footer-grid">
          <div>
            <Link prefetch={false} href={b.home} className="lp-brand lp-brand-light">{brand}</Link>
            <p>{b.blurb}</p>
            <p className="lp-legal">{b.name} is a product of {b.maker}.</p>
            {b.address && <p className="lp-legal">{b.address}</p>}
          </div>
          <nav aria-label="Product"><h2>Product</h2><ul>{c.footer.product.map((l) => <li key={l.href}><a href={l.href}>{l.label}</a></li>)}</ul></nav>
          <nav aria-label="Legal"><h2>Policies</h2><ul>{c.footer.legal.map((l) => <li key={l.href}><Link prefetch={false} href={l.href}>{l.label}</Link></li>)}</ul></nav>
          <div><h2>Contact</h2>{c.footer.contact}</div>
        </div>
        <div className="lp-wrap lp-footer-base"><span>© 2026 {b.maker}. All rights reserved.</span><span>Prices in Indian rupees.</span></div>
      </footer>

      <div className="lp-sticky" aria-hidden="true">
        <Link prefetch={false} className="lp-btn lp-btn-primary" href={c.cta.href} tabIndex={-1}>{c.cta.label}</Link>
      </div>
      <Effects />
    </div>
  );
}
