import { fmt, Language, TranslationKeys } from '../i18n/translations';
import { formatDistance } from './location';

/**
 * Text for an error from the API, in the app's language.
 *
 * The backend writes its messages in Indonesian, so they are matched by error code
 * instead. An unknown code shows the server's own message only in Indonesian mode;
 * in English mode it shows `fallback`, so no Indonesian text leaks into the English UI.
 */
export function errorText(err: any, t: TranslationKeys, lang: Language, fallback: string): string {
  const code: string | undefined = err?.code;
  const message: string = typeof err?.message === 'string' ? err.message : '';

  if (code === 'CHECKIN_OUT_OF_RANGE') {
    // "Check-in gagal: Anda berada 1141 meter dari titik pos 'Sabuga'. Radius toleransi maksimum adalah 50 meter."
    const m = message.match(/(\d+)\s*meter dari titik pos '([^']+)'.*?(\d+)\s*meter/);
    return m
      ? fmt(t.errors.CHECKIN_OUT_OF_RANGE, { d: formatDistance(Number(m[1])), stop: m[2], r: m[3] })
      : t.errors.CHECKIN_OUT_OF_RANGE_SHORT;
  }
  if (code && t.errors[code]) return t.errors[code];
  if (lang === 'id' && message) return message;
  return fallback;
}
