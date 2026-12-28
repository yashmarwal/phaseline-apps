import LegalShell from "@/components/LegalShell";
import { LEGAL } from "@/lib/legal";

export const metadata = { title: "Terms of service" };

export default function Terms() {
  return (
    <LegalShell title="Terms of service" intro={`These terms are the agreement between ${LEGAL.name} and the gym that uses Spotter OS. We have kept them short and in plain English. By creating a gym account or using the app you agree to them and to our privacy policy.`}>
      <h2>What the app is</h2>
      <p>Spotter OS is a subscription app for gym owners and their front desk. It keeps member records with photos, works out fee due dates, records payments and expenses, shows alerts and reports, and, for owners, offers Spotter AI. Members never log in and the app never sends a message to a member. Reaching members (a call or a WhatsApp message) is something you do yourself.</p>

      <h2>Who can use it</h2>
      <p>The app is for businesses. The person who creates the account must be 18 or older and able to make this agreement for the gym. The owner can add front-desk logins and is responsible for what those people do in the app.</p>

      <h2>Your account</h2>
      <ul>
        <li>Give correct details and keep your password private. Anything done with your login counts as done by you.</li>
        <li>Tell us quickly if you think someone else has your password. Resetting your password logs out every open session.</li>
        <li>Remove front-desk logins when a person leaves.</li>
      </ul>

      <h2>Your members&apos; data is your responsibility</h2>
      <ul>
        <li>You decide what member information goes into the app and why. You must have the right to use it.</li>
        <li><b>Take each member&apos;s consent</b> before you save their details and photo. For a member under 18, take the consent of a parent or guardian first.</li>
        <li>Keep the details accurate, and correct or delete them when a member asks.</li>
        <li>We process this data only to run the app for you. Our <a href="/gym/privacy">privacy policy</a> explains how.</li>
      </ul>

      <h2>Subscription, price and autopay</h2>
      <ul>
        <li>The subscription is monthly and has no free trial. The price and any taxes are shown before you pay, in Indian rupees.</li>
        <li>You pay through our payment partner&apos;s secure page, by autopay. You approve the autopay once and it charges each month until you cancel. Before each charge your bank sends you a notice, as the Reserve Bank of India&apos;s rules for recurring payments require. We never see or store your card, UPI or bank details.</li>
        <li>You can cancel at any time under Billing in the app. See <a href="/gym/refunds">Cancellation and refunds</a> for what that means.</li>
        <li>If we change the price, we will email you before the change applies to you. You can cancel instead if you do not agree.</li>
      </ul>

      <h2>If a payment fails or the subscription ends</h2>
      <ul>
        <li>If a payment fails, the app keeps working for 5 days after the paid period ends while the payment is retried. We email you and the app shows a banner.</li>
        <li>After that the app becomes <b>view-only</b>. You and your front desk can still look at everything, search, call or WhatsApp members, and download your data. You can also pay again, cancel, or delete the account. You cannot add, edit or delete records, and Spotter AI is switched off.</li>
        <li>If nothing is paid, <b>all of the gym&apos;s data is permanently erased 3 months after it became view-only.</b> We email you a month, a week and a day before, and attach your data to the last email. Paying at any time before then gives you full access back with everything as it was. Make sure we have an email address you read.</li>
      </ul>

      <h2>Deleting your account</h2>
      <p>The owner can delete the account in Settings, after typing the gym&apos;s name and the password. The subscription is cancelled at once, all the data is emailed to the owner, and the gym is switched off for 30 days. If the owner logs in during that time and presses Restore, the gym comes back as it was, and they subscribe again. After the 30 days, with a reminder email the day before, everything is erased for good and cannot be recovered.</p>

      <h2>Spotter AI</h2>
      <p>Spotter AI answers from your gym&apos;s own records using an AI service. It can be wrong or incomplete, and it is not financial, tax or legal advice. Check important answers against the records before you act on them. It cannot change your data. Your questions and part of your gym&apos;s figures go to an AI service provider, as the privacy policy explains. Unless you switch it off in Settings, masked questions are used to improve Spotter AI.</p>

      <h2>Using the app properly</h2>
      <ul>
        <li>Do not try to break the app, overload it, get into another gym&apos;s records, or use it for anything unlawful.</li>
        <li>Do not use it to harass people or to send unwanted messages.</li>
        <li>If you break these rules, we may limit or end your access. Where we can, we will tell you first and give you time to download your data.</li>
      </ul>

      <h2>Your data stays yours</h2>
      <p>The records you enter belong to you. We do not claim any rights over them beyond what we need to run the app. You can download your members, payments, expenses and free-trial requests as files at any time from Settings, including when the app is view-only. We keep our rights in the app itself, its design and its code.</p>

      <h2>Availability</h2>
      <p>We work to keep the app running but cannot promise it will never be down. We may update it, and we may pause it briefly for maintenance. Pages you have already opened can be read offline, but changes cannot be saved offline. Keep your own copy of anything you cannot afford to lose by using the download files.</p>

      <h2>Limits on our responsibility</h2>
      <p>The app is provided as it is. We are not responsible for indirect losses, lost profit, or losses that come from a member&apos;s details being wrong, from an AI answer you relied on without checking, or from the gym&apos;s own decisions. Nothing in these terms limits a responsibility that the law does not allow to be limited. Our total responsibility to you for any claim is limited to the subscription fees you paid us in the 12 months before the claim.</p>

      <h2>Changes to these terms</h2>
      <p>We may change these terms. For a change that matters we will email the owner before it applies. If you keep using the app after that, you accept the new terms. If you do not agree, cancel before the change applies.</p>

      <h2>Law and disputes</h2>
      <p>These terms are governed by the laws of India. Please write to us first at <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a> or through the <a href="/gym/contact">contact page</a> so we can try to fix the problem. Courts in Delhi have jurisdiction over any dispute we cannot settle.</p>

      <h2>Contact</h2>
      <p>{LEGAL.name}, {LEGAL.address}. Email {LEGAL.email}. Phone and WhatsApp {LEGAL.phone}. {LEGAL.hours}.</p>
    </LegalShell>
  );
}
