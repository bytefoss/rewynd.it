import * as React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Pause, Play, Share2, X } from 'lucide-react';
import { SLIDE_H, SLIDE_W, SlideCtx } from './slides/Slide';
import type { SlideSpec } from './slides/specs';

const DURATION = 6000;

export function WrappedPlayer({
  slides,
  anonymize,
  onClose,
  onShare,
  startAt = 0,
}: {
  slides: SlideSpec[];
  anonymize: boolean;
  onClose: () => void;
  onShare: (i: number) => void;
  startAt?: number;
}) {
  // dir 0 = just opened: the first slide appears in place, but its own entrance animations still play.
  const [{ i, dir }, setPos] = React.useState({ i: startAt, dir: 0 });
  const [paused, setPaused] = React.useState(false);
  const [elapsed, setElapsed] = React.useState(0);
  const [scale, setScale] = React.useState(1);
  const reduce = useReducedMotion();
  const press = React.useRef<{ t: number; x: number; y: number } | null>(null);
  const holdTimer = React.useRef<number | null>(null);
  const dialogRef = React.useRef<HTMLDivElement>(null);

  const go = React.useCallback(
    (n: number) => {
      if (n < 0) return;
      if (n >= slides.length) return onClose();
      setPos({ i: n, dir: n > i ? 1 : -1 });
      setElapsed(0);
    },
    [i, slides.length, onClose],
  );

  React.useEffect(() => {
    const fit = () => setScale(Math.min((window.innerWidth - 16) / SLIDE_W, (window.innerHeight - 96) / SLIDE_H, 1.4));
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  React.useEffect(() => {
    dialogRef.current?.focus();
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // Auto-advance timer: time accumulates in a ref; the frame callback advances the slide.
  const goRef = React.useRef(go);
  const elapsedRef = React.useRef(0);
  React.useEffect(() => {
    goRef.current = go;
  }, [go]);
  React.useEffect(() => {
    elapsedRef.current = 0;
  }, [i]);
  React.useEffect(() => {
    if (paused) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      elapsedRef.current += now - last;
      last = now;
      setElapsed(elapsedRef.current);
      if (elapsedRef.current >= DURATION) {
        goRef.current(i + 1);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [paused, i]);

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight') go(i + 1);
    else if (e.key === 'ArrowLeft') go(i - 1);
    else if (e.key === 'Escape') onClose();
    else if (e.key === ' ') {
      e.preventDefault();
      setPaused((p) => !p);
    } else return;
    e.preventDefault();
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button')) return;
    press.current = { t: performance.now(), x: e.clientX, y: e.clientY };
    holdTimer.current = window.setTimeout(() => {
      navigator.vibrate?.(4);
      setPaused(true);
    }, 200);
  };
  const onPointerUp = (e: React.PointerEvent) => {
    if (holdTimer.current) clearTimeout(holdTimer.current);
    const p = press.current;
    press.current = null;
    if (!p) return;
    const dx = e.clientX - p.x;
    const dt = performance.now() - p.t;
    if (Math.abs(dx) > 50) {
      navigator.vibrate?.(6);
      setPaused(false);
      go(dx < 0 ? i + 1 : i - 1);
      return;
    }
    if (dt < 250) {
      navigator.vibrate?.(6);
      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
      go(e.clientX - rect.left < rect.width / 3 ? i - 1 : i + 1);
    }
    setPaused(false);
  };

  const s = slides[i];
  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-roledescription="story"
      aria-label={`Wrapped slide ${i + 1} of ${slides.length}: ${s.title}`}
      tabIndex={-1}
      onKeyDown={onKey}
      className="fixed inset-0 z-[60] flex flex-col items-center justify-center bg-black/95 outline-none"
    >
      <div className="relative" style={{ width: SLIDE_W * scale, height: SLIDE_H * scale }}>
        <div
          className="absolute inset-0 touch-none select-none overflow-hidden rounded-[22px]"
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerCancel={() => {
            if (holdTimer.current) clearTimeout(holdTimer.current);
            setPaused(false);
          }}
          onContextMenu={(e) => e.preventDefault()}
        >
          <AnimatePresence custom={dir} mode="popLayout">
            <motion.div
              key={s.id}
              custom={dir}
              initial={dir === 0 ? false : reduce ? { opacity: 0 } : { x: dir * 60, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={reduce ? { opacity: 0 } : { x: -dir * 60, opacity: 0 }}
              transition={reduce ? { duration: 0.2 } : { type: 'spring', stiffness: 420, damping: 36 }}
              style={{ position: 'absolute', inset: 0 }}
            >
              <div style={{ transform: `scale(${scale})`, transformOrigin: 'top left', width: SLIDE_W, height: SLIDE_H }}>
                <SlideCtx.Provider value={{ isStatic: false, anonymize }}>{s.render()}</SlideCtx.Provider>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
        {/* progress */}
        <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex gap-1" aria-hidden>
          {slides.map((x, k) => (
            <div key={x.id} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/35">
              <div className="h-full bg-white" style={{ width: k < i ? '100%' : k === i ? `${Math.min(100, (elapsed / DURATION) * 100)}%` : '0%' }} />
            </div>
          ))}
        </div>
        <div className="absolute right-2 top-6 z-20 flex gap-1">
          <button className="rounded-full bg-black/35 p-2 text-white hover:bg-black/55" onClick={() => setPaused((p) => !p)} aria-label={paused ? 'Play' : 'Pause'}>
            {paused ? <Play className="size-4" /> : <Pause className="size-4" />}
          </button>
          <button className="rounded-full bg-black/35 p-2 text-white hover:bg-black/55" onClick={onClose} aria-label="Close Wrapped">
            <X className="size-4" />
          </button>
        </div>
      </div>
      <div className="mt-4 flex items-center gap-3">
        <button onClick={() => onShare(i)} className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-black hover:bg-white/90">
          <Share2 className="size-4" /> Save / share this slide
        </button>
        <span className="text-xs text-white/60 tabular-nums" aria-live="polite">
          {i + 1} / {slides.length}
        </span>
      </div>
      <p className="sr-only">Use left and right arrow keys to navigate, space to pause, Escape to close.</p>
    </div>
  );
}
