/**
 * Dynamic slide list. Each builder is `(data, year) => SlideSpec | null`; null skips the slide
 * when the export doesn't have enough data for that year.
 */
import * as React from 'react';
import type { Archetype, WrappedData } from '../../../lib/insights/wrapped';
import { MONTHS, WEEKDAYS, hourLabel } from '../../../lib/insights/time';
import { anonymizeName } from '../../../lib/privacy/mask';
import { CountUp, Kicker, type Palette, Reveal, type ShapeKind, SlideFrame, useSlide } from './Slide';

export interface SlideSpec {
  id: string;
  title: string;
  palette: Palette;
  render: () => React.ReactElement;
}

type Builder = (w: WrappedData, year: number, P: SlidePalettes) => SlideSpec | null;

const pal = (bg: string, fg: string, accent: string): Palette => ({ bg, fg, accent, muted: `${fg}99` });

/**
 * Each personality gets its own colours and background texture across the whole Wrapped.
 * Dark palettes need a bright accent; light ones a deep accent that white text can sit on.
 * Solid shapes (circles, blob) stay per slide because each slide's layout is built around them.
 */
const THEMES: Record<Archetype['id'], { dark: [Palette, Palette]; light: [Palette, Palette]; texture: ShapeKind }> = {
  'night-owl': {
    dark: [pal('#0b1026', '#e0e7ff', '#a5b4fc'), pal('#1e1b4b', '#eef2ff', '#fde68a')],
    light: [pal('#e0e7ff', '#1e1b4b', '#4338ca'), pal('#ede9fe', '#2e1065', '#6d28d9')],
    texture: 'grid',
  },
  storyteller: {
    dark: [pal('#431407', '#fff7ed', '#fdba74'), pal('#4c0519', '#fff1f2', '#fda4af')],
    light: [pal('#ffedd5', '#431407', '#c2410c'), pal('#ffe4e6', '#4c0519', '#e11d48')],
    texture: 'rays',
  },
  connector: {
    dark: [pal('#172554', '#eff6ff', '#60a5fa'), pal('#083344', '#ecfeff', '#67e8f9')],
    light: [pal('#dbeafe', '#172554', '#1d4ed8'), pal('#cffafe', '#083344', '#0e7490')],
    texture: 'grid',
  },
  curator: {
    dark: [pal('#18181b', '#fafafa', '#5eead4'), pal('#1c1917', '#fafaf9', '#fcd34d')],
    light: [pal('#f4f4f5', '#18181b', '#0f766e'), pal('#e7e5e4', '#1c1917', '#b45309')],
    texture: 'grid',
  },
  lurker: {
    dark: [pal('#1f2937', '#f3f4f6', '#cbd5e1'), pal('#334155', '#f8fafc', '#a5f3fc')],
    light: [pal('#e5e7eb', '#111827', '#475569'), pal('#f1f5f9', '#0f172a', '#334155')],
    texture: 'none',
  },
  explorer: {
    dark: [pal('#0b3b3a', '#f0fdf4', '#d9f99d'), pal('#1e3a8a', '#eff6ff', '#fcd34d')],
    light: [pal('#fde047', '#1c1917', '#0f766e'), pal('#ffedd5', '#431407', '#ea580c')],
    texture: 'rays',
  },
};

/** Names for the colour picker; each palette is also the default for its personality. */
export const THEME_NAMES: Record<Archetype['id'], string> = {
  'night-owl': 'Midnight',
  storyteller: 'Sunset',
  connector: 'Ocean',
  curator: 'Gallery',
  lurker: 'Slate',
  explorer: 'Citrus',
};

/** Slides alternate dark and light, cycling the theme's two palettes of each. */
function slidePalettes(id: Archetype['id']) {
  const { dark: [d0, d1], light: [l0, l1], texture } = THEMES[id];
  return {
    texture,
    intro: d0, followers: l0, ratio: d1, messages: l1, top: d0, busy: d1, voice: l0, shares: d0,
    likes: l1, tags: d1, reels: l0, reelTime: d0, reelYear: l1, habits: d0, stories: l0, saved: d0, comments: l1, persona: d1, summary: l0,
  };
}
type SlidePalettes = ReturnType<typeof slidePalettes>;

function Name({ children }: { children: string }) {
  const { anonymize } = useSlide();
  return <>{anonymizeName(children, anonymize)}</>;
}
function User({ u }: { u: string }) {
  const { anonymize } = useSlide();
  return <>{anonymize ? anonymizeName(u, true) : `@${u}`}</>;
}

