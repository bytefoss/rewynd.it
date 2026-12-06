/**
 * Meta's JSON exports write UTF-8 bytes as if each byte were a Latin-1 code point
 * ("mojibake"), e.g. "ð\u009f\u0098\u0082" instead of 😂.
 * This reverses it: re-read the code points as bytes and decode as UTF-8.
 * Strings that already contain real Unicode (code points > 0xFF), or whose bytes
 * are not valid UTF-8, are returned unchanged.
 */
const decoder = new TextDecoder('utf-8', { fatal: true });
const HIGH = /[\u0080-ÿ]/;

export function fixMetaText(s: string): string {
  if (!HIGH.test(s)) return s;
  const bytes = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c > 0xff) return s; // already real unicode
    bytes[i] = c;
  }
  try {
    return decoder.decode(bytes);
  } catch {
    return s;
  }
}

/** JSON.parse reviver that repairs every string value. */
export function metaReviver(_key: string, value: unknown): unknown {
  return typeof value === 'string' ? fixMetaText(value) : value;
}

export function parseMetaJson(text: string): unknown {
  return JSON.parse(text, metaReviver);
}
