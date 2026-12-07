import * as React from 'react';
import { ShieldCheck } from 'lucide-react';
import { useData, useRange } from '../../app/hooks';
import { useTimeZone } from '../../app/store';
import { filterRange, formatDate, formatDateTime } from '../../lib/insights/time';
import { parseUserAgent } from '../../lib/insights/userAgent';
import { topCounts } from '../../lib/insights/activity';
import { NotInExport, PageHeader, Private, RankedList, Section, StatTile } from '../../components/common';
import { VirtualTable } from '../../components/VirtualTable';
import { Badge } from '../../components/ui';
import type { LoginEvent } from '../../lib/model';
import { FactRows, MaskedValue } from './FactSections';
import { isoDate } from '../../lib/csv';

export default function SecurityPage() {
  const d = useData();
  const range = useRange();
  const tz = useTimeZone();
  const events = React.useMemo(() => filterRange(d.security.events, range), [d, range]);
  const parsed = React.useMemo(() => events.map((e) => ({ e, ua: parseUserAgent(e.userAgent) })), [events]);
  if (!d.capabilities.security) return <NotInExport what="security information" />;
  const devices = topCounts(parsed, (p) => (p.ua.device !== 'Unknown' ? p.ua.device : p.e.device), 8);
  const browsers = topCounts(parsed, (p) => (p.ua.browser !== 'Unknown' ? `${p.ua.browser} · ${p.ua.os}` : undefined), 8);
  const versions = topCounts(parsed, (p) => p.ua.appVersion ?? p.e.appVersion, 6);
  const ips = new Set(events.map((e) => e.ip).filter(Boolean)).size;
  return (
    <div className="space-y-6">
      <PageHeader
        title="Security"
        icon={ShieldCheck}
        description="Logins, logouts and account activity recorded by Instagram. IP addresses, emails, phone numbers and precise locations are masked — use the eye icon to reveal one."
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Logins" value={events.filter((e) => e.kind === 'login').length} />
        <StatTile label="Logouts" value={events.filter((e) => e.kind === 'logout').length} />
        <StatTile label="Other account events" value={events.filter((e) => e.kind === 'activity').length} />
        <StatTile label="Different IP addresses" value={ips} />
      </div>
      <div className="grid gap-6 md:grid-cols-3">
        <Section title="Devices">
          <RankedList items={devices} linkUsernames={false} empty="No device info" />
        </Section>
        <Section title="Browsers & systems">
          <RankedList items={browsers} linkUsernames={false} empty="No browser info" />
        </Section>
        <Section title="Instagram app versions">
          <RankedList items={versions} linkUsernames={false} empty="No app versions" />
        </Section>
      </div>
      <Section title="Login & logout history">
        <VirtualTable<{ e: LoginEvent; ua: ReturnType<typeof parseUserAgent> }>
          label="Login history"
          rows={parsed}
          rowHeight={56}
          csvName="login-history"
          columns={[
            {
              key: 'kind',
              header: 'Event',
              width: '110px',
              render: (r) => <Badge tone={r.e.kind === 'login' ? 'accent' : 'muted'}>{r.e.kind === 'activity' ? (r.e.type ?? 'Activity') : r.e.kind}</Badge>,
              csv: (r) => r.e.type ?? r.e.kind,
            },
            { key: 'date', header: 'When', width: 'minmax(160px,1fr)', render: (r) => formatDateTime(r.e.ts, tz), csv: (r) => isoDate(r.e.ts) },
            { key: 'device', header: 'Device', width: 'minmax(0,1.3fr)', render: (r) => `${r.ua.device} · ${r.ua.browser}`, csv: (r) => r.e.userAgent ?? '', secondary: true },
            { key: 'ip', header: 'IP address', width: 'minmax(150px,1fr)', render: (r) => (r.e.ip ? <MaskedValue value={r.e.ip} kind="ip" /> : '—'), csv: (r) => r.e.ip ?? '', secondary: true },
          ]}
        />
      </Section>
      <div className="grid gap-6 lg:grid-cols-2">
        {d.security.signup.length ? (
          <Section title="Signup details">
            <FactRows rows={d.security.signup} />
          </Section>
        ) : null}
        {d.security.lastKnownLocation.length ? (
          <Section title="Last known location">
            <FactRows rows={d.security.lastKnownLocation.map((r) => ({ ...r, sensitive: r.sensitive ?? (/lat|long/i.test(r.label) ? 'coords' : undefined) }))} />
          </Section>
        ) : null}
        {d.security.privacyChanges.length ? (
          <Section title="Privacy changes">
            <ul className="space-y-2 text-sm">
              {d.security.privacyChanges.map((p, i) => (
                <li key={i} className="flex justify-between gap-3">
                  <span>{p.title}</span>
                  <span className="text-muted-foreground">{formatDate(p.ts, tz)}</span>
                </li>
              ))}
            </ul>
          </Section>
        ) : null}
        {d.security.profileChanges.length ? (
          <Section title="Profile changes">
            <ul className="space-y-2.5 text-sm">
              {d.security.profileChanges.map((p, i) => (
                <li key={i} className="border-b border-border/70 pb-2 last:border-0">
                  <div className="flex justify-between gap-3">
                    <span className="font-medium">{p.field}</span>
                    <span className="text-muted-foreground">{formatDate(p.ts, tz)}</span>
                  </div>
                  {p.previous || p.next ? (
                    <div className="mt-0.5 text-xs text-muted-foreground">
                      <Private>{p.previous || '—'}</Private> → <Private>{p.next || '—'}</Private>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          </Section>
        ) : null}
      </div>
    </div>
  );
}