const H1 = ({ children, size = 64 }: { children: React.ReactNode; size?: number }) => (
  <h2 className="font-extrabold leading-[0.95] tracking-tight" style={{ fontSize: size }}>
    {children}
  </h2>
);

function TopList({ items, palette, user = true }: { items: { key: string; count: number }[]; palette: Palette; user?: boolean }) {
  return (
    <ol className="space-y-3">
      {items.map((it, i) => (
        <Reveal key={it.key} delay={0.5 + i * 0.12}>
          <li className="flex items-baseline gap-4">
            <span className="w-8 text-[26px] font-black" style={{ color: palette.accent }}>
              {i + 1}
            </span>
            <span className="min-w-0 flex-1 truncate text-[28px] font-bold">{user ? <User u={it.key} /> : it.key}</span>
            <span className="text-[20px] font-semibold tabular-nums" style={{ color: palette.muted }}>
              {it.count.toLocaleString()}
            </span>
          </li>
        </Reveal>
      ))}
    </ol>
  );
}

const fmtDay = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });

const intro: Builder = (w, year, P) => ({
  id: 'intro',
  title: 'Intro',
  palette: P.intro,
  render: () => (
    <SlideFrame palette={P.intro} year={year} shapes="fingerprint" rhythm={w.rhythm}>
      <div className="flex flex-1 flex-col justify-center">
        <Reveal>
          <Kicker color={P.intro.accent}>Hey {w.name.split(' ')[0]},</Kicker>
        </Reveal>
        <Reveal delay={0.2}>
          <H1 size={88}>
            Your {year}
            <br />
            on Instagram
          </H1>
        </Reveal>
        <Reveal delay={0.45} className="mt-8 max-w-[380px] text-[22px] font-medium leading-snug" style={{ color: P.intro.muted }}>
          Every like, story and late-night DM — counted on your own device.
        </Reveal>
      </div>
    </SlideFrame>
  ),
});

const followers: Builder = (w, year, P) => {
  const f = w.followers;
  if (!f.newThisYear) return null;
  const growth = f.newLastYear ? Math.round(((f.newThisYear - f.newLastYear) / f.newLastYear) * 100) : null;
  return {
    id: 'followers',
    title: 'New followers',
    palette: P.followers,
    render: () => (
      <SlideFrame palette={P.followers} year={year} shapes="circles">
        <Reveal>
          <Kicker color={P.followers.accent}>New followers</Kicker>
        </Reveal>
        <div className="mt-auto">
          <Reveal delay={0.15}>
            <CountUp value={f.newThisYear} className="block text-[180px] font-black leading-none tracking-tighter" />
          </Reveal>
          <Reveal delay={0.35} className="mt-4 text-[30px] font-bold leading-tight">
            people started following you in {year}.
          </Reveal>
          {growth != null ? (
            <Reveal delay={0.55} className="mt-6 inline-block rounded-full px-5 py-2 text-[22px] font-bold" style={{ background: P.followers.fg, color: P.followers.bg }}>
              {growth >= 0 ? '▲' : '▼'} {Math.abs(growth)}% vs {year - 1}
            </Reveal>
          ) : null}
          {f.topMonth ? (
            <Reveal delay={0.7} className="mt-6 text-[22px] font-semibold" style={{ color: P.followers.muted }}>
              {MONTHS[f.topMonth.month]} was your biggest month (+{f.topMonth.count}).
            </Reveal>
          ) : null}
        </div>
      </SlideFrame>
    ),
  };
};

