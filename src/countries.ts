const names = new Intl.DisplayNames(['en'], { type: 'region' });

export function flag(code: string) {
  if (!/^[A-Z]{2}$/.test(code) || code === 'XX' || code === 'T1') return '🏳️';
  return String.fromCodePoint(...[...code].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

export function countryName(code: string) {
  if (!code || code === 'XX' || code === 'T1') return 'Unknown';
  try {
    return names.of(code) || code;
  } catch {
    return code;
  }
}
