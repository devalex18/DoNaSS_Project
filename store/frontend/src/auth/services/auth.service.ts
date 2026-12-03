import axios from 'axios';
import { client } from '../../conf/axios';
import type { AuthUser, LoginCredentials } from '../types/Auth';

export async function loginRequest(credentials: LoginCredentials): Promise<AuthUser> {
  const response = await client.post<AuthUser>('/auth/login', credentials);
  return response.data;
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  try {
    const response = await client.get<AuthUser>('/auth/me');
    return response.data;
  } catch (err) {
    if (axios.isAxiosError(err) && err.response?.status === 401) {
      return null;
    }
    throw err;
  }
}

export async function logoutRequest(): Promise<void> {
  await client.post('/auth/logout');
}