const ratio: Builder = (w, year, P) => {
  const r = w.ratio;
  if (!r.following) return null;
  const pct = Math.round((r.mutuals / r.following) * 100);
  const verdict = pct >= 90 ? 'Basically everyone follows you back. Iconic.' : pct >= 70 ? 'Most of your follows are mutual. Healthy!' : 'You follow a lot of people who keep it one-way.';
  return {
    id: 'ratio',
    title: 'Mutuals',
    palette: P.ratio,
    render: () => (
      <SlideFrame palette={P.ratio} year={year} shapes={P.texture}>
        <Reveal>
          <Kicker color={P.ratio.accent}>The follow-back test</Kicker>
        </Reveal>
        <div className="mt-auto">
          <Reveal delay={0.15}>
            <CountUp value={pct} suffix="%" className="block text-[170px] font-black leading-none tracking-tighter" style={{ color: P.ratio.accent }} />
          </Reveal>
          <Reveal delay={0.3} className="mt-2 text-[30px] font-bold leading-tight">
            of the accounts you follow follow you back.
          </Reveal>
          <Reveal delay={0.5} className="mt-8 grid grid-cols-3 gap-3 text-center">
            {[
              ['Mutuals', r.mutuals],
              ['Not back', r.notBack],
              ['Fans', r.fans],
            ].map(([l, v]) => (
              <div key={l as string} className="rounded-3xl px-2 py-4" style={{ background: 'rgba(255,255,255,.1)' }}>
                <div className="text-[40px] font-black tabular-nums">{(v as number).toLocaleString()}</div>
                <div className="text-[16px] font-semibold" style={{ color: P.ratio.muted }}>
                  {l}
                </div>
              </div>
            ))}
          </Reveal>
          <Reveal delay={0.7} className="mt-6 text-[21px] font-medium" style={{ color: P.ratio.muted }}>
            {verdict}
          </Reveal>
        </div>
      </SlideFrame>
    ),
  };
};

const messages: Builder = (w, year, P) => {
  const m = w.messages;
  if (m.sent + m.received < 10) return null;
  return {
    id: 'messages',
    title: 'Messages',
    palette: P.messages,
    render: () => (
      <SlideFrame palette={P.messages} year={year} shapes="blob">
        <Reveal>
          <Kicker color={P.messages.accent}>In your DMs</Kicker>
        </Reveal>
        <div className="mt-auto space-y-6">
          <Reveal delay={0.15}>
            <CountUp value={m.sent} className="block text-[130px] font-black leading-none tracking-tighter" />
            <div className="text-[28px] font-bold">messages sent</div>
          </Reveal>
          <Reveal delay={0.35}>
            <CountUp value={m.received} className="block text-[88px] font-black leading-none tracking-tighter" style={{ color: P.messages.accent }} />
            <div className="text-[26px] font-bold">received</div>
          </Reveal>
          <Reveal delay={0.55} className="rounded-3xl px-6 py-5 text-[24px] font-bold" style={{ background: P.messages.fg, color: P.messages.bg }}>
            You chatted on {m.days} {m.days === 1 ? 'day' : 'days'} this year.
          </Reveal>
        </div>
      </SlideFrame>
    ),
  };
};

const topPerson: Builder = (w, year, P) => {
  const p = w.messages.topPeople;
  if (!p.length) return null;
  return {
    id: 'top-person',
    title: 'Your #1 DM',
    palette: P.top,
    render: () => (
      <SlideFrame palette={P.top} year={year} shapes="circles">
        <Reveal>
          <Kicker color={P.top.accent}>Your #1 in the DMs</Kicker>
        </Reveal>
        <Reveal delay={0.15} className="mt-8">
          <H1 size={p[0].key.length > 16 ? 54 : 68}>
            <Name>{p[0].key}</Name>
          </H1>
          <div className="mt-3 text-[24px] font-semibold" style={{ color: P.top.muted }}>
            {p[0].count.toLocaleString()} messages together
          </div>
        </Reveal>
        {p.length > 1 ? (
          <div className="mt-auto">
            <Reveal delay={0.35} className="mb-5 text-[20px] font-bold uppercase tracking-[0.14em]" style={{ color: P.top.accent }}>
              Your top {p.length}
            </Reveal>
            <div className="flex items-end justify-center gap-3">
              {[p[1], p[0], p[2]].map((x, i) =>
                x ? (
                  <Reveal key={x.key} delay={0.45 + i * 0.12} className="flex w-[140px] flex-col items-center">
                    <div className="mb-2 w-full truncate text-center text-[17px] font-bold">
                      <Name>{x.key}</Name>
                    </div>
                    <div
                      className="flex w-full items-start justify-center rounded-t-3xl pt-3 text-[40px] font-black"
                      style={{ height: i === 1 ? 210 : i === 0 ? 150 : 110, background: i === 1 ? P.top.accent : 'rgba(255,255,255,.14)', color: i === 1 ? P.top.bg : P.top.fg }}
                    >
                      {i === 1 ? 1 : i === 0 ? 2 : 3}
                    </div>
                  </Reveal>
                ) : (
                  <div key={i} className="w-[140px]" />
                ),
              )}
            </div>
            {p.slice(3).map((x, i) => (
              <Reveal key={x.key} delay={0.85 + i * 0.1} className="mt-3 flex justify-between text-[20px] font-semibold" style={{ color: P.top.muted }}>
                <span>
                  {i + 4}. <Name>{x.key}</Name>
                </span>
                <span className="tabular-nums">{x.count.toLocaleString()}</span>
              </Reveal>
            ))}
          </div>
        ) : null}
      </SlideFrame>
    ),
  };
};

