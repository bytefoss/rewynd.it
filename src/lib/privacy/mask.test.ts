import { describe, expect, it } from 'vitest';
import { anonymizeName, countryCode, maskEmail, maskIp, maskPhone, maskValue } from './mask';
import { toCsv } from '../csv';

describe('masking', () => {
  it('masks IPv4/IPv6, phones and emails', () => {
    expect(maskIp('203.0.113.42')).toBe('203.0.•••.•••');
    expect(maskIp('2001:db8:85a3::8a2e:370:7334')).toBe('2001:db8:••••:••••');
    expect(maskPhone('+15555550100')).toMatch(/^\+•+00$/);
    expect(maskEmail('someone@example.com')).toBe('s•••@e•••.com');
    expect(maskValue('Logged in from 198.51.100.7', 'ip')).toBe('Logged in from 198.51.•••.•••');
  });
  it('groups phone numbers by country calling code', () => {
    expect(countryCode('+91 98765 43210')).toBe('+91');
    expect(countryCode('+1 555 555 0100')).toBe('+1');
    expect(countryCode('+44 7700 900123')).toBe('+44');
    expect(countryCode('someone@example.com')).toBe('Email');
  });
  it('anonymizes names deterministically', () => {
    expect(anonymizeName('Avery Stone', true)).toBe(anonymizeName('Avery Stone', true));
    expect(anonymizeName('Avery Stone', true)).toMatch(/AS$/);
    expect(anonymizeName('Avery Stone', false)).toBe('Avery Stone');
  });
});

describe('csv', () => {
  it('escapes quotes, commas and formula injection', () => {
    expect(toCsv([{ a: 'x,y', b: 'say "hi"', c: '=cmd()' }])).toBe('a,b,c\r\n"x,y","say ""hi""",\'=cmd()');
  });
});
