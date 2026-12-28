import Link from "next/link";
import { LEGAL, LEGAL_LINKS } from "@/lib/legal";
import { GYM_PRICE_LABEL } from "@/lib/pricing";
import type { LandingConfig } from "@/components/landing/types";

// What the Spotter OS landing page says. Every claim here is something the built app does; the pictures are a demo gym with sample members.
const L = "/landing";

export const gymLanding: LandingConfig = {
  brand: {
    name: "Spotter OS",
    home: "/gym",
    mark: "SO",
    urlLabel: "app.phaseline.in/gym",
    blurb: "Member records, fee due dates, payments and follow-up for gym owners and their front desk.",
    maker: LEGAL.name,
    address: LEGAL.address,
  },
  nav: [
    { label: "What it does", href: "#features" },
    { label: "First day", href: "#first-day" },
    { label: "Safety", href: "#safety" },
    { label: "Pricing", href: "#price" },
    { label: "Questions", href: "#faq" },
    { label: "Contact", href: "/gym/contact" },
  ],
  login: { label: "Log in", href: "/gym/login" },
  cta: { label: "Create your gym", href: "/gym/signup" },

  hero: {
    kicker: "Gym management for owners in India",
    title: "Every fee recorded. Every overdue member one tap away.",
    lead: "For gym owners and the front desk: record a payment and the next due date follows the member's own cycle, overdue fees are listed longest first, and the WhatsApp reminder is already written for you to send.",
    secondary: { label: "See how it works", href: "#features" },
    ticks: [`${GYM_PRICE_LABEL} a month, paid by autopay`, "No free trial, and you see the price first", "Cancel any time"],
    shot: { desk: `${L}/d-overview.jpg`, phone: `${L}/p-overview.jpg`, alt: "The Today screen of a gym: 12 overdue fees, 2 due in 3 days, 1 birthday this week, ₹3,02,700 collected this month, and the first members to chase with Call, WhatsApp and Record payment buttons." },
    overlay: { src: `${L}/p-alerts.jpg`, alt: "The Alerts screen on a phone, listing overdue members with Call, WhatsApp and Record payment buttons." },
    caption: "",
  },

  trust: [
    { icon: "users", text: "Made for gym owners and the front desk" },
    { icon: "phone", text: "Call or WhatsApp an overdue member in one tap" },
    { icon: "card", text: "Subscription paid by monthly autopay" },
    { icon: "lock", text: "Each gym's records kept apart from every other gym's" },
    { icon: "download", text: "Your data is yours: export it any time" },
    { icon: "grid", text: "Works on a phone, a tablet and a computer" },
  ],

  problems: {
    id: "problems",
    kicker: "What goes wrong at the desk, and what changes",
    title: "The problems that cost a gym money every month",
    lead: "None of them is about training. Here is each one with a register or Excel sheet, and with Spotter OS.",
    cols: ["The problem", "With a register or Excel", "With Spotter OS"],
    rows: [
      ["Fees slip because nobody has time to chase", "You remember who owes what, or scroll a sheet", "Overdue and due-soon members are listed longest first, each with Call and a WhatsApp reminder already written"],
      ["The due date drifts when a member pays late", "Retyped by hand, usually counted from the day they paid", "The next due date follows the member's own billing cycle, whichever day they pay"],
      ["You cannot tell if this month is up or down", "Add up the sheet at month end", "Collected this month, the last 12 months, and what you spent, on one screen"],
      ["A trial enquiry gets forgotten", "A number on a slip of paper", "A free-trial page for your gym. Each request waits in a Trials list until you call, then becomes a member in one tap"],
      ["Staff can see and change more than they should", "One shared file that everyone can edit", "Staff logins. Billing, expenses and settings stay with the owner"],
    ],
  },

  proof: {
    id: "features",
    kicker: "See it working",
    title: "The screens you will use every day",
    lead: "Members, payments and follow-up, exactly as the owner and the front desk see them.",
    rows: [
      {
        kicker: "Members and due dates",
        title: "Every member, and the day their fee is due",
        body: ["Add a member with a photo and a plan of 1, 3, 6 or 12 months. When someone pays late, the next due date still follows their original cycle, so it does not drift a week later every month."],
        points: ["Each member carries a tag: paid till a date, due soon, or overdue by a number of days.", "Search by name, member number or phone.", "Filters for fee due, unpaid, due soon, new this month, paused and left."],
        shot: { desk: `${L}/d-members.jpg`, phone: `${L}/p-members.jpg`, alt: "The Members list: each member with a plan, last amount and a fee status such as Paid till 13 Mar 2027 or Overdue 7 days." },
        caption: <><b>The Members list.</b> Tags are worked out from each member&apos;s last payment and plan.</>,
      },
      {
        kicker: "Payments",
        title: "Record a payment in seconds, see the month at a glance",
        body: ["Pick the member, enter the amount and how they paid. Collected this month and the last 12 months sit above the list, so the number you check most is already on the screen."],
        points: ["Edit or delete a payment that was entered wrongly.", "Download the list as a spreadsheet for your accountant.", "Expenses go in the same way, and each month shows what you collected against what you spent."],
        shot: { desk: `${L}/d-payments.jpg`, phone: `${L}/p-payments.jpg`, alt: "The Payments screen: collected this month, the last 12 months, a bar chart of money collected each month and a list of recent payments." },
        caption: <><b>Payments.</b> The chart is money collected each month for the last year.</>,
      },
      {
        kicker: "Follow-up",
        title: "Chase fees without typing a message",
        body: ["Alerts lists overdue and due-soon members, longest overdue first, with filters for fees, birthdays and free-trial requests.", "Tap WhatsApp and it opens with the reminder already written. You press send. The app never sends anything on its own, and members never get a message from us."],
        points: ["Each row shows how many days overdue and what the member last paid.", "Call opens your phone's dialler.", "Record payment is on the same row, so the alert clears when they pay."],
        shot: { desk: `${L}/d-alerts.jpg`, phone: `${L}/p-alerts.jpg`, alt: "The Alerts screen: fee overdue members listed longest first, each with Call, WhatsApp and Record payment buttons." },
        caption: <><b>Alerts.</b> These are for you only. Members never see this app.</>,
      },
    ],
  },

  film: {
    id: "walkthrough",
    kicker: "Watch it",
    title: "A minute at the front desk",
    lead: "Overdue fees, a WhatsApp reminder, a recorded payment, and how the next due date is set.",
    src: "/landing/walkthrough.mp4",
    poster: "/landing/walkthrough-poster.jpg",
    width: 1920,
    height: 1080,
    note: "Captions on screen, soft music and interface sounds. No voice.",
    transcript: [
      "Fees that slip past the due date.",
      "Spotter OS: gym management for the owner and the front desk.",
      "Today: overdue fees, fees due soon, and money collected this month.",
      "The members to chase first are listed underneath.",
      "Call or WhatsApp from the row. WhatsApp opens with the message already written. You press send.",
      "Record payment is on the same row, and shows the next due date before you save.",
      "If a member pays late, the next due date still follows their own billing cycle.",
      "Each member has a tag: paid till a date, due soon or overdue. Search by name or phone.",
      "Payments: collected this month, and the last 12 months.",
      "Spotter AI answers from your own gym's data, and cannot change anything.",
      `${GYM_PRICE_LABEL} a month. One plan, every feature. Cancel any time.`,
    ],
  },

  spotlight: {
    id: "spotter",
    kicker: "Spotter AI",
    title: "Ask a question instead of opening five screens",
    lead: "Type it the way you would ask your front desk. Spotter AI answers from your own gym's data and cannot change anything.",
    points: ["Who should I call first about fees?", "How does this month compare with last month?", "How much came in by UPI and how much by cash?"],
    phone: `${L}/p-ask.jpg`,
    alt: "Spotter AI on a phone: a box to ask about members, fees or money, and suggested questions such as who to call first about fees and how this month compares with last month.",
    caption: "Spotter AI's start screen, with questions to try.",
  },

  steps: {
    id: "first-day",
    kicker: "Your first day",
    title: "Your first payment recorded on the day you sign up",
    items: [
      { title: "Create your gym", body: "Gym name, a member number prefix, and your own login." },
      { title: "Set up the gym", body: "Address, timings, colours and logo. You can change them later, except the member number prefix." },
      { title: "Add your members", body: "Type each one in with a photo and a plan." },
      { title: "Record a payment", body: "The next due date is set from the member's own cycle." },
      { title: "Check Alerts", body: "Overdue and due-soon members are listed, and a summary email reaches you every day." },
    ],
  },

  safety: {
    id: "safety",
    kicker: "How we keep your data safe",
    title: "Your members' details stay yours",
    lead: "What is in place today, stated plainly. We hold no ISO or SOC certificate and claim none.",
    items: [
      { icon: "grid", title: "Kept apart by gym", body: "Every record belongs to one gym, and every lookup is limited to your gym." },
      { icon: "lock", title: "Passwords stay scrambled", body: "Your password is stored scrambled, never as typed, and you can reset it by email." },
      { icon: "users", title: "Staff logins are limited", body: "Staff can run the desk, but cannot open billing, expenses or settings." },
      { icon: "download", title: "Export any time", body: "Members, payments, expenses and free trials download as spreadsheets." },
    ],
    link: { label: "Read the privacy policy in full", href: "/gym/privacy" },
  },

  who: {
    kicker: "Who it is for",
    title: "For gyms that collect fees by the month, or every 3, 6 or 12",
    rows: [
      { title: "Owners", body: "See who owes you and how much, and what came in this month." },
      { title: "Front desk", body: "Take a payment, check a due date, call or message a member." },
      { title: "Gyms with walk-in enquiries", body: "Share one free-trial link and keep every request in a list." },
    ],
    not: "Not built yet: member logins or a member app, class booking, door or biometric entry, and several branches under one account.",
    also: {
      kicker: "Also in the app",
      title: "More than the fee list",
      rows: [
        { icon: "mail", title: "Daily summary email", body: "Fees due and money collected, sent to you each day, with a weekly report on Mondays." },
        { icon: "bell", title: "Alerts on your phone", body: "Overdue fees and birthdays, which you can switch off." },
        { icon: "chart", title: "Expenses and profit", body: "Record what you spend and see each month against what you collected." },
        { icon: "calendar", title: "Birthdays this week", body: "On the Today screen, so a greeting is one tap away." },
        { icon: "doc", title: "A calculator on every screen", body: "For splitting a fee or working out a discount at the desk." },
      ],
    },
  },

  faq: {
    id: "faq",
    kicker: "Before you start",
    title: "The questions owners ask first",
    lead: <>Something else on your mind? <Link prefetch={false} href="/gym/contact" className="lp-textlink">Write to us</Link>; a person at Phaseline answers.</>,
    items: [
      { q: "Do my members need to log in?", a: "No. Members never log in and never see this app. It is for you and your front desk." },
      { q: "Does the app message my members?", a: "No. When you tap WhatsApp, WhatsApp opens with the reminder already written and you press send yourself. The app never sends a message to a member on its own." },
      { q: "What happens if I stop paying?", a: "Five days after the paid period ends, the app turns view-only: you can still see and download everything, but you cannot add or change anything. If nothing is paid, your gym's data is erased three months after that. We email you a month, a week and a day before, and attach your data to the last email. If you pay at any time before then, everything comes back as it was." },
      { q: "Can I take my data with me?", a: "Yes. Settings has a download for each list, and the payments page exports a spreadsheet for your accountant." },
      { q: "Where do Spotter AI questions go?", a: "Your question and the figures needed to answer it go to an AI service provider, which replies. Phaseline also saves the questions you type, with names, member numbers, phone numbers and emails removed, to improve Spotter AI. You can switch that off in Settings." },
      { q: "Does it work on a phone and a computer?", a: "Yes. On a phone it has a bottom bar for the main screens. On a computer it has a side menu and wider tables. Both install from the browser like an app." },
      { q: "Who is behind it?", a: `Spotter OS is made by ${LEGAL.name}, a software company in ${LEGAL.address}. Write to ${LEGAL.email} or call ${LEGAL.phone}, ${LEGAL.hours}.` },
    ],
  },

  price: {
    id: "price",
    kicker: "Pricing",
    title: "One plan, every feature",
    figure: GYM_PRICE_LABEL,
    unit: "a month, for one gym and its staff logins",
    points: [
      { strong: "See the price before you pay.", text: "Autopay is set up on the Billing page. There is no free trial." },
      { strong: "Cancel any time", text: "from the Billing page, and keep access until the period you paid for ends." },
      { strong: "No part-month refunds.", text: "The rules are written out in full.", link: { label: "Cancellation and refunds", href: "/gym/refunds" } },
      { strong: "Your data stays yours.", text: "Download every list whenever you want." },
    ],
    cta: { label: "Create your gym", href: "/gym/signup" },
    second: { label: "Ask a question first", href: "/gym/contact" },
  },

  close: {
    title: "Set up your gym today",
    lead: "Create the gym, add your members, and record the next payment.",
    cta: { label: "Create your gym", href: "/gym/signup" },
    second: { label: "Ask a question first", href: "/gym/contact" },
  },

  footer: {
    product: [
      { label: "What it does", href: "#features" },
      { label: "First day", href: "#first-day" },
      { label: "Safety", href: "#safety" },
      { label: "Pricing", href: "#price" },
    ],
    legal: LEGAL_LINKS.map((l) => ({ ...l })),
    contact: (
      <ul>
        <li><a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a></li>
        <li>{LEGAL.phone}</li>
        <li>{LEGAL.hours}</li>
        <li><Link prefetch={false} href="/gym/login">Log in to Spotter OS</Link></li>
      </ul>
    ),
  },
};
