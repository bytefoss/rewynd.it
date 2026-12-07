import * as React from 'react';
import { Contact, ExternalLink } from 'lucide-react';
import { useData } from '../../app/hooks';
import { countryCode } from '../../lib/privacy/mask';
import { topCounts } from '../../lib/insights/activity';
import { NotInExport, PageHeader, Private, RankedList, Section } from '../../components/common';
import { VirtualTable } from '../../components/VirtualTable';
import { MaskedValue } from './FactSections';
import type { Contact as C } from '../../lib/model';
import { fmt } from '../../lib/cn';

export default function ContactsPage() {
  const d = useData();
  const groups = React.useMemo(() => topCounts(d.contacts, (c) => countryCode(c.info), 12), [d]);
  if (!d.capabilities.contacts) return <NotInExport what="synced contacts" />;
  return (
    <div className="space-y-6">
      <PageHeader title="Contacts" icon={Contact} description="Phone contacts Instagram stored after you allowed contact syncing." />
      <div className="rounded-2xl border border-highlight/40 bg-highlight/10 p-5">
        <div className="font-display text-2xl font-semibold tracking-tight">Instagram has stored {fmt(d.contacts.length)} contacts from your phone.</div>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          These are names and numbers from your address book — people who never chose to share them with Instagram. You can stop syncing and delete them
          from Instagram's servers in Accounts Center.
        </p>
        <a
          href="https://accountscenter.instagram.com/info_and_permissions/contacts/"
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-accent hover:underline"
        >
          <ExternalLink className="size-4" /> Manage contact syncing on Instagram
        </a>
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Section title="By country code">
          <RankedList items={groups} linkUsernames={false} />
        </Section>
        <Section title="All contacts" description="Numbers are masked — reveal one at a time" className="lg:col-span-2">
          <VirtualTable<C>
            label="Synced contacts"
            rows={d.contacts}
            csvName="synced-contacts"
            search={(r, q) => r.name.toLowerCase().includes(q)}
            searchPlaceholder="Search by name"
            columns={[
              { key: 'name', header: 'Name', render: (r) => <Private>{r.name || '—'}</Private>, csv: (r) => r.name },
              { key: 'info', header: 'Contact', render: (r) => <MaskedValue value={r.info} kind={/@/.test(r.info) ? 'email' : 'phone'} />, csv: (r) => r.info },
              { key: 'cc', header: 'Code', width: '110px', render: (r) => <span className="text-muted-foreground">{countryCode(r.info)}</span>, csv: (r) => countryCode(r.info), secondary: true },
            ]}
          />
        </Section>
      </div>
    </div>
  );
}
