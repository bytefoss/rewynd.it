/**
 * Dynamic slide list. Each builder is `(data, year) => SlideSpec | null`; null skips the slide
 * when the export doesn't have enough data for that year.
 */
import * as React from 'react';
import type { WrappedData } from '../../../lib/insights/wrapped';
import { MONTHS, hourLabel } from '../../../lib/insights/time';
import { anonymizeName } from '../../../lib/privacy/mask';
import { CountUp, Kicker, type Palette, Reveal, SlideFrame, useSlide } from './Slide';

export interface SlideSpec {
  id: string;
  title: string;
  palette: Palette;
  render: () => React.ReactElement;
}

type Builder = (w: WrappedData, year: number) => SlideSpec | null;

const P = {
  intro: { bg: '#0b3b3a', fg: '#f0fdf4', accent: '#d9f99d', muted: 'rgba(240,253,244,.6)' },
  followers: { bg: '#fde047', fg: '#1c1917', accent: '#0f766e', muted: 'rgba(28,25,23,.55)' },
  ratio: { bg: '#1e3a8a', fg: '#eff6ff', accent: '#fcd34d', muted: 'rgba(239,246,255,.6)' },
  messages: { bg: '#f5f5f4', fg: '#0f172a', accent: '#2563eb', muted: 'rgba(15,23,42,.5)' },
  top: { bg: '#064e3b', fg: '#ecfdf5', accent: '#6ee7b7', muted: 'rgba(236,253,245,.6)' },
  busy: { bg: '#111827', fg: '#f9fafb', accent: '#fbbf24', muted: 'rgba(249,250,251,.55)' },
  voice: { bg: '#ccfbf1', fg: '#134e4a', accent: '#0d9488', muted: 'rgba(19,78,74,.55)' },
  shares: { bg: '#1f2937', fg: '#f8fafc', accent: '#67e8f9', muted: 'rgba(248,250,252,.55)' },
  likes: { bg: '#ffedd5', fg: '#431407', accent: '#ea580c', muted: 'rgba(67,20,7,.55)' },
  tags: { bg: '#0c4a6e', fg: '#f0f9ff', accent: '#7dd3fc', muted: 'rgba(240,249,255,.6)' },
  stories: { bg: '#fef3c7', fg: '#451a03', accent: '#d97706', muted: 'rgba(69,26,3,.55)' },
  saved: { bg: '#312e81', fg: '#eef2ff', accent: '#a5b4fc', muted: 'rgba(238,242,255,.6)' },
  comments: { bg: '#ecfccb', fg: '#1a2e05', accent: '#4d7c0f', muted: 'rgba(26,46,5,.55)' },
  persona: { bg: '#0f172a', fg: '#f8fafc', accent: '#a3e635', muted: 'rgba(248,250,252,.55)' },
  summary: { bg: '#f8fafc', fg: '#0f172a', accent: '#0f766e', muted: 'rgba(15,23,42,.5)' },
} satisfies Record<string, Palette>;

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

const intro: Builder = (w, year) => ({
  id: 'intro',
  title: 'Intro',
  palette: P.intro,
  render: () => (
    <SlideFrame palette={P.intro} year={year} shapes="rays">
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

const followers: Builder = (w, year) => {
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

const ratio: Builder = (w, year) => {
  const r = w.ratio;
  if (!r.following) return null;
  const pct = Math.round((r.mutuals / r.following) * 100);
  const verdict = pct >= 90 ? 'Basically everyone follows you back. Iconic.' : pct >= 70 ? 'Most of your follows are mutual. Healthy!' : 'You follow a lot of people who keep it one-way.';
  return {
    id: 'ratio',
    title: 'Mutuals',
    palette: P.ratio,
    render: () => (
      <SlideFrame palette={P.ratio} year={year} shapes="grid">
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

const messages: Builder = (w, year) => {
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

const topPerson: Builder = (w, year) => {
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

const busiest: Builder = (w, year) => {
  const m = w.messages;
  if (!m.busiestDay || m.peakHour == null) return null;
  const owl = m.peakHour < 5;
  return {
    id: 'busiest',
    title: 'Busiest day',
    palette: P.busy,
    render: () => (
      <SlideFrame palette={P.busy} year={year} shapes="rays">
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

const voice: Builder = (w, year) => {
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

const shares: Builder = (w, year) => {
  const m = w.messages;
  if (m.sharesSent < 3) return null;
  return {
    id: 'shares',
    title: 'Shared in DMs',
    palette: P.shares,
    render: () => (
      <SlideFrame palette={P.shares} year={year} shapes="grid">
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

const likes: Builder = (w, year) => {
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

const hashtags: Builder = (w, year) => {
  if (w.likes.hashtags.length < 2) return null;
  return {
    id: 'hashtags',
    title: 'Hashtags',
    palette: P.tags,
    render: () => (
      <SlideFrame palette={P.tags} year={year} shapes="rays">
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
            from posts you liked in {year}
          </Reveal>
        </div>
      </SlideFrame>
    ),
  };
};

const stories: Builder = (w, year) => {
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

const saved: Builder = (w, year) => {
  const s = w.saved;
  if (s.posts + s.music < 3) return null;
  return {
    id: 'saved',
    title: 'Saved',
    palette: P.saved,
    render: () => (
      <SlideFrame palette={P.saved} year={year} shapes="grid">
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

const comments: Builder = (w, year) => {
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

const persona: Builder = (w, year) => ({
  id: 'personality',
  title: 'Your Instagram personality',
  palette: P.persona,
  render: () => (
    <SlideFrame palette={P.persona} year={year} shapes="rays">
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
            <span key={t} className="rounded-full px-4 py-2 text-[18px] font-bold" style={{ background: 'rgba(163,230,53,.15)', color: P.persona.accent }}>
              {t}
            </span>
          ))}
        </Reveal>
      </div>
    </SlideFrame>
  ),
});

const summary: Builder = (w, year) => {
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
      <SlideFrame palette={P.summary} year={year} shapes="none">
        <Reveal>
          <Kicker color={P.summary.accent}>{year} Wrapped</Kicker>
        </Reveal>
        <Reveal delay={0.1} className="mt-3">
          <H1 size={52}>{w.name.split(' ')[0]}'s year</H1>
        </Reveal>
        <div className="mt-8 grid grid-cols-2 gap-3">
          {tiles.slice(0, 8).map(([l, v], i) => (
            <Reveal key={l} delay={0.2 + i * 0.06} className="rounded-3xl px-5 py-4" style={{ background: i === 0 ? P.summary.accent : '#e2e8f0', color: i === 0 ? '#f8fafc' : P.summary.fg }}>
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

export const SLIDE_BUILDERS: Builder[] = [intro, followers, ratio, messages, topPerson, busiest, voice, shares, likes, hashtags, stories, saved, comments, persona, summary];

export function buildSlides(w: WrappedData): SlideSpec[] {
  return SLIDE_BUILDERS.map((b) => b(w, w.year)).filter((s): s is SlideSpec => !!s);
}
