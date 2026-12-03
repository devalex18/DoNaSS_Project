import type { UserRole } from '../../auth/types/Auth';

export type UserStatusFilter = 'all' | 'true' | 'false';

export interface EmployeeUser {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  role: UserRole;
  isActive: boolean;
  mustChangePassword: boolean;
}

export interface CreateEmployeePayload {
  name: string;
  email: string;
  phone?: string | null;
  role: UserRole;
  password: string;
}

export interface UpdateEmployeePayload {
  name?: string;
  email?: string;
  phone?: string | null;
  role?: UserRole;
}