const busiest: Builder = (w, year, P) => {
  const m = w.messages;
  if (!m.busiestDay || m.peakHour == null) return null;
  const owl = m.peakHour < 5;
  return {
    id: 'busiest',
    title: 'Busiest day',
    palette: P.busy,
    render: () => (
      <SlideFrame palette={P.busy} year={year} shapes={P.texture}>
        <Reveal>
          <Kicker color={P.busy.accent}>Your busiest chat day</Kicker>
        </Reveal>
        <Reveal delay={0.15} className="mt-6">
          <H1 size={58}>{fmtDay(m.busiestDay!.day)}</H1>
          <div className="mt-3 text-[26px] font-semibold" style={{ color: P.busy.muted }}>
            <CountUp value={m.busiestDay!.count} /> messages in one day
          </div>
        </Reveal>
        <div className="mt-auto">
          <Reveal delay={0.4} className="text-[110px] leading-none">
            {owl ? '🌙' : m.peakHour! < 12 ? '☀️' : m.peakHour! < 18 ? '🌤️' : '🌆'}
          </Reveal>
          <Reveal delay={0.55} className="mt-4 text-[24px] font-semibold" style={{ color: P.busy.muted }}>
            Peak hour
          </Reveal>
          <Reveal delay={0.6}>
            <H1 size={96}>{hourLabel(m.peakHour!)}</H1>
          </Reveal>
          {owl ? (
            <Reveal delay={0.75} className="mt-4 inline-block rounded-full px-5 py-2 text-[22px] font-bold" style={{ background: P.busy.accent, color: P.busy.bg }}>
              Certified night owl 🦉
            </Reveal>
          ) : null}
        </div>
      </SlideFrame>
    ),
  };
};

const voice: Builder = (w, year, P) => {
  const m = w.messages;
  if (!m.voiceSent && !m.reactions) return null;
  return {
    id: 'voice',
    title: 'Voice notes & reactions',
    palette: P.voice,
    render: () => (
      <SlideFrame palette={P.voice} year={year} shapes="blob">
        <Reveal>
          <Kicker color={P.voice.accent}>Beyond words</Kicker>
        </Reveal>
        <div className="mt-auto space-y-10">
          <Reveal delay={0.15}>
            <div className="text-[64px]">🎙️</div>
            <CountUp value={m.voiceSent} className="block text-[120px] font-black leading-none tracking-tighter" />
            <div className="text-[26px] font-bold">voice notes sent · {m.voiceReceived.toLocaleString()} received</div>
          </Reveal>
          <Reveal delay={0.4}>
            <div className="flex items-end gap-5">
              <CountUp value={m.reactions} className="text-[96px] font-black leading-none tracking-tighter" style={{ color: P.voice.accent }} />
              {m.topReaction ? <span className="pb-2 text-[80px] leading-none">{m.topReaction}</span> : null}
            </div>
            <div className="mt-2 text-[26px] font-bold">reactions{m.topReaction ? ` — ${m.topReaction} was the favourite` : ''}</div>
          </Reveal>
        </div>
      </SlideFrame>
    ),
  };
};

const shares: Builder = (w, year, P) => {
  const m = w.messages;
  if (m.sharesSent < 3) return null;
  return {
    id: 'shares',
    title: 'Shared in DMs',
    palette: P.shares,
    render: () => (
      <SlideFrame palette={P.shares} year={year} shapes={P.texture}>
        <Reveal>
          <Kicker color={P.shares.accent}>"You have to see this"</Kicker>
        </Reveal>
        <div className="mt-auto">
          <Reveal delay={0.15}>
            <CountUp value={m.sharesSent} className="block text-[160px] font-black leading-none tracking-tighter" style={{ color: P.shares.accent }} />
          </Reveal>
          <Reveal delay={0.3} className="mt-2 text-[30px] font-bold leading-tight">
            reels & posts you sent to friends.
          </Reveal>
          {m.topCreator ? (
            <Reveal delay={0.55} className="mt-10 rounded-3xl p-6" style={{ background: 'rgba(255,255,255,.08)' }}>
              <div className="text-[18px] font-semibold uppercase tracking-[0.14em]" style={{ color: P.shares.muted }}>
                Creator you shared most
              </div>
              <div className="mt-2 truncate text-[40px] font-black">
                <User u={m.topCreator.key} />
              </div>
              <div className="text-[20px] font-semibold" style={{ color: P.shares.muted }}>
                {m.topCreator.count} shares
              </div>
            </Reveal>
          ) : null}
        </div>
      </SlideFrame>
    ),
  };
};

