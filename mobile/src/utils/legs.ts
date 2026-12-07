import { distanceMeters } from './location';

export type Leg = { distanceM: number; steps: number; kcal: number };

/**
 * Splits a trail's totals across its stops. Each stop gets the walk from the
 * previous stop (the first stop is the starting point, so it gets zero).
 * Straight-line gaps are scaled so they add up to the trail's walking distance,
 * and steps/kcal follow the same share of the distance.
 */
export function splitLegs(
  waypoints: { id: string; sequence: number; lat: number; lon: number }[],
  totals: { distance_km: number; est_steps: number; est_kcal: number },
): Record<string, Leg> {
  const ordered = [...waypoints].sort((a, b) => a.sequence - b.sequence);
  const raw = ordered.map((wp, i) => (i === 0 ? 0 : distanceMeters(ordered[i - 1], wp)));
  const rawSum = raw.reduce((a, b) => a + b, 0);
  const totalM = totals.distance_km * 1000;

  const out: Record<string, Leg> = {};
  ordered.forEach((wp, i) => {
    const share = rawSum > 0 ? raw[i] / rawSum : i === 0 ? 0 : 1 / Math.max(1, ordered.length - 1);
    out[wp.id] = {
      distanceM: Math.round(totalM * share),
      steps: Math.round(totals.est_steps * share),
      kcal: Math.round(totals.est_kcal * share),
    };
  });
  return out;
}
