// Each gym's free-trial page lives on its own address: <gym-name>.<TRIAL_DOMAIN>, like name.phaseline.in.
// No "server-only" here: next.config.ts also imports this file.

/** Names that already mean something on phaseline.in, so no gym may take them as its address. */
export const RESERVED = ["www", "app", "gym", "gyms", "omni", "mail", "email", "api", "admin", "blog", "docs", "help", "support", "status", "static", "assets", "cdn", "login", "signup", "dev", "staging", "test", "phaseline", "ns1", "ns2", "smtp", "ftp"];

/** A web-address label: lowercase letters, digits and single hyphens, never starting or ending with one. */
export function cleanLabel(s: string, max = 40): string {
  return s.slice(0, max).replace(/^-+|-+$/g, "");
}

/** The public trial address for a gym, or null when TRIAL_DOMAIN is not set (then the /gym/t/<name> path is used). */
export function trialUrl(slug: string, domain = process.env.TRIAL_DOMAIN): string | null {
  if (!domain || RESERVED.includes(slug)) return null;
  const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(domain);
  return `${local ? "http" : "https"}://${slug}.${domain}`;
}
