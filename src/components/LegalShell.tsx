import LegalPage from "@/components/landing/LegalPage";
import { gymLanding } from "@/app/gym/landing";
import { LEGAL, LEGAL_LINKS } from "@/lib/legal";

/** Spotter OS's policy and contact pages: the shared landing look with the gym app's brand, links and contact details. */
export default function LegalShell({ title, intro, children }: { title: string; intro: string; children: React.ReactNode }) {
  const b = gymLanding.brand;
  return (
    <LegalPage
      brand={{ name: b.name, mark: b.mark, maker: b.maker }}
      home="/gym"
      login={gymLanding.login}
      links={LEGAL_LINKS.map((l) => ({ ...l }))}
      title={title}
      intro={intro}
      updated={LEGAL.updated}
      footer={<><p>{LEGAL.name}, {LEGAL.address}</p><p><a href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a></p><p>{LEGAL.phone}</p><p>{LEGAL.hours}</p></>}
    >
      {children}
    </LegalPage>
  );
}
