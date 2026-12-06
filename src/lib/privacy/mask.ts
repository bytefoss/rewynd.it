import type { KVRow } from '../model';

export function maskIp(ip: string): string {
  if (ip.includes(':')) {
    const parts = ip.split(':');
    return `${parts.slice(0, 2).join(':')}:••••:••••`;
  }
  const p = ip.split('.');
  return p.length === 4 ? `${p[0]}.${p[1]}.•••.•••` : '•••';
}

export function maskPhone(s: string): string {
  const digits = s.replace(/\D/g, '');
  if (digits.length < 4) return '•••';
  return `${s.trim().startsWith('+') ? '+' : ''}${'•'.repeat(Math.max(3, digits.length - 2))}${digits.slice(-2)}`;
}

export function maskEmail(s: string): string {
  const m = /^([^@\s]+)@([^@\s]+)$/.exec(s.trim());
  if (!m) return '••••@••••';
  return `${m[1][0]}•••@${m[2].replace(/^[^.]+/, (x) => x[0] + '•••')}`;
}

export function maskCoords(s: string): string {
  const n = Number.parseFloat(s);
  return Number.isFinite(n) ? `${n.toFixed(0)}.••••` : '••.••••';
}

export function maskGeneric(s: string): string {
  if (!s) return s;
  return s.length <= 2 ? '••' : `${s[0]}${'•'.repeat(Math.min(10, s.length - 1))}`;
}

export function maskValue(value: string, kind: KVRow['sensitive']): string {
  switch (kind) {
    case 'ip':
      return value.replace(/\b\d{1,3}(?:\.\d{1,3}){3}\b|\b(?:[a-f0-9]{1,4}:){3,7}[a-f0-9]{1,4}\b/gi, (m) => maskIp(m));
    case 'phone':
      return value
        .split(/,\s*/)
        .map((v) => (/@/.test(v) ? maskEmail(v) : maskPhone(v)))
        .join(', ');
    case 'email':
      return value
        .split(/,\s*/)
        .map((v) => maskEmail(v))
        .join(', ');
    case 'coords':
      return maskCoords(value);
    case 'generic':
      return maskGeneric(value);
    default:
      return value;
  }
}

/** Country calling code of a phone number (best-effort, for grouping contacts). */
export function countryCode(info: string): string {
  const s = info.replace(/[\s()-]/g, '');
  if (!/^\+?\d{6,}$/.test(s)) return /@/.test(info) ? 'Email' : 'Other';
  if (!s.startsWith('+')) return s.startsWith('00') ? `+${callingPrefix(s.slice(2))}` : 'Local (no code)';
  return `+${callingPrefix(s.slice(1))}`;
}

const ONE_DIGIT = new Set(['1', '7']);
const TWO_DIGIT = new Set([
  '20', '27', '30', '31', '32', '33', '34', '36', '39', '40', '41', '43', '44', '45', '46', '47', '48', '49', '51', '52', '53', '54', '55', '56', '57', '58', '60', '61', '62', '63', '64', '65', '66', '81', '82', '84', '86', '90', '91', '92', '93', '94', '95', '98',
]);
function callingPrefix(d: string): string {
  if (ONE_DIGIT.has(d[0])) return d[0];
  if (TWO_DIGIT.has(d.slice(0, 2))) return d.slice(0, 2);
  return d.slice(0, 3);
}

/** Initials for anonymized names. */
export function initials(name: string): string {
  const parts = name
    .replace(/[@._]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return '?';
  const first = [...parts[0]][0] ?? '';
  const second = parts.length > 1 ? ([...parts[parts.length - 1]][0] ?? '') : '';
  return (first + second).toUpperCase();
}

const ANIMALS = ['🦊', '🐼', '🦉', '🐙', '🦄', '🐢', '🐝', '🦋', '🐬', '🦁', '🐧', '🦜', '🐨', '🐯', '🦒', '🐳'];
/** Deterministic emoji alias for a name (used by Wrapped "anonymize"). */
export function emojiAlias(name: string): string {
  let h = 0;
  for (const c of name) h = (h * 31 + c.codePointAt(0)!) >>> 0;
  return ANIMALS[h % ANIMALS.length];
}

export function anonymizeName(name: string, on: boolean): string {
  if (!on || !name) return name;
  return `${emojiAlias(name)} ${initials(name)}`;
}
