import { PassDetail } from '../types';
import { toISODate } from './format';

/** The day a pass is valid on (YYYY-MM-DD). Chosen dates come back as midnight of that day. */
export function passDay(p: PassDetail): string {
  const v = p.visit_date || p.purchase_date;
  return /T00:00:00/.test(v) ? v.slice(0, 10) : toISODate(new Date(v));
}

export type PassState = 'done' | 'expired' | 'today' | 'upcoming';

/** Mirrors the backend: a pass can be used for check-in on its visit date only. */
export function passState(p: PassDetail): PassState {
  if (p.status === 'COMPLETED' || p.checked_in_count >= p.total_waypoints) return 'done';
  const day = passDay(p);
  const today = toISODate(new Date());
  if (p.status === 'EXPIRED' || day < today) return 'expired';
  return day === today ? 'today' : 'upcoming';
}
