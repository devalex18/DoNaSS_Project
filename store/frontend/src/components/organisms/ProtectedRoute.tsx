import type { ReactNode } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../../auth/context/useAuth';
import type { UserRole } from '../../auth/types/Auth';

interface ProtectedRouteProps {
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
      <div className="mx-auto max-w-md px-4 py-16 text-center text-sm text-stone-600">
        Verificando sesión...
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
        <div className="rounded-lg border border-red-200 bg-white p-6 shadow-xs">
          <h2 className="text-lg font-semibold text-stone-900">Acceso denegado (403)</h2>
          <p className="mt-2 text-sm text-stone-600">
            Tu rol actual no tiene permisos para consultar esta seccion.
          </p>
          <Link
            to="/"
            className="mt-4 inline-block rounded-md bg-stone-900 px-4 py-2 text-sm font-medium text-white no-underline hover:bg-stone-800"
          >
            Volver al inicio
          </Link>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
