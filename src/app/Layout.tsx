import * as React from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';
import { motion } from 'framer-motion';
import { Dialog as RDialog } from 'radix-ui';
import { ChevronsLeft, ChevronsRight, Menu, Moon, Search, ShieldCheck, Sun, Monitor, EyeOff, Eye, Trash2, CalendarRange } from 'lucide-react';
import { useApp } from './store';
import { NAV, hasCap } from './nav';
import { useData, useFollowSets, useWrappedWindow } from './hooks';
import { Logo } from '../components/Logo';
import { cn, compact } from '../lib/cn';
import {
  Badge,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  SheetContent,
  Tooltip,
} from '../components/ui';
import { useMediaQuery } from '../lib/useMediaQuery';
import { CommandPalette } from '../features/settings/CommandPalette';
import { RangePicker } from '../features/settings/RangePicker';

export function PrivacyBadge({ compact: c }: { compact?: boolean }) {
  return (
    <Tooltip content="Your export is read and analysed in this browser tab. Nothing is uploaded — there is no server.">
      <span className="inline-flex items-center gap-1.5 rounded-full border border-success/30 bg-success/10 px-2.5 py-1 text-xs font-medium text-success">
        <ShieldCheck className="size-3.5" aria-hidden />
        {c ? 'On-device' : 'Processed on your device — nothing is uploaded'}
      </span>
    </Tooltip>
  );
}

