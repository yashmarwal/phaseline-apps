// Single list of screens. Add a line when the screen exists, so nothing in the menu is a dead link.
export type NavItem = { href: string; label: string; icon: string; owner?: boolean; exact?: boolean; tab?: boolean; ai?: boolean; bill?: boolean };

export const NAV: NavItem[] = [
  { href: "/gym/app", label: "Overview", icon: "home", exact: true, tab: true },
  { href: "/gym/app/members", label: "Members", icon: "users", tab: true },
  { href: "/gym/app/payments", label: "Payments", icon: "wallet", tab: true },
  { href: "/gym/app/trials", label: "Trials", icon: "ticket" },
  { href: "/gym/app/alerts", label: "Alerts", icon: "bell" },
  { href: "/gym/app/expenses", label: "Expenses", icon: "receipt", owner: true },
  { href: "/gym/app/reports", label: "Reports", icon: "chart", owner: true },
  { href: "/gym/app/staff", label: "Staff", icon: "shield", owner: true },
  { href: "/gym/app/activity", label: "Activity", icon: "list", owner: true },
  { href: "/gym/app/ask", label: "Spotter AI", icon: "ai", owner: true, ai: true },
  { href: "/gym/app/billing", label: "Billing", icon: "wallet", owner: true, bill: true },
  { href: "/gym/app/settings", label: "Settings", icon: "cog", owner: true },
];

const billingOn = () => !!(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET && process.env.RAZORPAY_PLAN_ID);

/** The screens this person may open. Ask only shows when an AI key is set, Billing only when Razorpay is set up. */
export const navFor = (role: string): NavItem[] => NAV.filter((i) => (!i.owner || role === "owner") && (!i.ai || !!process.env.ANTHROPIC_API_KEY) && (!i.bill || billingOn()));
