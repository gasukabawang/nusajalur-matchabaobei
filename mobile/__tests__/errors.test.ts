import { errorText } from '../src/utils/errors';
import { translations } from '../src/i18n/translations';

const id = translations.id;
const en = translations.en;

describe('errorText', () => {
  it('menerjemahkan kode error backend sesuai bahasa aplikasi', () => {
    const err = { code: 'CURATOR_CANNOT_BUY', message: 'Akun kurator tidak bisa membeli tiket' };
    expect(errorText(err, id, 'id', 'x')).toBe(id.errors.CURATOR_CANNOT_BUY);
    expect(errorText(err, en, 'en', 'x')).toBe(en.errors.CURATOR_CANNOT_BUY);
  });

  it('punya teks untuk timeout, jaringan putus, dan sesi kedaluwarsa di kedua bahasa', () => {
    for (const code of ['TIMEOUT', 'NETWORK_ERROR', 'SESSION_EXPIRED']) {
      expect(id.errors[code]).toBeTruthy();
      expect(en.errors[code]).toBeTruthy();
    }
  });

  it('menyusun pesan jarak check-in dari pesan server', () => {
    const err = {
      code: 'CHECKIN_OUT_OF_RANGE',
      message: "Check-in gagal: Anda berada 1141 meter dari titik pos 'Sabuga'. Radius toleransi maksimum adalah 50 meter.",
    };
    const text = errorText(err, id, 'id', 'x');
    expect(text).toContain('1.1 km');
    expect(text).toContain('Sabuga');
    expect(text).toContain('50');
  });

  it('kode tak dikenal: pesan server di mode Indonesia, fallback di mode Inggris', () => {
    const err = { code: 'SOMETHING_NEW', message: 'Pesan dari server' };
    expect(errorText(err, id, 'id', 'fallback')).toBe('Pesan dari server');
    expect(errorText(err, en, 'en', 'fallback')).toBe('fallback');
  });
});

it('menampilkan pesan ramah untuk 429 rate limit', () => {
  const err = { code: 'RATE_LIMIT_EXCEEDED', message: 'Batas permintaan terlampaui' };
  expect(errorText(err, id, 'id', 'x')).toBe(id.errors.RATE_LIMIT_EXCEEDED);
});
