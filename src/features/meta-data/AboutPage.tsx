import { CircleUserRound, MapPin } from 'lucide-react';
import { useData } from '../../app/hooks';
import { NotInExport, PageHeader, Private, Section } from '../../components/common';
import { Badge } from '../../components/ui';
import { FactRows, FactSections } from './FactSections';

export default function AboutPage() {
  const d = useData();
  if (!d.capabilities.about) return <NotInExport what="information about you" />;
  const a = d.about;
  return (
    <div className="space-y-6">
      <PageHeader title="About you" icon={CircleUserRound} description="What Meta has inferred or recorded about you, plus consents and download history." />
      <div className="grid gap-6 lg:grid-cols-3">
        <Section title="Locations of interest" description="Places Meta thinks you're interested in">
          {a.locationsOfInterest.length ? (
            <ul className="space-y-1.5">
              {a.locationsOfInterest.map((l) => (
                <li key={l} className="flex items-center gap-2 text-sm">
                  <MapPin className="size-4 text-accent" aria-hidden /> <Private>{l}</Private>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">None listed.</p>
          )}
        </Section>
        <Section title="Profile based in">{a.profileBasedIn.length ? <FactRows rows={a.profileBasedIn} /> : <p className="text-sm text-muted-foreground">Not listed.</p>}</Section>
        <Section title="Topics you see less of">
          {a.seeLess.length ? (
            <div className="flex flex-wrap gap-1.5">
              {a.seeLess.map((t) => (
                <Badge key={t}>{t}</Badge>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">None.</p>
          )}
        </Section>
      </div>
      {a.consents.length ? (
        <div>
          <h2 className="mb-3 text-lg font-semibold tracking-tight">Consents</h2>
          <FactSections sections={a.consents} />
        </div>
      ) : null}
      {a.downloadRequests.length ? (
        <div>
          <h2 className="mb-3 text-lg font-semibold tracking-tight">Data download history</h2>
          <FactSections sections={a.downloadRequests} />
        </div>
      ) : null}
      {a.facts.length ? (
        <div>
          <h2 className="mb-1 text-lg font-semibold tracking-tight">Other account facts</h2>
          <p className="mb-3 text-sm text-muted-foreground">Everything else in your export that doesn't have a dedicated page, shown as-is. Sensitive values are masked.</p>
          <FactSections sections={a.facts} initial={20} />
        </div>
      ) : null}
    </div>
  );
}
