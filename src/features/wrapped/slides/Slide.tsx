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
  if (kind === 'fingerprint') return rhythm ? <Fingerprint rhythm={rhythm} color={palette.accent} fg={palette.fg} anim={anim} /> : null;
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

/**
 * The user's own activity clock: 24 hourly spokes (midnight at the top) ringed by 12 monthly dots, with an emoji for
 * their busiest time of day. In the player the spokes burst out, a wave runs round the dial and the dots orbit.
 */
function Fingerprint({ rhythm, color, fg, anim }: { rhythm: Rhythm; color: string; fg: string; anim: boolean }) {
  const hourMax = Math.max(...rhythm.hours);
  const monthMax = Math.max(...rhythm.months);
  if (!hourMax) return null;
  const peakHour = rhythm.hours.indexOf(hourMax);
  const timeOfDay = peakHour < 5 || peakHour >= 21 ? 'night' : peakHour < 9 ? 'morning' : peakHour < 17 ? 'day' : 'evening';
  const at = (i: number, n: number, r: number) => {
    const a = (i / n) * 2 * Math.PI - Math.PI / 2;
    return [r * Math.cos(a), r * Math.sin(a)];
  };
  return (
    <div className="absolute right-8 top-14 size-[250px]" aria-hidden>
      <svg viewBox="-100 -100 200 200" className="size-full overflow-visible">
        {rhythm.hours.map((v, h) => {
          const length = 6 + 42 * (v / hourMax);
          return (
            <g key={h} transform={`rotate(${(h / 24) * 360})`}>
              <motion.g initial={anim ? { scale: 0 } : false} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 12, delay: 0.2 + h * 0.035 }} style={{ originX: 0, originY: 1 }}>
                <motion.rect
                  x={-2.6}
                  y={-36 - length}
                  width={5.2}
                  height={length}
                  rx={2.6}
                  fill={h === peakHour ? fg : color}
                  fillOpacity={h === peakHour ? 1 : 0.45 + 0.55 * (v / hourMax)}
                  style={{ originY: 1 }}
                  animate={anim ? { scaleY: [1, 0.72, 1] } : undefined}
                  transition={anim ? { duration: 1.8, repeat: Infinity, ease: 'easeInOut', delay: 1.4 + h * 0.075 } : undefined}
                />
              </motion.g>
            </g>
          );
        })}
        <motion.g animate={anim ? { rotate: 360 } : undefined} transition={anim ? { duration: 60, repeat: Infinity, ease: 'linear' } : undefined}>
          {rhythm.months.map((v, m) => {
            const [x, y] = at(m, 12, 93);
            return <circle key={m} cx={x} cy={y} r={1.8 + 3 * (monthMax ? v / monthMax : 0)} fill={color} fillOpacity={0.75} />;
          })}
        </motion.g>
      </svg>
      <motion.svg
        viewBox="-24 -24 48 48"
        className="absolute left-1/2 top-1/2 -ml-9 -mt-9 size-18 overflow-visible"
        initial={anim ? { scale: 0, rotate: -30 } : false}
        animate={anim ? { scale: 1, rotate: [0, -14, 12, -6, 0] } : { scale: 1 }}
        transition={anim ? { scale: { type: 'spring', stiffness: 300, damping: 10, delay: 1.1 }, rotate: { duration: 0.9, delay: 2.2, repeat: Infinity, repeatDelay: 2.6 } } : undefined}
      >
        <TimeOfDayIcon kind={timeOfDay} color={fg} accent={color} />
      </motion.svg>
    </div>
  );
}

/** Busiest time of day as a tiny drawing in the slide's colours, centred on (0,0) in a 48-unit box. */
function TimeOfDayIcon({ kind, color, accent }: { kind: 'night' | 'morning' | 'day' | 'evening'; color: string; accent: string }) {
  const rays = (count: number, from: number, to: number, start = 0, sweep = 360, cy = 0) =>
    Array.from({ length: count }, (_, i) => {
      const a = ((start + (sweep / (count - (sweep === 360 ? 0 : 1))) * i) * Math.PI) / 180;
      return <line key={i} x1={from * Math.cos(a)} y1={cy + from * Math.sin(a)} x2={to * Math.cos(a)} y2={cy + to * Math.sin(a)} stroke={accent} strokeWidth={3} strokeLinecap="round" />;
    });
  if (kind === 'night')
    return (
      <>
        <path d="M6 -16 A16 16 0 1 0 16 8 A12 12 0 1 1 6 -16 Z" fill={color} />
        <path d="M15 -15 l1.6 3.4 3.4 1.6 -3.4 1.6 -1.6 3.4 -1.6 -3.4 -3.4 -1.6 3.4 -1.6 Z" fill={accent} />
      </>
    );
  if (kind === 'day')
    return (
      <>
        {rays(8, 15, 21)}
        <circle r={10} fill={color} />
      </>
    );
  // Morning and evening: half a sun on the horizon, with rays only for the sunrise.
  return (
    <>
      {kind === 'morning' ? rays(5, 15, 21, 180, 180, 6) : null}
      <path d="M-12 6 A12 12 0 0 1 12 6 Z" fill={color} />
      <line x1={-20} y1={6} x2={20} y2={6} stroke={accent} strokeWidth={3} strokeLinecap="round" />
      {kind === 'evening' ? (
        <>
          <line x1={-12} y1={13} x2={12} y2={13} stroke={accent} strokeWidth={3} strokeLinecap="round" strokeOpacity={0.6} />
          <line x1={-6} y1={19} x2={6} y2={19} stroke={accent} strokeWidth={3} strokeLinecap="round" strokeOpacity={0.35} />
        </>
      ) : null}
    </>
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
