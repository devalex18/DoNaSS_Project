import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert, Button, Input } from '../../components/atoms';
import { Card, FormField } from '../../components/molecules';
import { PageHeader } from '../../components/organisms';
import { PageTemplate } from '../../components/templates';
import { extractApiError } from '../../conf/axios';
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

  return (
    <PageTemplate maxWidth="sm">
      <PageHeader
        title={isForced ? 'Actualiza tu contraseña temporal' : 'Mi cuenta - Cambiar contraseña'}
        subtitle={`${user.name} (${user.email})`}
      />

      {isForced && (
        <Alert
          variant="info"
          message="Por seguridad, debes cambiar tu contraseña temporal antes de continuar."
        />
      )}

      {error && <Alert variant="error" message={error} />}
      {success && <Alert variant="success" message={success} />}

      <Card padding="lg">
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <FormField id="cp-current" label="Contraseña actual" required>
            <Input
              id="cp-current"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              autoComplete="current-password"
              maxLength={72}
            />
          </FormField>

          <FormField
            id="cp-new"
            label="Nueva contraseña"
            required
            helperText="Mínimo 8 caracteres, con letras y números. Debe ser distinta a la actual."
          >
            <Input
              id="cp-new"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
              maxLength={72}
            />
          </FormField>

          <FormField id="cp-confirm" label="Confirmar nueva contraseña" required>
            <Input
              id="cp-confirm"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              maxLength={72}
            />
          </FormField>

          <div className="flex flex-col gap-2 pt-1 sm:flex-row">
            <Button type="submit" fullWidth loading={submitting}>
              {submitting ? 'Guardando...' : 'Guardar contraseña'}
            </Button>

            {!isForced && (
              <Button
                type="button"
                variant="outline"
                onClick={() => navigate('/')}
                disabled={submitting}
                className="w-full sm:w-auto"
              >
                Cancelar
              </Button>
            )}
          </div>
        </form>
      </Card>
    </PageTemplate>
  );
}