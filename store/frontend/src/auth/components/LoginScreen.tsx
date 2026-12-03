import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { extractApiError } from '../../conf/axios';
import { Alert } from '../../components/atoms/Alert';
import { useAuth } from '../context/useAuth';

export function LoginScreen() {
  const { user, loading, login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!loading && user) {
    return <Navigate to={user.mustChangePassword ? '/cambiar-contrasena' : '/'} replace />;
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const authenticatedUser = await login({ email: email.trim(), password });
      navigate(authenticatedUser.mustChangePassword ? '/cambiar-contrasena' : '/', {
        replace: true,
      });
    } catch (err) {
      const apiError = extractApiError(err);
      setError(apiError.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface px-4 py-8">
      <div className="w-full max-w-sm overflow-hidden rounded-xl border border-stone-200 bg-white shadow-sm">
        <div className="bg-brand px-6 py-5 text-center">
          <h1 className="font-julius text-2xl tracking-wider text-ink">DON NACHO</h1>
          <p className="font-julius mt-1 text-xs tracking-widest text-ink/85 uppercase">
            Novedades
          </p>
        </div>

        <div className="p-6">
          {error && (
            <div className="mb-4">
              <Alert variant="error" message={error} />
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label htmlFor="login-email" className="mb-1 block text-sm font-medium text-ink">
                Correo
              </label>
              <input
                id="login-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Correo electrónico"
                required
                maxLength={120}
                autoComplete="email"
                className="w-full rounded-lg border border-brand bg-white px-3 py-2 text-sm text-ink focus:ring-2 focus:ring-brand/30 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="mb-1 block text-sm font-medium text-ink"
              >
                Contraseña
              </label>
              <input
                id="login-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Contraseña"
                required
                minLength={8}
                maxLength={72}
                autoComplete="current-password"
                className="w-full rounded-lg border border-brand bg-white px-3 py-2 text-sm text-ink focus:ring-2 focus:ring-brand/30 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full cursor-pointer rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? 'Ingresando...' : 'Iniciar sesión'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
