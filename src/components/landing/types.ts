import type { ReactNode } from "react";
import type { IconName } from "./Icon";
import type { MarkKey } from "./Mark";

export type Link = { label: string; href: string };
/** A product screen: a desktop crop (1650x1032) and a phone crop (780x1120) of the same screen. */
export type Shot = { desk: string; phone: string; alt: string };

/** Everything one app's landing page says. The layout, colours and behaviour live in Landing.tsx and landing.css. */
export type LandingConfig = {
  brand: { name: string; home: string; mark: MarkKey; blurb: string; maker: string; address?: string; urlLabel: string };
  nav: Link[];
  login: Link;
  cta: Link;
  hero: { kicker: string; kickerIcon?: IconName; title: string; lead: string; secondary: Link; ticks: string[]; shot: Shot; overlay: { src: string; alt: string }; caption: string };
  trust: { icon: IconName; text: string }[];
  problems: { id: string; kicker: string; title: string; lead: string; cols: [string, string, string]; rows: [string, string, string][] };
  proof: { id: string; kicker: string; title: string; lead: string; rows: { kicker: string; title: string; body: string[]; points?: string[]; shot: Shot; caption: ReactNode }[] };
  film?: { id: string; kicker: string; title: string; lead: string; src: string; poster: string; width: number; height: number; note: string; transcript: string[] };
  spotlight?: { id: string; kicker: string; title: string; lead: string; points: string[]; phone: string; alt: string; caption: string };
  steps: { id: string; kicker: string; title: string; items: { title: string; body: string }[] };
  safety: { id: string; kicker: string; title: string; lead: string; items: { icon: IconName; title: string; body: string }[]; link: Link };
  who: { kicker: string; title: string; rows: { title: string; body: string }[]; not: ReactNode; also: { kicker: string; title: string; rows: { icon: IconName; title: string; body: string }[] } };
  faq: { id: string; kicker: string; title: string; lead: ReactNode; items: { q: string; a: string }[] };
  price: { id: string; kicker: string; title: string; figure: string; unit: string; points: { strong: string; text: string; link?: Link }[]; cta: Link; second: Link };
  close: { title: string; lead: string; cta: Link; second: Link };
  footer: { product: Link[]; legal: Link[]; contact: ReactNode };
};
