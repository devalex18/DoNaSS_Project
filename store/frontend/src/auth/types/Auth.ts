export type UserRole = 'administrador' | 'empleado';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  role: UserRole;
  isActive: boolean;
  mustChangePassword: boolean;
}

export interface LoginCredentials {
  email: string;
  password: string;
}
