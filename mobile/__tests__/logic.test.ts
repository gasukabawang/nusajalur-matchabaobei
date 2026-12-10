import { distanceMeters, formatDistance } from '../src/utils/location';
import { splitLegs } from '../src/utils/legs';
import { passDay, passState } from '../src/utils/pass';
import { formatIDR, timeAgo, toISODate } from '../src/utils/format';
import { PassDetail } from '../src/types';

// Gedung Merdeka and Titik Nol KM Bandung, about 160 m apart.
const MERDEKA = { lat: -6.921132, lon: 107.609653 };
const TITIK_NOL = { lat: -6.921536, lon: 107.608237 };

describe('jarak Haversine (dipakai untuk check-in GPS)', () => {
  it('jarak titik ke dirinya sendiri adalah nol', () => {
    expect(distanceMeters(MERDEKA, MERDEKA)).toBe(0);
  });

  it('menghitung jarak dua pos Braga dengan benar', () => {
    const d = distanceMeters(MERDEKA, TITIK_NOL);
    expect(d).toBeGreaterThan(150);
    expect(d).toBeLessThan(175);
  });

  it('simetris: A ke B sama dengan B ke A', () => {
    expect(distanceMeters(MERDEKA, TITIK_NOL)).toBeCloseTo(distanceMeters(TITIK_NOL, MERDEKA), 6);
  });

  it('format meter di bawah 1 km dan kilometer di atasnya', () => {
    expect(formatDistance(87.4)).toBe('87 m');
    expect(formatDistance(1530)).toBe('1.5 km');
  });
});

describe('pembagian jarak, langkah, dan kalori per pos', () => {
  const stops = [
    { id: 'c', sequence: 3, lat: -6.9175, lon: 107.6091 },
    { id: 'a', sequence: 1, ...MERDEKA },
    { id: 'b', sequence: 2, ...TITIK_NOL },
  ];
  const totals = { distance_km: 2.4, est_steps: 3200, est_kcal: 160 };

  it('pos pertama adalah titik mulai (nol)', () => {
    expect(splitLegs(stops, totals).a).toEqual({ distanceM: 0, steps: 0, kcal: 0 });
  });

  it('jumlah semua potongan sama dengan total rute', () => {
    const legs = Object.values(splitLegs(stops, totals));
    const sum = (k: 'distanceM' | 'steps' | 'kcal') => legs.reduce((n, l) => n + l[k], 0);
    expect(Math.abs(sum('distanceM') - 2400)).toBeLessThanOrEqual(1);
    expect(Math.abs(sum('steps') - 3200)).toBeLessThanOrEqual(1);
    expect(Math.abs(sum('kcal') - 160)).toBeLessThanOrEqual(1);
  });
});

describe('status tiket (mengikuti aturan backend)', () => {
  const today = toISODate(new Date());
  const shift = (days: number) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return `${toISODate(d)}T00:00:00`;
  };
  const pass = (over: Partial<PassDetail>): PassDetail =>
    ({
      id: 'p1',
      trail_id: 't1',
      status: 'ACTIVE',
      purchase_date: `${today}T08:00:00`,
      visit_date: `${today}T00:00:00`,
      total_waypoints: 4,
      checked_in_count: 0,
      ...over,
    }) as PassDetail;

  it('tanggal kunjungan diambil dari visit_date', () => {
    expect(passDay(pass({ visit_date: '2026-12-20T00:00:00' }))).toBe('2026-12-20');
  });

  it('hari ini: bisa check-in', () => {
    expect(passState(pass({}))).toBe('today');
  });

  it('besok: belum berlaku', () => {
    expect(passState(pass({ visit_date: shift(1) }))).toBe('upcoming');
  });

  it('kemarin: kedaluwarsa', () => {
    expect(passState(pass({ visit_date: shift(-1) }))).toBe('expired');
  });

  it('semua pos sudah dikunjungi: selesai', () => {
    expect(passState(pass({ checked_in_count: 4 }))).toBe('done');
    expect(passState(pass({ status: 'COMPLETED' }))).toBe('done');
  });
});

describe('format tampilan', () => {
  it('rupiah memakai titik ribuan', () => {
    expect(formatIDR(36000)).toBe('Rp 36.000');
  });

  it('waktu relatif dalam dua bahasa', () => {
    const fiveMinAgo = new Date(Date.now() - 5 * 60000).toISOString();
    expect(timeAgo(fiveMinAgo, 'id')).toBe('5 mnt lalu');
    expect(timeAgo(fiveMinAgo, 'en')).toBe('5m ago');
    expect(timeAgo(new Date().toISOString(), 'id')).toBe('baru saja');
  });

  it('toISODate memakai tanggal lokal, bukan UTC', () => {
    expect(toISODate(new Date(2026, 11, 13, 23, 30))).toBe('2026-12-13');
  });
});
