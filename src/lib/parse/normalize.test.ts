import { describe, expect, it } from 'vitest';
import {
  findOwner,
  flattenLabelValues,
  hashtagsFrom,
  labelValuesToRows,
  normalizeRecord,
  normalizeStringList,
  normalizeStringMap,
  normalizeUsername,
  personFromRecord,
  toMs,
  unwrapList,
} from './normalize';

const shapeB = {
  timestamp: 1700000000,
  media: [],
  label_values: [
    { label: 'URL', value: 'https://www.instagram.com/p/ABC/', href: 'https://www.instagram.com/p/ABC/' },
    { label: 'Caption', value: 'Hello' },
    { title: 'Hashtags', dict: [{ dict: [{ label: 'Name', value: '#Sun' }], title: '' }, { dict: [{ label: 'Name', value: '#sea' }], title: '' }] },
    {
      title: 'Owner',
      dict: [{ dict: [{ label: 'URL', value: '' }, { label: 'Name', value: 'Test Person' }, { label: 'Username', value: 'test.person' }], title: '' }],
    },
    { label: 'Start time', timestamp_value: 1700000100 },
    { label: 'Categories', vec: [{ value: 'A' }, { value: 'B' }] },
    { label: 'Place', dict: [{ label: 'City', value: 'Sample City' }, { label: 'Country', value: 'Nowhere' }] },
  ],
};

describe('flattenLabelValues (shape B)', () => {
  const flat = flattenLabelValues(shapeB.label_values);
  it('flattens simple labels, timestamps and vec lists', () => {
    expect(flat.URL).toBe('https://www.instagram.com/p/ABC/');
    expect(flat.Caption).toBe('Hello');
    expect(flat['Start time']).toBe(1700000100);
    expect(flat.Categories).toEqual(['A', 'B']);
  });
  it('flattens nested Owner dicts and Hashtags', () => {
    expect(flat.Owner).toEqual({ URL: '', Name: 'Test Person', Username: 'test.person' });
    expect(flat.Hashtags).toEqual(['#Sun', '#sea']);
    expect(hashtagsFrom(flat)).toEqual(['#sun', '#sea']);
    expect(findOwner(flat)).toEqual({ username: 'test.person', name: 'Test Person' });
  });
  it('flattens a single-level dict', () => {
    expect(flat.Place).toEqual({ City: 'Sample City', Country: 'Nowhere' });
  });
  it('finds an owner in a localized export via structural heuristics', () => {
    const localized = flattenLabelValues([
      { title: 'Propietario', dict: [{ dict: [{ label: 'Enlace', value: 'https://www.instagram.com/someone_else' }, { label: 'Nombre', value: 'Someone Else' }], title: '' }] },
    ]);
    expect(findOwner(localized)?.username).toBe('someone_else');
  });
  it('produces display rows with sensitivity flags', () => {
    const rows = labelValuesToRows([
      { label: 'IP address', value: '203.0.113.7' },
      { label: 'Email', value: 'x@example.com' },
      { label: 'Last login', timestamp_value: 1700000000 },
    ]);
    expect(rows[0].sensitive).toBe('ip');
    expect(rows[1].sensitive).toBe('email');
    expect(rows[2].ts).toBe(1700000000000);
  });
});

describe('shape A normalizers', () => {
  it('normalizes string_list_data', () => {
    expect(normalizeStringList({ string_list_data: [{ href: 'https://www.instagram.com/u1', value: 'u1', timestamp: 1700000000 }] })).toEqual([
      { value: 'u1', href: 'https://www.instagram.com/u1', ts: 1700000000000 },
    ]);
  });
  it('normalizes string_map_data and treats timestamp 0 as unknown', () => {
    const m = normalizeStringMap({ Username: { href: '', value: 'me', timestamp: 0 }, Time: { timestamp: 1700000000 } });
    expect(m.Username).toEqual({ value: 'me', href: '', ts: null });
    expect(m.Time.ts).toBe(1700000000000);
  });
});

describe('usernames', () => {
  it('normalizes case, @ and URLs (incl. /_u/)', () => {
    expect(normalizeUsername('  @Some.User ')).toBe('some.user');
    expect(normalizeUsername('https://www.instagram.com/_u/Some.User')).toBe('some.user');
    expect(normalizeUsername('https://www.instagram.com/some.user/')).toBe('some.user');
  });
  it('extracts people from both record shapes', () => {
    expect(personFromRecord({ title: '', string_list_data: [{ href: 'https://www.instagram.com/A_b', value: 'A_b', timestamp: 1700000000 }] })).toMatchObject({ username: 'a_b' });
    expect(personFromRecord({ title: 'Following.One', string_list_data: [{ href: 'https://www.instagram.com/_u/following.one', timestamp: 1 }] })).toMatchObject({ username: 'following.one' });
    expect(personFromRecord({ string_list_data: [{ href: 'https://www.instagram.com/_u/href.only', timestamp: 1700000000 }] })).toMatchObject({ username: 'href.only' });
    expect(
      personFromRecord({ timestamp: 1700000000, label_values: [{ label: 'URL', value: 'https://www.instagram.com/bee' }, { label: 'Name', value: 'Bee' }, { label: 'Username', value: 'bee' }] }),
    ).toEqual({ username: 'bee', name: 'Bee', ts: 1700000000000, href: 'https://www.instagram.com/bee' });
  });
});

describe('records and containers', () => {
  it('unwraps top-level containers', () => {
    expect(unwrapList([1, 2])).toEqual([1, 2]);
    expect(unwrapList({ relationships_following: [{ a: 1 }] })).toEqual([{ a: 1 }]);
    expect(unwrapList({ label_values: [] })).toEqual([{ label_values: [] }]);
  });
  it('unifies shape A and B timestamps', () => {
    expect(normalizeRecord(shapeB)?.ts).toBe(1700000000000);
    expect(normalizeRecord({ string_map_data: { Time: { timestamp: 1600000000 } } })?.ts).toBe(1600000000000);
  });
  it('converts seconds, milliseconds and ISO strings', () => {
    expect(toMs(1700000000)).toBe(1700000000000);
    expect(toMs(1700000000123)).toBe(1700000000123);
    expect(toMs('2024-01-02T03:04:05+00:00')).toBe(Date.parse('2024-01-02T03:04:05Z'));
    expect(toMs(0)).toBeNull();
  });
});
