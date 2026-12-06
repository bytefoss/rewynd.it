import { describe, expect, it } from 'vitest';
import { fixMetaText, parseMetaJson } from './fixMetaText';
import { toMojibake } from '../demo/makeFixture';

describe('fixMetaText', () => {
  it('repairs Malayalam mojibake', () => {
    const original = 'മലയാളം';
    expect(toMojibake(original)).not.toBe(original);
    expect(fixMetaText(toMojibake(original))).toBe(original);
  });

  it('repairs emoji mojibake (the classic ð\\u009f\\u0098\\u0082 → 😂)', () => {
    expect(fixMetaText('ð\u009f\u0098\u0082')).toBe('😂');
    expect(fixMetaText(toMojibake('Love it ❤️🔥'))).toBe('Love it ❤️🔥');
  });

  it('leaves plain ASCII untouched', () => {
    expect(fixMetaText('hello world 123')).toBe('hello world 123');
  });

  it('leaves real Unicode untouched', () => {
    expect(fixMetaText('already fine — മലയാളം 😂')).toBe('already fine — മലയാളം 😂');
  });

  it('leaves genuine Latin-1 text that is not valid UTF-8 untouched', () => {
    expect(fixMetaText('café')).toBe('café');
  });

  it('is applied to every string when parsing JSON', () => {
    const json = JSON.stringify({ a: toMojibake('നന്ദി'), list: [toMojibake('😊'), 1, null], nested: { b: 'ok' } });
    expect(parseMetaJson(json)).toEqual({ a: 'നന്ദി', list: ['😊', 1, null], nested: { b: 'ok' } });
  });
});
