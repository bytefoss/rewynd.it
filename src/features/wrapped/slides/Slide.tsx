import * as React from 'react';
import { animate, motion, useReducedMotion } from 'framer-motion';
import { APP_NAME } from '../../../app/brand';
import { REVEAL_RISE, REVEAL_SECONDS } from '../export/frames';

/** Logical slide size. Captured at 2× for 1080 × 1920 PNG/video frames. */
export const SLIDE_W = 540;
export const SLIDE_H = 960;

export interface SlideCtxValue {
  /** Static = final state, no animation (used for PNG/video export). */
  isStatic: boolean;
  anonymize: boolean;
}
export const SlideCtx = React.createContext<SlideCtxValue>({ isStatic: false, anonymize: false });
export const useSlide = () => React.useContext(SlideCtx);

export type ShapeKind = 'circles' | 'blob' | 'grid' | 'rays' | 'none' | 'fingerprint';

export interface Palette {
  bg: string;
  fg: string;
  accent: string;
  muted: string;
}

export interface Rhythm {
  hours: number[];
  months: number[];
}

export function SlideFrame({ palette, year, children, shapes = 'circles', rhythm }: { palette: Palette; year: number; children: React.ReactNode; shapes?: ShapeKind; rhythm?: Rhythm }) {
  return (
    <div
      className="relative overflow-hidden font-display"
      style={{ width: SLIDE_W, height: SLIDE_H, background: palette.bg, color: palette.fg, fontFamily: 'var(--font-display)' }}
    >
      <Shapes kind={shapes} palette={palette} rhythm={rhythm} />
      <div className="relative z-10 flex h-full flex-col px-11 pb-14 pt-20">{children}</div>
      <div className="absolute inset-x-0 bottom-6 z-10 flex items-center justify-between px-11 text-[13px] font-semibold tracking-wide" style={{ color: palette.muted }}>
        <span>{APP_NAME.toUpperCase()}</span>
        <span>WRAPPED {year}</span>
      </div>
    </div>
  );
}

function Shapes({ kind, palette, rhythm }: { kind: ShapeKind; palette: Palette; rhythm?: Rhythm }) {
  const { isStatic } = useSlide();
  const reduce = useReducedMotion();
  const anim = !isStatic && !reduce;
  if (kind === 'none') return null;
  if (kind === 'fingerprint') return rhythm ? <Fingerprint rhythm={rhythm} color={palette.accent} anim={anim} /> : null;
  if (kind === 'circles')
    return (
      <>
        <motion.div
          className="absolute -right-24 -top-24 size-[340px] rounded-full"
          style={{ background: palette.accent, opacity: 0.9 }}
          initial={anim ? { scale: 0.6, opacity: 0 } : false}
          animate={{ scale: 1, opacity: 0.9 }}
          transition={{ duration: 0.8, ease: [0.2, 0.8, 0.2, 1] }}
        />
        <motion.div
          className="absolute -bottom-28 -left-20 size-[260px] rounded-full border-[28px]"
          style={{ borderColor: palette.accent, opacity: 0.35 }}
          initial={anim ? { scale: 0.5, rotate: -30 } : false}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ duration: 1, delay: 0.1 }}
        />
      </>
    );
  if (kind === 'blob')
    return (
      <motion.svg
        viewBox="0 0 200 200"
        className="absolute -right-28 top-40 size-[460px]"
        initial={anim ? { rotate: -20, opacity: 0 } : false}
        animate={{ rotate: 0, opacity: 0.85 }}
        transition={{ duration: 1 }}
        aria-hidden
      >
        <path fill={palette.accent} d="M43.6,-58.4C55.4,-47.7,62.9,-33.1,67.1,-17.2C71.3,-1.3,72.3,15.9,65.5,29.3C58.7,42.7,44.1,52.3,28.5,59.4C12.9,66.5,-3.7,71.1,-19.9,68C-36.1,64.9,-51.9,54.1,-61.3,39.4C-70.7,24.7,-73.7,6.1,-69.6,-10.4C-65.5,-26.9,-54.3,-41.3,-40.6,-51.6C-26.9,-61.9,-13.4,-68.1,1.3,-69.9C16,-71.7,31.9,-69.2,43.6,-58.4Z" transform="translate(100 100)" />
      </motion.svg>
    );
  if (kind === 'grid')
    return (
      <div className="absolute inset-0" style={{ backgroundImage: `radial-gradient(${palette.accent} 2px, transparent 2px)`, backgroundSize: '28px 28px', opacity: 0.25 }} aria-hidden />
    );
  return (
    <motion.div
      className="absolute left-1/2 top-[38%] size-[1100px] -translate-x-1/2 -translate-y-1/2"
      style={{ background: `repeating-conic-gradient(${palette.accent} 0deg 8deg, transparent 8deg 24deg)`, opacity: 0.18, borderRadius: '50%' }}
      initial={anim ? { rotate: -30 } : false}
      animate={{ rotate: 0 }}
      transition={{ duration: 6, ease: 'easeOut' }}
      aria-hidden
    />
  );
}

