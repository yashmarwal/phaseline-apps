import LegalShell from "@/components/LegalShell";
import { LEGAL } from "@/lib/legal";

export const metadata = { title: "Cancellation and refunds" };

export default function Refunds() {
  return (
    <LegalShell title="Cancellation and refunds" intro="How to cancel the Spotter OS subscription, what happens to your data, and when you get money back.">
      <h2>The subscription</h2>
      <p>The subscription is monthly and has no free trial. You see the price before you pay. You pay by autopay and are charged once each month until you cancel.</p>

      <h2>How to cancel</h2>
      <ul>
        <li>The owner opens <b>Billing</b> in the app and presses Cancel. It takes effect straight away: no further charge is made.</li>
        <li>The gym keeps working until the end of the month you have already paid for. After that the app is view-only (see the <a href="/gym/terms">terms</a>), and you can subscribe again at any time.</li>
        <li>You can also stop the autopay with your bank. Please cancel in the app as well, so the subscription is closed on our side.</li>
      </ul>

      <h2>Refunds</h2>
      <p>When you cancel, you keep the days you have already paid for, and we do not refund part of a month. Once a month is paid and the service has been available to you, that payment is not refunded.</p>
      <p>We <b>do</b> refund in these cases:</p>
      <ul>
        <li>you were charged twice for the same month;</li>
        <li>you were charged after your cancellation had taken effect;</li>
        <li>the payment went through but the subscription did not start and we could not fix it; or</li>
        <li>we could not provide the service to you for a long stretch of the month you paid for.</li>
      </ul>
      <p>To ask, write to <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a> from the email you log in with, and tell us the date and amount. We reply within 2 working days. If we agree, the refund goes back to the same payment method within 7 working days of our reply. Your bank may take a few more days to show it.</p>

      <h2>Deleting your account</h2>
      <p>Deleting the account cancels the subscription immediately. The days you had paid for after that are not refunded, because the gym is switched off straight away. You can restore the gym within 30 days by logging in, and you will subscribe again (see the <a href="/gym/terms">terms</a>).</p>

      <h2>Your data when you leave</h2>
      <p>You can download your members, payments, expenses and free-trial requests from Settings at any time, including after you cancel. When the app is view-only and nothing is paid, your data is erased 3 months later, and we email you before that happens. The privacy policy has the full list of how long each kind of data is kept.</p>

      <h2>Problems</h2>
      <p>If something is wrong with a charge, write to us first. We would rather fix it than have you dispute it with your bank. See the <a href="/gym/contact">contact page</a> for how to reach us and how to complain.</p>
    </LegalShell>
  );
}
