import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import {
  api,
  ApiError,
  clearAuthToken,
  getAuthToken,
  OFFICIAL_PROD_URL,
  onSessionExpired,
  REQUEST_TIMEOUT_MS,
  setActiveApiUrl,
  setAuthToken,
} from '../src/api/client';

type FetchMock = jest.Mock<Promise<any>, [string, RequestInit]>;

const jsonResponse = (status: number, body: unknown) => ({
  ok: status >= 200 && status < 300,
  status,
  statusText: '',
  json: async () => body,
});

let fetchMock: FetchMock;

beforeEach(async () => {
  await AsyncStorage.clear();
  await clearAuthToken();
  onSessionExpired(null);
  fetchMock = jest.fn();
  (globalThis as any).fetch = fetchMock;
});

afterEach(() => {
  jest.useRealTimers();
});

describe('alamat server', () => {
  it('memakai server produksi https bila belum ada pilihan', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { status: 'ok' }));
    await api.get('/health');
    expect(fetchMock.mock.calls[0][0]).toBe(`${OFFICIAL_PROD_URL}/health`);
    expect(OFFICIAL_PROD_URL.startsWith('https://')).toBe(true);
  });

  it('membuang garis miring di akhir alamat server pilihan', async () => {
    await setActiveApiUrl('http://192.168.1.5:8000/api/v1///');
    fetchMock.mockResolvedValue(jsonResponse(200, {}));
    await api.get('trails');
    expect(fetchMock.mock.calls[0][0]).toBe('http://192.168.1.5:8000/api/v1/trails');
  });
});

describe('token login', () => {
  it('disimpan di SecureStore, bukan AsyncStorage', async () => {
    await setAuthToken('jwt-abc');
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith('nusajalur_jwt_token', 'jwt-abc');
    expect(await AsyncStorage.getItem('@nusajalur_jwt_token')).toBeNull();
    expect(await getAuthToken()).toBe('jwt-abc');
  });

  it('memindahkan token lama dari AsyncStorage ke SecureStore', async () => {
    await AsyncStorage.setItem('@nusajalur_jwt_token', 'jwt-lama');
    expect(await getAuthToken()).toBe('jwt-lama');
    expect(await AsyncStorage.getItem('@nusajalur_jwt_token')).toBeNull();
    expect(await SecureStore.getItemAsync('nusajalur_jwt_token')).toBe('jwt-lama');
  });

  it('dikirim sebagai header Authorization: Bearer', async () => {
    await setAuthToken('jwt-abc');
    fetchMock.mockResolvedValue(jsonResponse(200, {}));
    await api.get('/users/me');
    const headers = fetchMock.mock.calls[0][1].headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer jwt-abc');
  });

  it('tidak mengirim Authorization setelah logout', async () => {
    await setAuthToken('jwt-abc');
    await clearAuthToken();
    fetchMock.mockResolvedValue(jsonResponse(200, {}));
    await api.get('/trails');
    const headers = fetchMock.mock.calls[0][1].headers as Record<string, string>;
    expect(headers.Authorization).toBeUndefined();
  });
});

describe('penanganan error', () => {
  it('meneruskan kode error dari format { error: { code, message } }', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(400, { error: { code: 'VISIT_DATE_IN_PAST', message: 'Tanggal lampau' } }),
    );
    await expect(api.post('/passes', {})).rejects.toMatchObject({
      name: 'ApiError',
      code: 'VISIT_DATE_IN_PAST',
      status: 400,
    });
  });

  it('memberi kode HTTP_<status> bila respons bukan JSON', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 502, statusText: 'Bad Gateway', json: async () => { throw new Error('html'); } });
    await expect(api.get('/trails')).rejects.toMatchObject({ code: 'HTTP_502', status: 502 });
  });

  it('meneruskan 429 dari rate limit gateway', async () => {
    // Same body as the 429 page in backend/docker/gateway/nginx.conf.
    fetchMock.mockResolvedValue(
      jsonResponse(429, { error: { code: 'RATE_LIMIT_EXCEEDED', message: 'Batas permintaan terlampaui' } }),
    );
    await expect(api.post('/passes', {})).rejects.toMatchObject({ code: 'RATE_LIMIT_EXCEEDED', status: 429 });
  });
});

describe('ketahanan jaringan', () => {
  it('mengulang GET sekali saat jaringan putus, lalu berhasil', async () => {
    fetchMock
      .mockRejectedValueOnce(new TypeError('Network request failed'))
      .mockResolvedValueOnce(jsonResponse(200, [{ id: 'trail-1' }]));
    await expect(api.get('/trails')).resolves.toEqual([{ id: 'trail-1' }]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('memberi NETWORK_ERROR bila percobaan ulang juga gagal', async () => {
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));
    await expect(api.get('/trails')).rejects.toMatchObject({ code: 'NETWORK_ERROR', status: 0 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('tidak mengulang POST, agar tiket tidak terbeli dua kali', async () => {
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));
    await expect(api.post('/passes', { trail_id: 'x' })).rejects.toMatchObject({ code: 'NETWORK_ERROR' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('membatalkan request yang melewati batas waktu dengan kode TIMEOUT', async () => {
    jest.useFakeTimers();
    fetchMock.mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => {
            const e = new Error('Aborted');
            e.name = 'AbortError';
            reject(e);
          });
        }),
    );
    const pending = api.get('/trails');
    const assertion = expect(pending).rejects.toMatchObject({ code: 'TIMEOUT' });
    await jest.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS + 10);
    await assertion;
  });
});

describe('sesi kedaluwarsa', () => {
  it('memanggil handler logout saat token ditolak server', async () => {
    const expired = jest.fn();
    onSessionExpired(expired);
    await setAuthToken('jwt-kedaluwarsa');
    fetchMock.mockResolvedValue(jsonResponse(401, { error: { code: 'INVALID_TOKEN', message: 'Token tidak valid' } }));
    await expect(api.get('/users/me')).rejects.toMatchObject({ code: 'SESSION_EXPIRED', status: 401 });
    expect(expired).toHaveBeenCalledTimes(1);
  });

  it('tidak logout saat login gagal karena password salah', async () => {
    const expired = jest.fn();
    onSessionExpired(expired);
    fetchMock.mockResolvedValue(
      jsonResponse(401, { error: { code: 'INVALID_CREDENTIALS', message: 'Email atau password salah' } }),
    );
    await expect(api.post('/auth/login', { email: 'a@b.c', password: 'x' })).rejects.toBeInstanceOf(ApiError);
    expect(expired).not.toHaveBeenCalled();
  });
});
