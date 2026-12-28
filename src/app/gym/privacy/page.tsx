import LegalShell from "@/components/LegalShell";
import { LEGAL } from "@/lib/legal";

export const metadata = { title: "Privacy policy" };

export default function Privacy() {
  return (
    <LegalShell title="Privacy policy" intro={`This page explains what ${LEGAL.name} collects through Spotter OS, why, who else sees it, how long it is kept, and what you can do about it. It is written with India's Digital Personal Data Protection Act, 2023 and the rules made under it in mind, and with the IT Act and its data security rules that apply until those take over.`}>
      <h2>Who is responsible for what</h2>
      <p>There are two kinds of information in this app, and a different party is responsible for each.</p>
      <ul>
        <li><b>The gym owner&apos;s and staff logins</b> (name, email, password), the gym&apos;s profile, and the subscription. {LEGAL.name} decides why and how this is used. We are responsible for it.</li>
        <li><b>The gym&apos;s own records</b>: its members, their payments, free-trial requests, expenses and notes. The gym owner decides what is entered and why. {LEGAL.name} stores and processes it only to run the app for the gym, on the gym&apos;s instructions. The gym owner is responsible for having the right to use it, including each member&apos;s consent (see &quot;Members, and members under 18&quot; below).</li>
      </ul>
      <p>If you are a gym member or someone who asked a gym for a free trial, the gym is the one to ask about your details first. You can also write to us (see &quot;Your rights&quot;).</p>

      <h2>What we collect</h2>
      <ul>
        <li><b>Owner and staff accounts:</b> name, email address, role, and a password. The password is stored only as a one-way scramble, so nobody at {LEGAL.name} can read it.</li>
        <li><b>The gym&apos;s profile:</b> gym name, address, timings, GST number if the owner adds it, logo, colours and plan lengths.</li>
        <li><b>Members, as entered by the gym:</b> member number, name, mobile number, email, date of birth, address, photo, plan, staff notes, joining date, status, and fee due date.</li>
        <li><b>Money records:</b> each payment (amount, date, method, months paid for, and which staff member recorded it) and each expense (date, category, note, amount). We do not collect a member&apos;s card or UPI details. Members pay the gym directly, outside this app.</li>
        <li><b>Free-trial requests</b> made on a gym&apos;s trial page: name, mobile number, email (optional) and preferred time. They go to that gym.</li>
        <li><b>The gym&apos;s subscription to us:</b> the subscription&apos;s status, the paid-until date and the number of payments, which our payment partner reports to us. The owner pays on the payment partner&apos;s secure page. We never see or store card, UPI or bank details.</li>
        <li><b>Spotter AI:</b> the questions the owner types (see &quot;Spotter AI&quot; below).</li>
        <li><b>Activity log:</b> who did what and when (for example &quot;recorded a payment&quot; or &quot;deleted a member&quot;), with the member&apos;s name and number only where needed. It does not store phone numbers or addresses.</li>
        <li><b>Email log:</b> who we emailed, the subject and the time. For most emails we also keep the text. For password-reset emails we do not keep the text, so the link is not stored.</li>
        <li><b>Alerts on a device:</b> if the owner turns on alerts on a phone or computer, we store that device&apos;s alert address so we can send alerts to it.</li>
        <li><b>Security counters:</b> to stop people guessing passwords or flooding forms, we keep short-lived counters tied to an email address or network address. They are deleted after a day.</li>
      </ul>
      <p>We do not use advertising, tracking or analytics tools in this app. We do not sell personal data.</p>

      <h2>Why we use it</h2>
      <ul>
        <li>To let owners and staff log in and run the gym: members, fees, payments, reports and alerts.</li>
        <li>To email the owner what they need: a daily summary and weekly report (counts, with no names in the daily email), new trial requests, billing notices, deletion warnings, yearly files of payments and expenses, and password resets.</li>
        <li>To take and manage the subscription.</li>
        <li>To answer the owner&apos;s questions in Spotter AI.</li>
        <li>To improve Spotter AI, using masked questions only (see below).</li>
        <li>To keep the app secure, fix faults and meet legal duties.</li>
      </ul>
      <p>The app never sends a message to a gym member. Members do not log in.</p>

      <h2>Consent</h2>
      <p>When a gym owner creates an account they agree to these terms and this policy. The owner confirms that they will take each member&apos;s consent before saving that member&apos;s details and photo. A person who asks for a free trial gives their details to the gym knowing the gym will contact them. Consent can be withdrawn at any time (see &quot;Your rights&quot;). Withdrawing does not undo what was done before.</p>

      <h2>Members, and members under 18</h2>
      <p>The gym owner must have each member&apos;s consent before entering their details. For a member under 18, the owner must have the verifiable consent of a parent or guardian first. The law treats the personal data of a child, and any tracking or targeted advertising aimed at children, with extra care. This app does no tracking or advertising. If you believe a child&apos;s details were entered without a parent&apos;s consent, tell us and we will ask the gym to remove them or remove them ourselves.</p>

      <h2>Who else sees it</h2>
      <p>We share personal data only with the companies that help us run the app, and only for that purpose:</p>
      <ul>
        <li><b>Our hosting provider</b>, which runs the app and its servers.</li>
        <li><b>Our database provider</b>, which stores all the records described above, including member photos.</li>
        <li><b>Our payment partner</b>, which takes the subscription payment and tells us its status. It has its own privacy policy for what it collects from the owner.</li>
        <li><b>Our email delivery provider</b>, which delivers the emails listed above.</li>
        <li><b>Our alert delivery services</b>, which deliver alerts to a device the owner has switched on. The alert text is short, for example the number of overdue fees or the name of someone who asked for a free trial.</li>
        <li><b>An AI service provider</b>, which receives the owner&apos;s Spotter AI questions and part of the gym&apos;s figures (see below), and a short summary of figures for the owner&apos;s daily email.</li>
        <li><b>Authorities or advisers</b>, only where the law requires it, or to protect our rights.</li>
      </ul>
      <p>We use these providers only to run the app, and each receives only what it needs for its job. We do not give gym data to other gyms. Staff of one gym can only see that gym&apos;s records.</p>

      <h2>Spotter AI</h2>
      <p>Spotter AI is available to gym owners only. It reads the gym&apos;s records and answers questions in plain words. It cannot change anything.</p>
      <ul>
        <li><b>What goes to the AI provider:</b> the question, and a summary of the parts of the gym&apos;s data the question needs. That summary can include member names, member numbers, fee due dates, amounts and plan details, and money totals. It never includes phone numbers, email addresses, home addresses or photos.</li>
        <li><b>It can be wrong.</b> Answers come from an AI. Check anything important against the records before you act on it.</li>
        <li><b>What we save from it:</b> not the answers. Each question is saved with member names, member numbers, phone-like numbers and email addresses replaced by placeholders, and with nothing attached that says which gym or person asked. Every Monday these masked questions are emailed to our team as a spreadsheet, used to improve Spotter AI, and deleted from the database. The owner can switch this off in Settings, and nothing more is saved from then on. Masking is automatic and may miss an unusual spelling, so please do not type private details into a question.</li>
        <li><b>The activity log</b> records that a question was asked and how large it was, not what it said.</li>
      </ul>

      <h2>Where it is stored</h2>
      <p>Our hosting and database providers, our email, payment and alert partners and our AI provider run servers in more than one country. Your information may therefore be processed outside India. The law allows this unless the Government restricts a particular country, and we will follow any such restriction.</p>

      <h2>How long we keep it</h2>
      <table>
        <thead><tr><th>What</th><th>How long</th></tr></thead>
        <tbody>
          <tr><td>The gym&apos;s records while it has a paid subscription</td><td>For as long as the gym uses the app, until the owner deletes them.</td></tr>
          <tr><td>A member the owner deletes</td><td>Deleted for good at once, together with that member&apos;s payments. Totals in reports go down by those payments.</td></tr>
          <tr><td>A member whose fee has been unpaid for 3 months or more</td><td>We ask the owner whether to delete or keep them. We never delete them on our own.</td></tr>
          <tr><td>Payments and expenses</td><td>After each financial year ends we email the owner a file of them. They are deleted from the app once they are 18 months old and that file has been sent.</td></tr>
          <tr><td>Free-trial requests</td><td>After a month we ask the owner to delete or keep each one. If there is no answer, it is deleted 2 weeks later. A request that became a member is deleted a month after that.</td></tr>
          <tr><td>Activity log and email log</td><td>12 months.</td></tr>
          <tr><td>Records that a scheduled job ran</td><td>3 months. The records that prove a yearly file was sent are kept, because we rely on them before deleting old payments.</td></tr>
          <tr><td>Billing notifications from our payment partner</td><td>Kept, without the gym&apos;s details once the gym is erased, so we can show that a payment event was handled once.</td></tr>
          <tr><td>Masked Spotter AI questions</td><td>Until the next Monday&apos;s email, then deleted from the database. Our team keeps the spreadsheet for improving Spotter AI.</td></tr>
          <tr><td>If the subscription is not paid</td><td>The app turns view-only 5 days after the paid period ends. If nothing is paid, all of the gym&apos;s data is erased 3 months after that. We email the owner a month, a week and a day before, with the data attached to the last email. Paying at any time before then restores everything.</td></tr>
          <tr><td>If the owner deletes the account</td><td>The subscription is cancelled at once and the data is emailed to the owner. The gym is switched off for 30 days (the owner can restore it by logging in). After that everything is erased, with one more email the day before.</td></tr>
        </tbody>
      </table>
      <p>Copies in our backups, and emails already sent, can last a little longer. If the law requires us to keep something, we keep it for the time the law requires.</p>

      <h2>How we protect it</h2>
      <ul>
        <li>Everything travels over encrypted connections.</li>
        <li>Passwords are stored only as one-way scrambles. Password-reset links work once, expire in an hour and are not kept in readable form.</li>
        <li>Each gym&apos;s records are separated from every other gym&apos;s, and staff roles limit what front-desk logins can do. Member photos are shown only to logged-in staff of that gym.</li>
        <li>Login attempts and some other actions are rate-limited, and important actions are written to the activity log.</li>
        <li>Pages you open can be saved on the device so they can be read offline. They are removed from the device when you log out. Please log out on shared devices.</li>
        <li>We use one cookie that keeps you logged in (for up to 30 days). The app also remembers on the device that you have seen the day&apos;s alert pop-up. Neither is used for tracking.</li>
      </ul>
      <p>No system is perfectly safe. If there is a breach that affects personal data, we will tell the affected gym owners and the Data Protection Board of India, and give the details the law requires, within the time the law sets.</p>

      <h2>Your rights</h2>
      <p>Under the Digital Personal Data Protection Act, 2023 you can ask to:</p>
      <ul>
        <li>know what personal data we hold about you and who we share it with;</li>
        <li>correct data that is wrong or out of date;</li>
        <li>erase your data;</li>
        <li>withdraw your consent;</li>
        <li>nominate someone to use these rights for you if you die or cannot act; and</li>
        <li>have your complaint heard (see &quot;Complaints&quot;).</li>
      </ul>
      <p>Owners can do much of this themselves. Members can be edited or deleted on their page, all data can be downloaded from Settings, and the whole account can be deleted from Settings. For anything else, or if you are a member or trial requester and the gym has not helped, write to <a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a> from the address or number we have for you. We may ask you to confirm who you are first. Where your data is in a gym&apos;s records, we will pass your request to the gym or act on the gym&apos;s instructions.</p>

      <h2>Complaints</h2>
      <p>Write to our Grievance Officer using the details on the <a href="/gym/contact">contact page</a> with &quot;Privacy&quot; in the subject. We acknowledge a complaint within 48 hours and aim to resolve it within one month. If you are not satisfied, you can complain to the Data Protection Board of India once it is able to receive complaints.</p>

      <h2>Changes to this policy</h2>
      <p>When we change this policy we will update the date at the top. For a change that matters, we will also email gym owners.</p>
    </LegalShell>
  );
}
