import { describe, expect, it } from 'vitest';
import { detectMe, mergeThreads } from './parsers';
import type { Thread } from '../model';

const msg = (sender: string, ts: number, content?: string) => ({ sender_name: sender, timestamp_ms: ts, ...(content ? { content } : {}) });

describe('mergeThreads', () => {
  it('merges message_N parts, sorts oldest → newest and de-duplicates', () => {
    const base = { participants: [{ name: 'Me' }, { name: 'Pat' }], title: 'Pat' };
    const threads = mergeThreads([
      { folder: 'inbox/pat_1', isRequest: false, json: { ...base, messages: [msg('Pat', 5000, 'e'), msg('Me', 4000, 'd'), msg('Pat', 3000, 'c')] } },
      { folder: 'inbox/pat_1', isRequest: false, json: { ...base, messages: [msg('Me', 2000, 'b'), msg('Pat', 1000, 'a'), msg('Pat', 3000, 'c')] } },
    ]);
    expect(threads).toHaveLength(1);
    expect(threads[0].messages.map((m) => m.text)).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(threads[0].isGroup).toBe(false);
    expect(threads[0].id).toBe('pat_1');
  });

  it('flags group chats (> 2 participants) and requests', () => {
    const [t] = mergeThreads([
      { folder: 'message_requests/g_1', isRequest: true, json: { participants: [{ name: 'A' }, { name: 'B' }, { name: 'Me' }], messages: [msg('A', 1, 'hi')] } },
    ]);
    expect(t.isGroup).toBe(true);
    expect(t.isRequest).toBe(true);
  });

  it('keeps shares, reactions, photos and audio', () => {
    const [t] = mergeThreads([
      {
        folder: 'inbox/x_1',
        isRequest: false,
        json: {
          participants: [{ name: 'Me' }, { name: 'X' }],
          messages: [
            {
              sender_name: 'Me',
              timestamp_ms: 10,
              share: { link: 'https://www.instagram.com/reel/1/', share_text: 't', original_content_owner: 'Creator' },
              reactions: [{ reaction: '❤', actor: 'X' }],
              photos: [{ uri: 'a.jpg' }],
              audio_files: [{ uri: 'b.mp4' }],
            },
          ],
        },
      },
    ]);
    expect(t.messages[0]).toMatchObject({ share: { owner: 'creator' }, reactions: [{ reaction: '❤', actor: 'X' }], photos: ['a.jpg'], audio: ['b.mp4'] });
  });
});

describe('detectMe', () => {
  const th = (participants: string[]): Thread => ({ id: participants.join(), title: '', participants, isGroup: participants.length > 2, isRequest: false, stillParticipant: true, messages: [] });

  it('picks the participant present in every thread', () => {
    expect(detectMe([th(['Me', 'A']), th(['B', 'Me']), th(['Me', 'C', 'D'])])).toBe('Me');
  });

  it('prefers the profile name when it is in most threads', () => {
    expect(detectMe([th(['Me', 'A']), th(['A', 'Me'])], 'Me')).toBe('Me');
  });

  it('falls back to the most frequent sender on ties', () => {
    const t = th(['Me', 'A']);
    t.messages = [
      { ts: 1, sender: 'Me' },
      { ts: 2, sender: 'Me' },
      { ts: 3, sender: 'A' },
    ];
    expect(detectMe([t])).toBe('Me');
  });
});