function SidebarNav({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const d = useData();
  const fs = useFollowSets();
  const wrapped = useWrappedWindow();
  const derived = { mutuals: fs.mutuals.length, fans: fs.fans.length, notBack: fs.notFollowingBack.length };
  return (
    <nav aria-label="Main" className="flex-1 space-y-5 overflow-y-auto px-3 pb-6 scrollbar-thin">
      {NAV.map((g) => {
        const items = g.items.filter((it) => {
          if (it.path === '/wrapped') return wrapped.active;
          return !(it.hideWhenMissing && !hasCap(d, it.cap));
        });
        if (!items.length) return null;
        return (
          <div key={g.label}>
            {!collapsed ? <div className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80">{g.label}</div> : <div className="mx-2.5 mb-2 h-px bg-border" />}
            <ul className="space-y-0.5">
              {items.map((it) => {
                const available = hasCap(d, it.cap);
                const count = it.count && available ? it.count(d, derived) : null;
                const link = (
                  <NavLink
                    to={it.path}
                    end={it.path === '/messages' || it.path === '/settings'}
                    onClick={onNavigate}
                    aria-disabled={!available}
                    className={({ isActive }) =>
                      cn(
                        'relative isolate flex h-9 items-center gap-2.5 rounded-xl px-2.5 text-[13.5px] transition-colors duration-150',
                        isActive ? 'font-medium text-accent-soft-foreground' : 'text-foreground/80 hover:bg-muted hover:text-foreground',
                        !available && 'opacity-45',
                        collapsed && 'justify-center px-0',
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive ? (
                          // The highlight glides between links; the mobile drawer gets its own so the two never swap.
                          <motion.span
                            layoutId={onNavigate ? 'nav-active-drawer' : 'nav-active'}
                            className="absolute inset-0 -z-10 rounded-xl bg-accent-soft"
                            transition={{ type: 'spring', stiffness: 500, damping: 38 }}
                            aria-hidden
                          />
                        ) : null}
                        <it.icon className="size-[17px] shrink-0" aria-hidden />
                        {!collapsed ? (
                          <>
                            <span className="flex-1 truncate">{it.label}</span>
                            {count != null && count > 0 ? <span className="text-[11px] tabular text-muted-foreground">{compact(count)}</span> : null}
                            {it.path === '/wrapped' ? <Badge tone="accent">New</Badge> : null}
                          </>
                        ) : (
                          <span className="sr-only">{it.label}</span>
                        )}
                      </>
                    )}
                  </NavLink>
                );
                const tooltip = !available ? 'Not in your export' : collapsed ? it.label : null;
                return (
                  <li key={it.path}>
                    {tooltip ? (
                      <Tooltip content={tooltip} side="right">
                        {/* Wrapper keeps Radix's asChild from stringifying NavLink's className function. */}
                        <span className="block">{link}</span>
                      </Tooltip>
                    ) : (
                      link
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

function BrandLogo({ collapsed }: { collapsed?: boolean }) {
  return collapsed ? <Logo variant="mark" className="size-8 shrink-0" /> : <Logo className="h-8 w-auto shrink-0" />;
}

function ThemeMenu() {
  const theme = useApp((s) => s.theme);
  const setSettings = useApp((s) => s.setSettings);
  const Icon = theme === 'dark' ? Moon : theme === 'light' ? Sun : Monitor;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={`Theme: ${theme}`}>
          <Icon />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem onSelect={() => setSettings({ theme: 'light' })}>
          <Sun /> Light
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => setSettings({ theme: 'dark' })}>
          <Moon /> Dark
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => setSettings({ theme: 'system' })}>
          <Monitor /> System
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function Layout() {
  const collapsed = useApp((s) => s.sidebarCollapsed);
  const setSettings = useApp((s) => s.setSettings);
  const blur = useApp((s) => s.blur);
  const clearAll = useApp((s) => s.clearAll);
  const mediaAvailable = useApp((s) => s.mediaAvailable);
  const isDemo = useApp((s) => s.isDemo);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [paletteOpen, setPaletteOpen] = React.useState(false);
  const loc = useLocation();
  const mainRef = React.useRef<HTMLElement>(null);
  const isLg = useMediaQuery('(min-width: 1024px)');
  const narrow = collapsed || !isLg;

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  React.useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
  }, [loc.pathname]);

  return (
    <div className={cn('flex h-dvh overflow-hidden', blur && 'privacy-blur')}>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-card focus:px-3 focus:py-2">
        Skip to content
      </a>
      {/* Desktop / tablet sidebar: icons-only below lg or when collapsed */}
      <aside className={cn('hidden shrink-0 flex-col border-r border-border bg-sidebar transition-[width] duration-200 md:flex', narrow ? 'w-[68px]' : 'w-64')}>
        <div className={cn('flex h-16 items-center px-4', narrow && 'justify-center px-0')}>
          <BrandLogo collapsed={narrow} />
        </div>
        <SidebarNav collapsed={narrow} />
        {isLg ? (
          <div className="border-t border-border p-3">
            <Button
              variant="ghost"
              size="sm"
              className={cn('w-full', narrow ? 'justify-center px-0' : 'justify-start')}
              onClick={() => setSettings({ sidebarCollapsed: !collapsed })}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <ChevronsRight /> : <ChevronsLeft />}
              {!narrow ? 'Collapse' : null}
            </Button>
          </div>
        ) : null}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center gap-2 border-b border-border bg-background/80 px-3 backdrop-blur sm:px-5">
          <RDialog.Root open={mobileOpen} onOpenChange={setMobileOpen}>
            <RDialog.Trigger asChild>
              <Button variant="ghost" size="icon" className="md:hidden" aria-label="Open navigation">
                <Menu />
              </Button>
            </RDialog.Trigger>
            <SheetContent title="Navigation">
              <div className="flex h-16 items-center px-4">
                <BrandLogo />
              </div>
              <SidebarNav collapsed={false} onNavigate={() => setMobileOpen(false)} />
            </SheetContent>
          </RDialog.Root>

          <button
            onClick={() => setPaletteOpen(true)}
            className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-xl border border-border bg-card px-3 text-sm text-muted-foreground transition-colors hover:bg-muted sm:max-w-sm cursor-pointer"
            aria-label="Search pages and usernames"
          >
            <Search className="size-4 shrink-0" aria-hidden />
            <span className="truncate">Search pages or @usernames…</span>
            <kbd className="ml-auto hidden rounded-md border border-border px-1.5 py-0.5 text-[10px] font-medium sm:inline">Ctrl K</kbd>
          </button>

          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <div className="hidden xl:block">
              <PrivacyBadge />
            </div>
            <div className="hidden sm:block xl:hidden">
              <PrivacyBadge compact />
            </div>
            <RangePicker
              trigger={
                <Button variant="outline" size="sm" aria-label="Date range">
                  <CalendarRange /> <RangeLabel />
                </Button>
              }
            />
            <Tooltip content={blur ? 'Turn off privacy blur' : 'Privacy blur: hide names and messages for screenshots'}>
              <Button variant="ghost" size="icon" onClick={() => {
                  navigator.vibrate?.(10);
                  setSettings({ blur: !blur });
                }}
                aria-pressed={blur} aria-label="Toggle privacy blur">
                {blur ? <EyeOff /> : <Eye />}
              </Button>
            </Tooltip>
            <ThemeMenu />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="Data menu">
                  <Trash2 />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <div className="px-2.5 py-2 text-xs text-muted-foreground">
                  {isDemo ? 'Demo data loaded' : mediaAvailable ? 'Archive loaded in memory' : 'Restored from this device (no media)'}
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem className="text-danger" onSelect={() => void clearAll()}>
                  <Trash2 /> Clear all data
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        {!mediaAvailable && !isDemo ? (
          <div className="border-b border-border bg-muted/60 px-5 py-2 text-xs text-muted-foreground">
            Restored from this device. Photos, videos and voice notes need the original ZIP — open it again from Settings to view media.
          </div>
        ) : null}

        <main id="main" ref={mainRef} className="relative min-h-0 flex-1 overflow-y-auto scrollbar-thin">
          <div className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            <Outlet />
          </div>
        </main>
      </div>
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
    </div>
  );
}

function RangeLabel() {
  const r = useApp((s) => s.range);
  return <span className="tabular">{r.kind === 'all' ? 'All time' : r.kind === 'year' ? r.year : 'Custom'}</span>;
}
