import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { User } from '../types';
import { apiService } from '../api/apiService';
import { setAuthToken, clearAuthToken, getAuthToken, ApiError, onSessionExpired } from '../api/client';

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  loginDemo: () => Promise<void>;
  loginDemoCurator: () => Promise<void>;
  register: (email: string, password: string, fullName: string, asCurator?: boolean) => Promise<void>;
  logout: () => Promise<void>;
  /** Resolves to 'server' when the backend saved it, 'device' when only this phone kept the new name. */
  updateProfile: (changes: { full_name?: string; email?: string }) => Promise<'server' | 'device'>;
  /** True after the server rejected a saved login; the sign-in screen shows a notice once. */
  sessionExpired: boolean;
  clearSessionNotice: () => void;
}

const USER_STORAGE_KEY = '@nusajalur_cached_user';
// Names changed while the server had no profile endpoint yet, keyed by user id.
const NAME_OVERRIDES_KEY = '@nusajalur_name_overrides';

async function readOverrides(): Promise<Record<string, string>> {
  try {
    return JSON.parse((await AsyncStorage.getItem(NAME_OVERRIDES_KEY)) || '{}');
  } catch {
    return {};
  }
}

async function withOverride(u: User): Promise<User> {
  const name = (await readOverrides())[String(u.id)];
  return name ? { ...u, full_name: name } : u;
}

/** Old servers answer 404/405 for routes they do not have yet. */
export const isMissingEndpoint = (err: unknown) =>
  err instanceof ApiError && (err.status === 404 || err.status === 405);

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [sessionExpired, setSessionExpired] = useState(false);

  useEffect(() => {
    loadCachedSession();
  }, []);


  const loadCachedSession = async () => {
    try {
      const savedToken = await getAuthToken();
      const savedUserStr = await AsyncStorage.getItem(USER_STORAGE_KEY);
      if (savedToken && savedUserStr) {
        setToken(savedToken);
        setUser(JSON.parse(savedUserStr));
      }
    } catch {
      // Ignore cache load failure
    } finally {
      setIsLoading(false);
    }
  };

  const login = async (email: string, password: string) => {
    const res = await apiService.login(email, password);
    const u = await withOverride(res.user);
    await setAuthToken(res.access_token);
    await AsyncStorage.setItem(USER_STORAGE_KEY, JSON.stringify(u));
    setToken(res.access_token);
    setUser(u);
    setSessionExpired(false);
  };

  const loginDemo = async () => {
    await login('demo@nusajalur.id', 'demo1234');
  };

  const loginDemoCurator = async () => {
    await login('kurator@nusajalur.id', 'kurator1234');
  };

  const register = async (email: string, password: string, fullName: string, asCurator = false) => {
    const res = await apiService.register(email, password, fullName, asCurator);
    await setAuthToken(res.access_token);
    await AsyncStorage.setItem(USER_STORAGE_KEY, JSON.stringify(res.user));
    setToken(res.access_token);
    setUser(res.user);
  };

  const updateProfile = async (changes: { full_name?: string; email?: string }): Promise<'server' | 'device'> => {
    const overrides = await readOverrides();
    try {
      const updated = await apiService.updateProfile(changes);
      if (user) delete overrides[String(user.id)];
      await AsyncStorage.setItem(NAME_OVERRIDES_KEY, JSON.stringify(overrides));
      await AsyncStorage.setItem(USER_STORAGE_KEY, JSON.stringify(updated));
      setUser(updated);
      return 'server';
    } catch (err) {
      // Server without the profile endpoint: keep a new name on this phone; an email needs the server.
      if (!isMissingEndpoint(err) || changes.email || !changes.full_name || !user) throw err;
      overrides[String(user.id)] = changes.full_name;
      await AsyncStorage.setItem(NAME_OVERRIDES_KEY, JSON.stringify(overrides));
      const updated = { ...user, full_name: changes.full_name };
      await AsyncStorage.setItem(USER_STORAGE_KEY, JSON.stringify(updated));
      setUser(updated);
      return 'device';
    }
  };

  const logout = async () => {
    await clearAuthToken();
    await AsyncStorage.removeItem(USER_STORAGE_KEY);
    setToken(null);
    setUser(null);
  };

  // The API client reports an expired or revoked token; drop the session and return to sign-in.
  useEffect(() => {
    onSessionExpired(() => {
      setSessionExpired(true);
      logout();
    });
    return () => onSessionExpired(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        login,
        loginDemo,
        loginDemoCurator,
        register,
        logout,
        updateProfile,
        sessionExpired,
        clearSessionNotice: () => setSessionExpired(false),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
