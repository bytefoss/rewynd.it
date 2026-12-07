import * as React from 'react';
import { AlertTriangle } from 'lucide-react';
import { EmptyState } from '../components/common';
import { Button } from '../components/ui';

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error) {
    // Logged locally only — there is no error tracker.
    console.error(error);
  }
  render() {
    if (this.state.error)
      return (
        <EmptyState
          icon={AlertTriangle}
          title="This page hit a snag"
          description={`Something in your export had an unexpected shape (${this.state.error.message}). The rest of the app still works — check Settings → Import report for details.`}
          action={<Button variant="outline" onClick={() => this.setState({ error: null })}>Try again</Button>}
        />
      );
    return this.props.children;
  }
}