const likes: Builder = (w, year, P) => {
  if (w.likes.total < 5) return null;
  return {
    id: 'likes',
    title: 'Likes',
    palette: P.likes,
    render: () => (
      <SlideFrame palette={P.likes} year={year} shapes="circles">
        <Reveal>
          <Kicker color={P.likes.accent}>Double-taps</Kicker>
        </Reveal>
        <Reveal delay={0.15} className="mt-6">
          <CountUp value={w.likes.total} className="block text-[150px] font-black leading-none tracking-tighter" />
          <div className="mt-2 text-[28px] font-bold">posts liked this year</div>
        </Reveal>
        <div className="mt-auto">
          <Reveal delay={0.35} className="mb-4 text-[19px] font-bold uppercase tracking-[0.14em]" style={{ color: P.likes.accent }}>
            Accounts you loved most
          </Reveal>
          <TopList items={w.likes.top} palette={P.likes} />
        </div>
      </SlideFrame>
    ),
  };
};

const hashtags: Builder = (w, year, P) => {
  if (w.likes.hashtags.length < 2) return null;
  return {
    id: 'hashtags',
    title: 'Hashtags',
    palette: P.tags,
    render: () => (
      <SlideFrame palette={P.tags} year={year} shapes={P.texture}>
        <Reveal>
          <Kicker color={P.tags.accent}>Your feed, in hashtags</Kicker>
        </Reveal>
        <div className="mt-auto space-y-4">
          {w.likes.hashtags.map((h, i) => (
            <Reveal key={h.key} delay={0.15 + i * 0.12}>
              <div className="truncate font-black leading-none tracking-tight" style={{ fontSize: 76 - i * 9, color: i === 0 ? P.tags.accent : P.tags.fg, opacity: 1 - i * 0.12 }}>
                {h.key}
              </div>
            </Reveal>
          ))}
          <Reveal delay={0.8} className="pt-4 text-[22px] font-semibold" style={{ color: P.tags.muted }}>
            from posts you liked in {year} <Tag kind="measured" palette={P.tags} />
          </Reveal>
        </div>
      </SlideFrame>
    ),
  };
};

const n1 = (n: number) => n.toLocaleString(undefined, { maximumFractionDigits: 1 });
const shortDay = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });

/** Instagram keeps only ~1 month of reel history, so every number says whether it was counted or extrapolated. */
function Tag({ kind, palette }: { kind: 'measured' | 'projected'; palette: Palette }) {
  return (
    <span
      className="ml-2 inline-block rounded-full px-2.5 py-0.5 align-middle text-[13px] font-bold uppercase tracking-[0.12em]"
      style={kind === 'projected' ? { background: palette.accent, color: palette.bg } : { border: `1.5px solid ${palette.muted}`, color: palette.muted }}
    >
      {kind}
    </span>
  );
}

function Stat({ value, label, kind, palette, delay }: { value: string; label: string; kind: 'measured' | 'projected'; palette: Palette; delay: number }) {
  return (
    <Reveal delay={delay} className="rounded-3xl px-5 py-4" style={{ background: `color-mix(in srgb, ${palette.fg} 9%, ${palette.bg})` }}>
      <div className="text-[44px] font-black leading-none tabular-nums">{value}</div>
      <div className="mt-1 text-[17px] font-bold opacity-80">
        {label}
        <Tag kind={kind} palette={palette} />
      </div>
    </Reveal>
  );
}

