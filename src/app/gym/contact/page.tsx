import LegalShell from "@/components/LegalShell";
import Icon from "@/components/landing/Icon";
import { LEGAL } from "@/lib/legal";

export const metadata = { title: "Contact and complaints" };

export default function Contact() {
  return (
    <LegalShell title="Contact and complaints" intro="How to reach us for help with the app, billing or your data, and how to make a complaint.">
      <div className="lp-cards">
        <div className="lp-card"><Icon name="mail" /><h3>Email</h3><p><a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a></p></div>
        <div className="lp-card"><Icon name="phone" /><h3>Phone and WhatsApp</h3><p><a href={`tel:${LEGAL.phone.replace(/\s/g, "")}`}>{LEGAL.phone}</a></p></div>
        <div className="lp-card"><Icon name="calendar" /><h3>Hours</h3><p>{LEGAL.hours}</p></div>
        <div className="lp-card"><Icon name="id" /><h3>{LEGAL.name}</h3><p>{LEGAL.address}</p></div>
      </div>
      <h2>Writing to us</h2>
      <p>When you write about your gym, use the email address you log in with. Please do not send passwords.</p>

      <h2>Grievance Officer</h2>
      <p>For complaints about the app, a charge, or how your personal data is handled, write to our Grievance Officer{LEGAL.officer ? `, ${LEGAL.officer}` : ""}, at <a href={`mailto:${LEGAL.officerEmail}`}>{LEGAL.officerEmail}</a>. Put &quot;Complaint&quot; (or &quot;Privacy&quot; for a data matter) in the subject and tell us what happened.</p>
      <ul>
        <li>We acknowledge every complaint within 48 hours.</li>
        <li>We aim to resolve it within one month.</li>
        <li>If you are not satisfied with our answer on a personal data matter, you can complain to the Data Protection Board of India once it is able to receive complaints. For a consumer matter you can approach the consumer helpline or consumer commission.</li>
      </ul>

      <h2>Your data</h2>
      <p>To see, correct or erase your personal data, or to withdraw consent, use the app (members can be edited or deleted, data can be downloaded, and the account can be deleted from Settings) or write to us. See the <a href="/gym/privacy">privacy policy</a>.</p>
    </LegalShell>
  );
}
