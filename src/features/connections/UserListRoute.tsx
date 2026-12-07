import { useData, useFollowSets } from '../../app/hooks';
import { CONNECTION_PAGES } from './configs';
import { UserListPage } from './UserListPage';

export default function UserListRoute({ slug }: { slug: string }) {
  const d = useData();
  const fs = useFollowSets();
  const cfg = CONNECTION_PAGES.find((c) => c.slug === slug)!;
  return (
    <UserListPage
      key={slug}
      title={cfg.title}
      description={cfg.description}
      icon={cfg.icon}
      rows={cfg.rows(d, fs)}
      bothDates={cfg.bothDates}
      dateLabel={cfg.dateLabel}
      csvName={slug}
      emptyText={`No ${cfg.title.toLowerCase()} in your export`}
    />
  );
}