const reels: Builder = (w, year, P) => {
  const r = w.reels;
  if (!r || r.total < 10) return null;
  return {
    id: 'reels',
    title: 'Reels watched',
    palette: P.reels,
    render: () => (
      <SlideFrame palette={P.reels} year={year} shapes="circles">
        <Reveal>
          <Kicker color={P.reels.accent}>Reels</Kicker>
        </Reveal>
        <Reveal delay={0.15} className="mt-6">
          <CountUp value={r.total} className="block text-[150px] font-black leading-none tracking-tighter" />
          <div className="mt-2 text-[28px] font-bold">
            reels watched <Tag kind="measured" palette={P.reels} />
          </div>
          <div className="mt-2 text-[22px] font-semibold" style={{ color: P.reels.muted }}>
            {shortDay(r.first)} – {shortDay(r.last)} · {r.days} {r.days === 1 ? 'day' : 'days'}
          </div>
        </Reveal>
        <div className="mt-auto grid gap-3">
          <Stat value={n1(r.perDay)} label="reels a day on average" kind="measured" palette={P.reels} delay={0.4} />
          <Stat value={r.record.count.toLocaleString()} label={`record day · ${fmtDay(r.record.day)}`} kind="measured" palette={P.reels} delay={0.55} />
        </div>
      </SlideFrame>
    ),
  };
};

const reelTime: Builder = (w, year, P) => {
  const r = w.reels;
  if (!r || r.total < 10) return null;
  return {
    id: 'reel-time',
    title: 'Time on reels',
    palette: P.reelTime,
    render: () => (
      <SlideFrame palette={P.reelTime} year={year} shapes={P.texture}>
        <Reveal>
          <Kicker color={P.reelTime.accent}>Time on reels</Kicker>
        </Reveal>
        <Reveal delay={0.15} className="mt-6">
          <div className="text-[150px] font-black leading-none tracking-tighter tabular-nums">{n1(r.hours)}</div>
          <div className="mt-2 text-[28px] font-bold">
            hours of scrolling <Tag kind="measured" palette={P.reelTime} />
          </div>
          <div className="mt-2 text-[20px] font-semibold leading-snug" style={{ color: P.reelTime.muted }}>
            Gaps of 5 minutes or less between reels, added up.
          </div>
        </Reveal>
        <div className="mt-auto grid gap-3">
          <Stat value={`${n1(r.hoursPerDay)} h`} label="a day on average" kind="measured" palette={P.reelTime} delay={0.4} />
          <Stat value={`${n1(r.km)} km`} label={`thumb-scrolled in ${r.days} days`} kind="measured" palette={P.reelTime} delay={0.55} />
        </div>
      </SlideFrame>
    ),
  };
};

const reelYear: Builder = (w, year, P) => {
  const r = w.reels;
  if (!r || r.total < 10) return null;
  const y = r.perYear;
  return {
    id: 'reel-year',
    title: 'A year of reels',
    palette: P.reelYear,
    render: () => (
      <SlideFrame palette={P.reelYear} year={year} shapes="blob">
        <Reveal>
          <Kicker color={P.reelYear.accent}>At this pace, a year of reels is</Kicker>
        </Reveal>
        <Reveal delay={0.15} className="mt-6">
          <div className="text-[130px] font-black leading-none tracking-tighter tabular-nums">{Math.round(y.hours).toLocaleString()}</div>
          <div className="mt-2 text-[28px] font-bold">
            hours <Tag kind="projected" palette={P.reelYear} />
          </div>
        </Reveal>
        <div className="mt-auto grid grid-cols-2 gap-3">
          <Stat value={n1(y.days)} label="full days" kind="projected" palette={P.reelYear} delay={0.35} />
          <Stat value={n1(y.months)} label="months (30 days)" kind="projected" palette={P.reelYear} delay={0.45} />
          <Stat value={`${Math.round(y.km).toLocaleString()} km`} label="scrolled" kind="projected" palette={P.reelYear} delay={0.55} />
          <Stat value={n1(r.perDay * 365 / 1000) + 'k'} label="reels" kind="projected" palette={P.reelYear} delay={0.65} />
        </div>
        <Reveal delay={0.8} className="mt-4 text-[17px] font-semibold leading-snug" style={{ color: P.reelYear.muted }}>
          Instagram only keeps about a month of reel history, so these are your daily averages × 365.
        </Reveal>
      </SlideFrame>
    ),
  };
};