/** The user's own activity shape: 24 hourly spikes (midnight at the top) ringed by 12 monthly dots. */
function Fingerprint({ rhythm, color, anim }: { rhythm: Rhythm; color: string; anim: boolean }) {
  const hourMax = Math.max(...rhythm.hours);
  const monthMax = Math.max(...rhythm.months);
  if (!hourMax) return null;
  const at = (i: number, n: number, r: number) => {
    const a = (i / n) * 2 * Math.PI - Math.PI / 2;
    return [r * Math.cos(a), r * Math.sin(a)];
  };
  const points = rhythm.hours.map((v, h) => at(h, 24, 34 + 50 * (v / hourMax)));
  // Smooth closed curve: each vertex is a control point between neighbouring midpoints.
  const mid = (i: number) => {
    const [x1, y1] = points[i];
    const [x2, y2] = points[(i + 1) % points.length];
    return `${((x1 + x2) / 2).toFixed(2)} ${((y1 + y2) / 2).toFixed(2)}`;
  };
  const path = `M${mid(points.length - 1)} ` + points.map(([x, y], i) => `Q${x.toFixed(2)} ${y.toFixed(2)} ${mid(i)}`).join(' ') + 'Z';
  return (
    <motion.svg
      viewBox="-100 -100 200 200"
      className="absolute -right-40 -top-16 size-[560px]"
      initial={anim ? { scale: 0.4, rotate: -40, opacity: 0 } : false}
      animate={{ scale: 1, rotate: 0, opacity: 1 }}
      transition={{ duration: 1.2, ease: [0.2, 0.8, 0.2, 1] }}
      aria-hidden
    >
      <circle r={30} fill="none" stroke={color} strokeOpacity={0.35} strokeWidth={0.6} />
      <path d={path} fill={color} fillOpacity={0.22} stroke={color} strokeWidth={1.4} strokeLinejoin="round" />
      {rhythm.months.map((v, m) => {
        const [x, y] = at(m, 12, 93);
        return <circle key={m} cx={x} cy={y} r={1.2 + 4.3 * (monthMax ? v / monthMax : 0)} fill={color} fillOpacity={0.85} />;
      })}
    </motion.svg>
  );
}

export function CountUp({ value, className, style, suffix = '' }: { value: number; className?: string; style?: React.CSSProperties; suffix?: string }) {
  const { isStatic } = useSlide();
  const reduce = useReducedMotion();
  const still = isStatic || !!reduce;
  const [animated, setN] = React.useState(0);
  const n = still ? value : animated;
  React.useEffect(() => {
    if (still) return;
    const c = animate(0, value, { duration: 1.4, ease: [0.16, 1, 0.3, 1], onUpdate: (v) => setN(Math.round(v)) });
    return () => c.stop();
  }, [value, still]);
  return (
    <span className={className} style={{ fontVariantNumeric: 'tabular-nums', ...style }}>
      {n.toLocaleString()}
      {suffix}
    </span>
  );
}

/** Staggered entrance for slide content. */
export function Reveal({ children, delay = 0, className, style }: { children: React.ReactNode; delay?: number; className?: string; style?: React.CSSProperties }) {
  const { isStatic } = useSlide();
  const reduce = useReducedMotion();
  if (isStatic || reduce)
    return (
      // data-reveal lets the video export replay this entrance (see export/frames.ts).
      <div className={className} style={style} data-reveal={delay}>
        {children}
      </div>
    );
  return (
    <motion.div className={className} style={style} initial={{ opacity: 0, y: REVEAL_RISE }} animate={{ opacity: 1, y: 0 }} transition={{ duration: REVEAL_SECONDS, delay, ease: [0.2, 0.8, 0.2, 1] }}>
      {children}
    </motion.div>
  );
}

export function Kicker({ children, color }: { children: React.ReactNode; color: string }) {
  return (
    <div className="text-[17px] font-bold uppercase tracking-[0.18em]" style={{ color }}>
      {children}
    </div>
  );
}
