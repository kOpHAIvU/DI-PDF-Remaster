export function browserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

/** Every IANA time zone the browser knows, with `current` always included (older browsers: just a few). */
export function timeZoneOptions(current: string): string[] {
  const intl = Intl as typeof Intl & { supportedValuesOf?: (key: 'timeZone') => string[] };
  const zones = intl.supportedValuesOf?.('timeZone') ?? ['UTC', browserTimeZone()];
  return [...new Set([current, 'UTC', ...zones])].sort((a, b) => a.localeCompare(b));
}

export function formatHour(hour: number, language: string): string {
  try {
    return new Intl.DateTimeFormat(language, { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }).format(
      Date.UTC(2000, 0, 1, hour),
    );
  } catch {
    return `${String(hour).padStart(2, '0')}:00`;
  }
}
