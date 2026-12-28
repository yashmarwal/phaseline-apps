// Who we are, as shown on the legal pages. The defaults are what is already public on the Phaseline site;
// set these in the environment for the registered details (legal name, registered address, grievance officer).
export const LEGAL = {
  name: process.env.LEGAL_NAME || "Phaseline Technologies",
  address: process.env.LEGAL_ADDRESS || "Delhi, India",
  email: process.env.SUPPORT_EMAIL || "connect@phaseline.in",
  phone: process.env.SUPPORT_PHONE || "+91 85954 75007",
  hours: "9 AM to 8 PM, Monday to Saturday",
  officer: process.env.GRIEVANCE_OFFICER || "",
  officerEmail: process.env.GRIEVANCE_EMAIL || process.env.SUPPORT_EMAIL || "connect@phaseline.in",
  updated: "24 December 2026",
};

export const LEGAL_LINKS = [
  { href: "/gym/privacy", label: "Privacy policy" },
  { href: "/gym/terms", label: "Terms of service" },
  { href: "/gym/refunds", label: "Cancellation and refunds" },
  { href: "/gym/contact", label: "Contact and complaints" },
] as const;
