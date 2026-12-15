import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../auth/context/useAuth';
import type { UserRole } from '../../auth/types/Auth';
import { ButtonLink } from '../atoms/Button';
import { Spinner } from '../atoms/Spinner';
import { Card } from '../molecules/Card';

export interface ProtectedRouteProps {
  allowedRoles?: UserRole[];
  allowMustChangePassword?: boolean;
  children: ReactNode;
}

export function ProtectedRoute({
  allowedRoles,
  allowMustChangePassword = false,
  children,
}: ProtectedRouteProps) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="mx-auto flex max-w-md justify-center px-4 py-16">
        <Spinner size="md" label="Verificando sesión..." />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.mustChangePassword && !allowMustChangePassword) {
    return <Navigate to="/cambiar-contrasena" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <div className="mx-auto max-w-lg px-4 py-12">
        <Card variant="danger" padding="lg" className="space-y-4 bg-surface-card">
          <div>
            <h2 className="text-lg font-semibold text-ink">Acceso denegado (403)</h2>
            <p className="mt-1.5 text-sm text-ink-secondary">
              Tu rol actual no tiene permisos para consultar esta sección.
            </p>
          </div>
          <ButtonLink to="/" variant="secondary">
            Volver al inicio
          </ButtonLink>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}