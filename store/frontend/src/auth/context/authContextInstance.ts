import { createContext } from 'react';
import type {
  AuthUser,
  ChangePasswordPayload,
  ChangePasswordResponse,
  LoginCredentials,
} from '../types/Auth';

export interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (credentials: LoginCredentials) => Promise<AuthUser>;
  changePassword: (payload: ChangePasswordPayload) => Promise<ChangePasswordResponse>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