const habits: Builder = (w, year, P) => {
  const h = w.habits;
  if (h.activeDays < 5) return null;
  const tiles: [string, string][] = [
    ['posts liked', w.likes.total.toLocaleString()],
    ['story likes', w.likes.stories.toLocaleString()],
    ['of your likes were reels', `${Math.round(w.likes.reelShare * 100)}%`],
    ['days active of 365', h.activeDays.toLocaleString()],
    ['peak hour', h.peakHour == null ? '' : hourLabel(h.peakHour)],
    ['peak weekday', h.peakWeekday == null ? '' : WEEKDAYS[h.peakWeekday]],
    ['busiest month', h.peakMonth == null ? '' : MONTHS[h.peakMonth]],
  ];
  return {
    id: 'habits',
    title: 'Your habits',
    palette: P.habits,
    render: () => (
      <SlideFrame palette={P.habits} year={year} shapes={P.texture}>
        <Reveal>
          <Kicker color={P.habits.accent}>Your habits</Kicker>
        </Reveal>
        <div className="mt-auto grid grid-cols-2 gap-3">
          {tiles
            .filter(([, v]) => v)
            .map(([l, v], i) => (
              <Stat key={l} value={v} label={l} kind="measured" palette={P.habits} delay={0.15 + i * 0.08} />
            ))}
        </div>
      </SlideFrame>
    ),
  };
};

const stories: Builder = (w, year, P) => {
  const s = w.stories;
  if (!s.posted && s.watched < 10) return null;
  return {
    id: 'stories',
    title: 'Stories',
    palette: P.stories,
    render: () => (
      <SlideFrame palette={P.stories} year={year} shapes="blob">
        <Reveal>
          <Kicker color={P.stories.accent}>Stories</Kicker>
        </Reveal>
        <Reveal delay={0.15} className="mt-6">
          <CountUp value={s.posted} className="block text-[150px] font-black leading-none tracking-tighter" />
          <div className="text-[28px] font-bold">stories posted</div>
          {s.topMonth ? (
            <div className="mt-2 text-[22px] font-semibold" style={{ color: P.stories.muted }}>
              Most active in {MONTHS[s.topMonth.month]} ({s.topMonth.count})
            </div>
          ) : null}
        </Reveal>
        <div className="mt-auto">
          <Reveal delay={0.4}>
            <CountUp value={s.watched} className="block text-[90px] font-black leading-none tracking-tighter" style={{ color: P.stories.accent }} />
            <div className="text-[26px] font-bold">stories watched</div>
          </Reveal>
          {s.topWatched.length ? (
            <Reveal delay={0.6} className="mt-6 text-[22px] font-semibold" style={{ color: P.stories.muted }}>
              Most watched: <span style={{ color: P.stories.fg }}><User u={s.topWatched[0].key} /></span> ({s.topWatched[0].count})
            </Reveal>
          ) : null}
        </div>
      </SlideFrame>
    ),
  };
};

const saved: Builder = (w, year, P) => {
  const s = w.saved;
  if (s.posts + s.music < 3) return null;
  return {
    id: 'saved',
    title: 'Saved',
    palette: P.saved,
    render: () => (
      <SlideFrame palette={P.saved} year={year} shapes={P.texture}>
        <Reveal>
          <Kicker color={P.saved.accent}>For later</Kicker>
        </Reveal>
        <div className="mt-auto space-y-8">
          <Reveal delay={0.15}>
            <div className="text-[64px]">🔖</div>
            <CountUp value={s.posts} className="block text-[140px] font-black leading-none tracking-tighter" />
            <div className="text-[28px] font-bold">posts saved</div>
          </Reveal>
          {s.music ? (
            <Reveal delay={0.4}>
              <div className="text-[28px] font-bold">
                + {s.music} {s.music === 1 ? 'song' : 'songs'} saved
              </div>
              {s.topArtist ? (
                <div className="mt-2 text-[24px] font-semibold" style={{ color: P.saved.accent }}>
                  Top artist: {s.topArtist}
                </div>
              ) : null}
            </Reveal>
          ) : null}
        </div>
      </SlideFrame>
    ),
  };
};

const comments: Builder = (w, year, P) => {
  const c = w.comments;
  if (c.total < 3) return null;
  return {
    id: 'comments',
    title: 'Comments',
    palette: P.comments,
    render: () => (
      <SlideFrame palette={P.comments} year={year} shapes="circles">
        <Reveal>
          <Kicker color={P.comments.accent}>Comment section regular</Kicker>
        </Reveal>
        <div className="mt-auto">
          <Reveal delay={0.15}>
            <CountUp value={c.total} className="block text-[170px] font-black leading-none tracking-tighter" />
            <div className="text-[30px] font-bold">comments written</div>
          </Reveal>
          {c.top ? (
            <Reveal delay={0.4} className="mt-10 text-[26px] font-semibold" style={{ color: P.comments.muted }}>
              Most of them on <span className="font-black" style={{ color: P.comments.fg }}><User u={c.top.key} /></span>'s posts ({c.top.count}).
            </Reveal>
          ) : null}
        </div>
      </SlideFrame>
    ),
  };
};

