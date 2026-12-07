import { motion } from 'framer-motion';
import { ShieldCheck } from 'lucide-react';
import { useApp } from '../../app/store';

export function ImportProgress() {
  const p = useApp((s) => s.progress);
  const pctv = Math.round((p?.fraction ?? 0) * 100);
  return (
    <div className="flex min-h-dvh items-center justify-center px-6">
      <div className="w-full max-w-md text-center" role="status" aria-live="polite">
        <div className="mx-auto mb-6 size-14 rounded-2xl bg-accent-soft p-3.5 text-accent-soft-foreground">
          <motion.svg viewBox="0 0 24 24" className="size-7" animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1.6, ease: 'linear' }} aria-hidden>
            <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" />
            <path d="M21 12a9 9 0 0 0-9-9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
          </motion.svg>
        </div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">Reading your export</h1>
        <p className="mt-1 min-h-5 truncate text-sm text-muted-foreground">{p?.stage ?? 'Starting…'}</p>
        <div className="mt-6 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={pctv} aria-valuemin={0} aria-valuemax={100} aria-label="Import progress">
          <motion.div className="h-full rounded-full bg-accent" animate={{ width: `${Math.max(3, pctv)}%` }} transition={{ duration: 0.2 }} />
        </div>
        <div className="mt-2 text-xs tabular text-muted-foreground">{pctv}%</div>
        <p className="mt-8 inline-flex items-center gap-1.5 text-xs text-success">
          <ShieldCheck className="size-3.5" aria-hidden /> Processed on your device — nothing is uploaded
        </p>
      </div>
    </div>
  );
}
