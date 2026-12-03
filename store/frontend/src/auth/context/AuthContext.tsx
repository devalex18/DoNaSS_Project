import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { client } from '../../conf/axios';
import {
  changePasswordRequest,
  getCurrentUser,
  loginRequest,
  logoutRequest,
} from '../services/auth.service';
import type { AuthUser, ChangePasswordPayload, LoginCredentials } from '../types/Auth';
import { AuthContext } from './authContextInstance';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const refreshSession = useCallback(async () => {
    try {
      const currentUser = await getCurrentUser();
      setUser(currentUser);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const currentUser = await getCurrentUser();
        if (active) setUser(currentUser);
      } catch {
        if (active) setUser(null);
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const interceptorId = client.interceptors.response.use(
      (response) => response,
      (error) => {
        const requestUrl = String(error?.config?.url ?? '');
        if (error?.response?.status === 401 && !requestUrl.includes('/auth/login')) {
          setUser(null);
        }
        return Promise.reject(error);
      }
    );

    return () => {
      client.interceptors.response.eject(interceptorId);
    };
  }, []);

  const login = useCallback(async (credentials: LoginCredentials) => {
    const authenticatedUser = await loginRequest(credentials);
    setUser(authenticatedUser);
    return authenticatedUser;
  }, []);

  const changePassword = useCallback(async (payload: ChangePasswordPayload) => {
    const result = await changePasswordRequest(payload);
    setUser(result.user);
    return result;
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutRequest();
    } finally {
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, changePassword, logout, refreshSession }}>
      {children}
    </AuthContext.Provider>
  );
}