const persona: Builder = (w, year, P) => ({
  id: 'personality',
  title: 'Your Instagram personality',
  palette: P.persona,
  render: () => (
    <SlideFrame palette={P.persona} year={year} shapes={P.texture}>
      <Reveal>
        <Kicker color={P.persona.accent}>Your Instagram personality</Kicker>
      </Reveal>
      <div className="my-auto">
        <Reveal delay={0.2} className="text-[150px] leading-none">
          {w.archetype.emoji}
        </Reveal>
        <Reveal delay={0.4} className="mt-6">
          <H1 size={78}>{w.archetype.title}</H1>
        </Reveal>
        <Reveal delay={0.55} className="mt-5 text-[26px] font-semibold leading-snug" style={{ color: P.persona.muted }}>
          {w.archetype.tagline}
        </Reveal>
        <Reveal delay={0.75} className="mt-8 flex flex-wrap gap-2">
          {w.archetype.triggers.map((t) => (
            <span key={t} className="rounded-full px-4 py-2 text-[18px] font-bold" style={{ background: `${P.persona.accent}26`, color: P.persona.accent }}>
              {t}
            </span>
          ))}
        </Reveal>
      </div>
    </SlideFrame>
  ),
});

const summary: Builder = (w, year, P) => {
  const tiles: [string, number | string][] = (
    [
      ['New followers', w.followers.newThisYear],
      ['Messages sent', w.messages.sent],
      ['Days chatted', w.messages.days],
      ['Posts liked', w.likes.total],
      ['Stories posted', w.stories.posted],
      ['Stories watched', w.stories.watched],
      ['Voice notes', w.messages.voiceSent],
      ['Comments', w.comments.total],
    ] as [string, number][]
  ).filter(([, v]) => v > 0);
  return {
    id: 'summary',
    title: 'Summary',
    palette: P.summary,
    render: () => (
      <SlideFrame palette={P.summary} year={year} shapes={P.texture}>
        <Reveal>
          <Kicker color={P.summary.accent}>{year} Wrapped</Kicker>
        </Reveal>
        <Reveal delay={0.1} className="mt-3">
          <H1 size={52}>{w.name.split(' ')[0]}'s year</H1>
        </Reveal>
        <div className="mt-8 grid grid-cols-2 gap-3">
          {tiles.slice(0, 8).map(([l, v], i) => (
            <Reveal key={l} delay={0.2 + i * 0.06} className="rounded-3xl px-5 py-4" style={{ background: i === 0 ? P.summary.accent : `color-mix(in srgb, ${P.summary.fg} 9%, ${P.summary.bg})`, color: i === 0 ? P.summary.bg : P.summary.fg }}>
              <div className="text-[44px] font-black leading-none tabular-nums">{typeof v === 'number' ? v.toLocaleString() : v}</div>
              <div className="mt-1 text-[16px] font-bold opacity-75">{l}</div>
            </Reveal>
          ))}
        </div>
        <Reveal delay={0.7} className="mt-auto flex items-center gap-4 rounded-3xl px-5 py-4" style={{ background: P.summary.fg, color: P.summary.bg }}>
          <span className="text-[54px] leading-none">{w.archetype.emoji}</span>
          <div>
            <div className="text-[15px] font-bold uppercase tracking-[0.14em] opacity-70">Personality</div>
            <div className="text-[30px] font-black">{w.archetype.title}</div>
          </div>
        </Reveal>
        {w.messages.topPeople[0] ? (
          <Reveal delay={0.8} className="mt-3 text-[19px] font-semibold" style={{ color: P.summary.muted }}>
            #1 DM: <Name>{w.messages.topPeople[0].key}</Name>
            {w.likes.top[0] ? (
              <>
                {' '}· Most liked: <User u={w.likes.top[0].key} />
              </>
            ) : null}
          </Reveal>
        ) : null}
      </SlideFrame>
    ),
  };
};

export const SLIDE_BUILDERS: Builder[] = [intro, followers, ratio, messages, topPerson, busiest, voice, shares, likes, hashtags, reels, reelTime, reelYear, habits, stories, saved, comments, persona, summary];

export function buildSlides(w: WrappedData, themeId: Archetype['id'] = w.archetype.id): SlideSpec[] {
  const palettes = slidePalettes(themeId);
  return SLIDE_BUILDERS.map((b) => b(w, w.year, palettes)).filter((s): s is SlideSpec => !!s);
}
