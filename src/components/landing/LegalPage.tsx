import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";
import Link from "next/link";
import "./landing.css";
import Brand from "./Brand";
import { LegalTabs } from "./LegalTabs";
import type { MarkKey } from "./Mark";
import type { Link as L } from "./types";

// A policy or contact page in the same look as the landing page: ink title band, tabs between the policies, a contents list
// beside the text, numbered sections, one footer. Pass the section headings as <h2> children; they get ids and the contents list.

const textOf = (n: ReactNode): string =>
  Children.toArray(n).map((x) => (typeof x === "string" || typeof x === "number" ? String(x) : isValidElement(x) ? textOf((x as ReactElement<{ children?: ReactNode }>).props.children) : "")).join("");

export default function LegalPage({ brand, home, login, links, title, intro, updated, footer, children }: {
  brand: { name: string; mark: MarkKey; maker: string };
  home: string;
  login: L;
  links: L[];
  title: string;
  intro: string;
  updated: string;
  footer: ReactNode;
  children: ReactNode;
}) {
  const toc: { id: string; text: string }[] = [];
  const body = Children.toArray(children).map((el) => {
    if (isValidElement(el) && el.type === "h2") {
      const id = `s${toc.length + 1}`;
      toc.push({ id, text: textOf((el as ReactElement<{ children?: ReactNode }>).props.children) });
      return cloneElement(el as ReactElement<{ id?: string }>, { id });
    }
    return el;
  });
  const list = (
    <ol>{toc.map((t) => <li key={t.id}><a href={`#${t.id}`}>{t.text}</a></li>)}</ol>
  );
  return (
    <div className="lp">
      <a className="lp-skip" href="#main">Skip to the content</a>
      <header className="lp-header">
        <div className="lp-wrap lp-header-row lp-header-doc">
          <Link prefetch={false} href={home} className="lp-brand" aria-label={`${brand.name} home`}><Brand name={brand.name} mark={brand.mark} /></Link>
          <Link prefetch={false} href={login.href} className="lp-btn lp-btn-quiet lp-btn-sm">{login.label}</Link>
          <Link prefetch={false} href={home} className="lp-btn lp-btn-primary lp-btn-sm"><span className="lp-back-long">Back to {brand.name}</span><span className="lp-back-short">Back</span></Link>
        </div>
      </header>
      <main id="main">
        <section className="lp-hero lp-doc-hero">
          <div className="lp-wrap">
            <p className="lp-kicker">Legal and contact</p>
            <h1>{title}</h1>
            <p className="lp-lead">{intro}</p>
            <p className="lp-doc-date">Last updated {updated}</p>
          </div>
        </section>
        <LegalTabs links={links} />
        <section className="lp-section lp-doc-section">
          <div className="lp-wrap lp-doc-grid">
            {toc.length > 3 && (
              <aside className="lp-toc" aria-label="On this page">
                <p className="lp-toc-h">On this page</p>
                {list}
              </aside>
            )}
            <div className="lp-doc-main">
              {toc.length > 3 && (
                <details className="lp-toc-m">
                  <summary>On this page</summary>
                  {list}
                </details>
              )}
              <article className="lp-doc">{body}</article>
            </div>
          </div>
        </section>
      </main>
      <footer className="lp-footer">
        <div className="lp-wrap lp-doc-foot">
          <Link prefetch={false} href={home} className="lp-brand lp-brand-light"><Brand name={brand.name} mark={brand.mark} /></Link>
          <nav aria-label="Policies"><ul>{links.map((l) => <li key={l.href}><Link prefetch={false} href={l.href}>{l.label}</Link></li>)}</ul></nav>
          <div>{footer}</div>
        </div>
        <div className="lp-wrap lp-footer-base"><span>© 2026 {brand.maker}. All rights reserved.</span><span>{brand.name} is a product of {brand.maker}.</span></div>
      </footer>
    </div>
  );
}
