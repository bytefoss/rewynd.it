import * as React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { EmptyState } from '../components/common';
import { Button } from '../components/ui';
import { useApp } from './store';

// A deploy replaces hashed chunks, so a tab opened before it can no longer load lazy pages.
// Chrome and Firefox say "...dynamically imported module", Safari "Importing a module script failed".
const isStaleChunk = (e: Error) =>
  /dynamically imported module|Importing a module script failed/i.test(e.message);

const RELOAD_KEY = 'rewynd:chunk-reload';

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error) {
    // Logged locally only — there is no error tracker.
    console.error(error);
    if (!isStaleChunk(error)) return;
    const { data, remember, isDemo } = useApp.getState();
    // Reload by itself only when nothing unsaved would be lost, and at most once a minute to avoid a loop.
    const last = Number(sessionStorage.getItem(RELOAD_KEY) ?? 0);
    if ((!data || remember || isDemo) && Date.now() - last > 60_000) {
      sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
      location.reload();
    }
  }
  render() {
    const { error } = this.state;
    if (error && isStaleChunk(error))
      return (
        <EmptyState
          icon={RefreshCw}
          title="rewynd.it was updated"
          description="A new version came out while this tab was open. Reload to keep going. If you didn't choose to keep your data on this device, you'll need to open your export again."
          action={<Button onClick={() => location.reload()}>Reload</Button>}
        />
      );
    if (error)
      return (
        <EmptyState
          icon={AlertTriangle}
          title="This page hit a snag"
          description={`Something in your export had an unexpected shape (${error.message}). The rest of the app still works — check Settings → Import report for details.`}
          action={<Button variant="outline" onClick={() => this.setState({ error: null })}>Try again</Button>}
        />
      );
    return this.props.children;
  }
}
