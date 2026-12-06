import * as React from 'react';
import { Command } from 'cmdk';
import { Dialog } from 'radix-ui';
import { useNavigate } from 'react-router';
import { AtSign, CornerDownLeft } from 'lucide-react';
import { useData, useWrappedWindow } from '../../app/hooks';
import { ALL_NAV_ITEMS, hasCap } from '../../app/nav';
import { Private } from '../../components/common';

/** All distinct usernames that appear anywhere in the export. */
function useAllUsernames(): string[] {
  const d = useData();
  return React.useMemo(() => {
    const s = new Set<string>();
    for (const list of Object.values(d.connections)) for (const u of list) s.add(u.username);
    for (const l of d.likes.posts) if (l.owner) s.add(l.owner);
    for (const l of d.stories.viewed) if (l.owner) s.add(l.owner);
    for (const c of d.comments) if (c.owner) s.add(c.owner);
    return [...s].sort();
  }, [d]);
}

function searchUsers(users: string[], query: string): string[] {
  if (query.length < 2) return [];
  const starts: string[] = [];
  const contains: string[] = [];
  for (const u of users) {
    if (u.startsWith(query)) starts.push(u);
    else if (u.includes(query)) contains.push(u);
    if (starts.length >= 40) break;
  }
  return [...starts, ...contains].slice(0, 40);
}

export function CommandPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const d = useData();
  const nav = useNavigate();
  const wrapped = useWrappedWindow();
  const users = useAllUsernames();
  const [q, setQ] = React.useState('');
  const query = q.trim().replace(/^@/, '').toLowerCase();
  const pages = ALL_NAV_ITEMS.filter((i) => (i.path === '/wrapped' ? wrapped.active : hasCap(d, i.cap))).filter(
    (i) => !query || i.label.toLowerCase().includes(query) || i.group.toLowerCase().includes(query),
  );
  // Linear scan over a few thousand strings: cheap enough to run per keystroke.
  const matches = searchUsers(users, query);

  const go = (path: string) => {
    onOpenChange(false);
    setQ('');
    nav(path);
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-[var(--overlay)] backdrop-blur-[2px]" />
        <Dialog.Content className="fixed left-1/2 top-[12dvh] z-50 w-[min(94vw,600px)] -translate-x-1/2 overflow-hidden rounded-2xl border border-border bg-card shadow-2xl focus:outline-none">
          <Dialog.Title className="sr-only">Search</Dialog.Title>
          <Dialog.Description className="sr-only">Jump to a page or find a username across all lists</Dialog.Description>
          <Command shouldFilter={false} label="Command palette" loop>
            <Command.Input
              value={q}
              onValueChange={setQ}
              placeholder="Jump to a page or search @username…"
              className="h-14 w-full border-b border-border bg-transparent px-4 text-[15px] outline-none placeholder:text-muted-foreground"
            />
            <Command.List className="max-h-[60dvh] overflow-y-auto p-2 scrollbar-thin">
              <Command.Empty className="py-8 text-center text-sm text-muted-foreground">No results.</Command.Empty>
              {pages.length ? (
                <Command.Group heading="Pages" className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:text-muted-foreground">
                  {pages.slice(0, query ? 12 : 40).map((p) => (
                    <Command.Item
                      key={p.path}
                      value={p.path}
                      onSelect={() => go(p.path)}
                      className="flex cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2 text-sm data-[selected=true]:bg-muted"
                    >
                      <p.icon className="size-4 text-muted-foreground" aria-hidden />
                      <span>{p.label}</span>
                      <span className="ml-auto text-xs text-muted-foreground">{p.group}</span>
                    </Command.Item>
                  ))}
                </Command.Group>
              ) : null}
              {matches.length ? (
                <Command.Group heading="People in your export" className="[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:text-muted-foreground">
                  {matches.map((u) => (
                    <Command.Item
                      key={u}
                      value={`user:${u}`}
                      onSelect={() => go(`/people/${encodeURIComponent(u)}`)}
                      className="flex cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2 text-sm data-[selected=true]:bg-muted"
                    >
                      <AtSign className="size-4 text-muted-foreground" aria-hidden />
                      <Private>{u}</Private>
                      <CornerDownLeft className="ml-auto size-3.5 text-muted-foreground" aria-hidden />
                    </Command.Item>
                  ))}
                </Command.Group>
              ) : null}
            </Command.List>
          </Command>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
