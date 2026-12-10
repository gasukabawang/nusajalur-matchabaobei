import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

export const DEFAULT_API_URL = 'http://localhost:8000/api/v1';
export const LOCAL_API_URL = 'http://172.22.33.148:8000/api/v1';
export const OFFICIAL_PROD_URL = 'https://matchabaobei.stei.fun/api/v1';

/** A request that has not answered after this long is aborted with code TIMEOUT. */
export const REQUEST_TIMEOUT_MS = 15000;
/** GET requests that fail on the network are tried once more after this pause. */
export const RETRY_DELAY_MS = 800;

// SecureStore keys may only hold letters, digits, ".", "-" and "_".
const TOKEN_KEY = 'nusajalur_jwt_token';
const LEGACY_TOKEN_KEY = '@nusajalur_jwt_token';
const API_URL_KEY = '@nusajalur_api_url';

// Backend codes meaning the saved login is no longer accepted (expired or deleted account).
const SESSION_ERROR_CODES = ['INVALID_TOKEN', 'USER_NOT_FOUND'];

// Last known server, readable without awaiting (image URLs are built synchronously).
let knownApiUrl = OFFICIAL_PROD_URL;
export const currentApiUrl = () => knownApiUrl;

export async function getActiveApiUrl(): Promise<string> {
  knownApiUrl = await readActiveApiUrl();
  return knownApiUrl;
}

async function readActiveApiUrl(): Promise<string> {
  try {
    const saved = await AsyncStorage.getItem(API_URL_KEY);
    // If the saved URL is an expired temporary trycloudflare URL, automatically update to active one
    if (saved && saved.includes('trycloudflare.com')) {
      await AsyncStorage.setItem(API_URL_KEY, OFFICIAL_PROD_URL);
      return OFFICIAL_PROD_URL;
    }
    return saved || OFFICIAL_PROD_URL;
  } catch {
    return OFFICIAL_PROD_URL;
  }
}

export async function setActiveApiUrl(url: string): Promise<void> {
  knownApiUrl = url.trim().replace(/\/+$/, '');
  await AsyncStorage.setItem(API_URL_KEY, knownApiUrl);
}

// ---- Token storage: encrypted SecureStore on phones, AsyncStorage on web (no SecureStore there).
const secureAvailable = Platform.OS === 'ios' || Platform.OS === 'android';

export async function getAuthToken(): Promise<string | null> {
  if (!secureAvailable) return AsyncStorage.getItem(LEGACY_TOKEN_KEY);
  try {
    const token = await SecureStore.getItemAsync(TOKEN_KEY);
    if (token) return token;
    // One-time move of a token saved by an older app version.
    const legacy = await AsyncStorage.getItem(LEGACY_TOKEN_KEY);
    if (legacy) {
      await SecureStore.setItemAsync(TOKEN_KEY, legacy);
      await AsyncStorage.removeItem(LEGACY_TOKEN_KEY);
    }
    return legacy;
  } catch {
    return AsyncStorage.getItem(LEGACY_TOKEN_KEY);
  }
}

export async function setAuthToken(token: string): Promise<void> {
  if (!secureAvailable) {
    await AsyncStorage.setItem(LEGACY_TOKEN_KEY, token);
    return;
  }
  try {
    await SecureStore.setItemAsync(TOKEN_KEY, token);
  } catch {
    await AsyncStorage.setItem(LEGACY_TOKEN_KEY, token);
  }
}

export async function clearAuthToken(): Promise<void> {
  if (secureAvailable) {
    try {
      await SecureStore.deleteItemAsync(TOKEN_KEY);
    } catch {
      // Nothing stored.
    }
  }
  await AsyncStorage.removeItem(LEGACY_TOKEN_KEY);
}

// ---- Session expiry: AuthContext registers a handler that logs the user out.
let sessionExpiredHandler: (() => void) | null = null;
export function onSessionExpired(handler: (() => void) | null) {
  sessionExpiredHandler = handler;
}

export class ApiError extends Error {
  code: string;
  status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.code = code;
    this.status = status;
    this.name = 'ApiError';
  }
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function request<T>(endpoint: string, options: RequestInit = {}, attempt = 0): Promise<T> {
  const baseUrl = await getActiveApiUrl();
  const token = await getAuthToken();

  const url = `${baseUrl}${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    ...(options.headers as Record<string, string>),
  };

  const sentToken = !!token && !headers['Authorization'];
  if (sentToken) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      ...options,
      headers,
      signal: controller.signal,
    });

    const data = await response.json().catch(() => null);

    if (!response.ok) {
      const errCode = data?.error?.code || `HTTP_${response.status}`;
      const errMsg = data?.error?.message || response.statusText || 'Terjadi kesalahan pada server';
      if (response.status === 401 && sentToken && SESSION_ERROR_CODES.includes(errCode)) {
        sessionExpiredHandler?.();
        throw new ApiError('SESSION_EXPIRED', errMsg, 401);
      }
      throw new ApiError(errCode, errMsg, response.status);
    }

    return data as T;
  } catch (err: any) {
    if (err instanceof ApiError) {
      throw err;
    }
    if (err?.name === 'AbortError') {
      throw new ApiError('TIMEOUT', 'Server tidak merespons. Coba lagi sebentar lagi.', 0);
    }
    // Reads are safe to repeat: one retry smooths over a dropped mobile connection.
    const method = (options.method || 'GET').toUpperCase();
    if (method === 'GET' && attempt === 0) {
      clearTimeout(timer);
      await wait(RETRY_DELAY_MS);
      return request<T>(endpoint, options, 1);
    }
    throw new ApiError('NETWORK_ERROR', err?.message || 'Tidak dapat terhubung ke server backend NusaJalur.', 0);
  } finally {
    clearTimeout(timer);
  }
}

export const api = {
  get: <T>(endpoint: string, headers?: Record<string, string>) =>
    request<T>(endpoint, { method: 'GET', headers }),
  post: <T>(endpoint: string, body?: any, headers?: Record<string, string>) =>
    request<T>(endpoint, {
      method: 'POST',
      body: body ? JSON.stringify(body) : undefined,
      headers,
    }),
  patch: <T>(endpoint: string, body?: any) =>
    request<T>(endpoint, { method: 'PATCH', body: body ? JSON.stringify(body) : undefined }),
  put: <T>(endpoint: string, body?: any) =>
    request<T>(endpoint, { method: 'PUT', body: body ? JSON.stringify(body) : undefined }),
  delete: <T>(endpoint: string) => request<T>(endpoint, { method: 'DELETE' }),
};
