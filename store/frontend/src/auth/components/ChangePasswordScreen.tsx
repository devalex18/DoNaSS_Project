import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { extractApiError } from '../../conf/axios';
import { Alert } from '../../components/atoms/Alert';
import { useAuth } from '../context/useAuth';

export function ChangePasswordScreen() {
  const { user, changePassword } = useAuth();
  const navigate = useNavigate();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!user) {
    return null;
  }

  const isForced = user.mustChangePassword;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);

    try {
      const response = await changePassword({
        currentPassword,
        newPassword,
        confirmPassword,
      });

      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');

      if (isForced) {
        navigate('/', { replace: true });
        return;
      }

      setSuccess(response.message);
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    'w-full rounded-lg border border-brand bg-white px-3 py-2 text-sm text-ink focus:ring-2 focus:ring-brand/30 focus:outline-none';

  return (
    <div className="mx-auto max-w-md space-y-5 px-4 py-8">
      <div>
        <h1 className="text-2xl font-bold text-ink">
          {isForced ? 'Actualiza tu contraseña temporal' : 'Mi cuenta - Cambiar contraseña'}
        </h1>
        <p className="mt-1 text-sm text-stone-600">
          {user.name} ({user.email})
        </p>
      </div>

      {isForced && (
        <Alert
          variant="info"
          message="Por seguridad, debes cambiar tu contraseña temporal antes de continuar."
        />
      )}

      {error && <Alert variant="error" message={error} />}
      {success && <Alert variant="success" message={success} />}

      <form
        onSubmit={handleSubmit}
        noValidate
        className="space-y-4 rounded-xl border border-stone-200 bg-white p-5 shadow-xs"
      >
        <div>
          <label htmlFor="cp-current" className="mb-1 block text-sm font-medium text-ink">
            Contraseña actual *
          </label>
          <input
            id="cp-current"
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            autoComplete="current-password"
            maxLength={72}
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="cp-new" className="mb-1 block text-sm font-medium text-ink">
            Nueva contraseña *
          </label>
          <input
            id="cp-new"
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            autoComplete="new-password"
            maxLength={72}
            className={inputClass}
          />
          <p className="mt-1 text-xs text-stone-500">
            Mínimo 8 caracteres, con letras y números. Debe ser distinta a la actual.
          </p>
        </div>

        <div>
          <label htmlFor="cp-confirm" className="mb-1 block text-sm font-medium text-ink">
            Confirmar nueva contraseña *
          </label>
          <input
            id="cp-confirm"
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            autoComplete="new-password"
            maxLength={72}
            className={inputClass}
          />
        </div>

        <div className="flex flex-col gap-2 pt-1 sm:flex-row">
          <button
            type="submit"
            disabled={submitting}
            className="w-full cursor-pointer rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-brand-hover disabled:opacity-60"
          >
            {submitting ? 'Guardando...' : 'Guardar contraseña'}
          </button>

          {!isForced && (
            <button
              type="button"
              onClick={() => navigate('/')}
              disabled={submitting}
              className="w-full cursor-pointer rounded-lg border border-brand bg-white px-4 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-amber-50 sm:w-auto"
            >
              Cancelar
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
