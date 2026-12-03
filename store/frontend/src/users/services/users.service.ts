import { client } from '../../conf/axios';
import type {
  CreateEmployeePayload,
  EmployeeUser,
  UpdateEmployeePayload,
  UserStatusFilter,
} from '../types/User';

export async function listUsers(filters: {
  q?: string;
  active?: UserStatusFilter;
}): Promise<EmployeeUser[]> {
  const params: Record<string, string> = {};
  if (filters.q?.trim()) params.q = filters.q.trim();
  if (filters.active && filters.active !== 'all') params.active = filters.active;

  const response = await client.get<EmployeeUser[]>('/users', { params });
  return response.data;
}

export async function createUser(payload: CreateEmployeePayload): Promise<EmployeeUser> {
  const response = await client.post<EmployeeUser>('/users', payload);
  return response.data;
}

export async function updateUser(
  id: number,
  payload: UpdateEmployeePayload
): Promise<EmployeeUser> {
  const response = await client.patch<EmployeeUser>(`/users/${id}`, payload);
  return response.data;
}

export async function deactivateUser(id: number): Promise<EmployeeUser> {
  const response = await client.delete<EmployeeUser>(`/users/${id}`);
  return response.data;
}

export async function reactivateUser(id: number, password: string): Promise<EmployeeUser> {
  const response = await client.patch<EmployeeUser>(`/users/${id}/reactivate`, { password });
  return response.data;
}

export async function resetUserPassword(id: number, password: string): Promise<EmployeeUser> {
  const response = await client.post<EmployeeUser>(`/users/${id}/reset-password`, { password });
  return response.data;
}
