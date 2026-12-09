import { Language } from '../i18n/translations';
import { TRAIL_IMAGES, TRAIL_TRANSLATIONS_EN } from '../theme/trailAssets';
import { CURATORS_EN, WAYPOINTS_EN } from '../i18n/contentEn';

const FALLBACK_IMAGE = TRAIL_IMAGES['trail-braga-heritage'];

export const formatIDR = (n: number) => `Rp ${n.toLocaleString('id-ID')}`;

/** `hero` asks for a 1920px version, for full-width headers that would look soft at 960px. */
export const trailImage = (trailId: string, size: 'card' | 'hero' = 'card') => {
  const url = TRAIL_IMAGES[trailId] || FALLBACK_IMAGE;
  return size === 'hero' ? url.replace('/960px-', '/1920px-') : url;
};

export function trailText(
  trail: { id: string; title: string; description?: string },
  lang: Language,
): { title: string; description: string } {
  const en = lang === 'en' ? TRAIL_TRANSLATIONS_EN[trail.id] : undefined;
  return {
    title: en?.title ?? trail.title,
    description: en?.description ?? trail.description ?? '',
  };
}

const locale = (lang: Language) => (lang === 'en' ? 'en-GB' : 'id-ID');

/** "5 mnt lalu" / "5m ago" style, falling back to a date after a week. */
export const timeAgo = (iso: string, lang: Language) => {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  const id = lang === 'id';
  if (mins < 1) return id ? 'baru saja' : 'just now';
  if (mins < 60) return id ? `${mins} mnt lalu` : `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return id ? `${hrs} jam lalu` : `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  if (days < 7) return id ? `${days} hari lalu` : `${days}d ago`;
  return formatDate(iso, lang);
};

export const formatDate = (iso: string, lang: Language) =>
  new Date(iso).toLocaleDateString(locale(lang), { day: 'numeric', month: 'short', year: 'numeric' });

/** Local YYYY-MM-DD (toISOString would shift to UTC and can roll the day back). */
export function toISODate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function nextDays(count: number, lang: Language) {
  const out: { iso: string; weekday: string; day: string }[] = [];
  for (let i = 0; i < count; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    out.push({
      iso: toISODate(d),
      weekday: d.toLocaleDateString(locale(lang), { weekday: 'short' }),
      day: d.toLocaleDateString(locale(lang), { day: 'numeric', month: 'short' }),
    });
  }
  return out;
}

/** Stop content in the active language; Indonesian comes straight from the backend. */
export function stopText(
  waypointId: string,
  lang: Language,
  id: { description?: string | null; promo?: string | null; story?: string | null; voucher?: string | null },
) {
  const en = lang === 'en' ? WAYPOINTS_EN[waypointId] : undefined;
  return {
    description: en?.description ?? id.description ?? '',
    promo: en?.promo ?? id.promo ?? '',
    story: en?.story ?? id.story ?? '',
    voucher: en?.voucher ?? id.voucher ?? '',
  };
}

export const curatorBio = (curator: { id: string; bio: string }, lang: Language) =>
  (lang === 'en' ? CURATORS_EN[curator.id]?.bio : undefined) ?? curator.bio;
