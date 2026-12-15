import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Alert, Button, Input } from '../../components/atoms';
import { FormField } from '../../components/molecules';
import { AuthTemplate } from '../../components/templates';
import { extractApiError } from '../../conf/axios';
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
    <AuthTemplate>
      {error && (
        <div className="mb-4">
          <Alert variant="error" message={error} />
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <FormField id="login-email" label="Correo" required>
          <Input
            id="login-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Correo electrónico"
            required
            maxLength={120}
            autoComplete="email"
          />
        </FormField>

        <FormField id="login-password" label="Contraseña" required>
          <Input
            id="login-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Contraseña"
            required
            minLength={8}
            maxLength={72}
            autoComplete="current-password"
          />
        </FormField>

        <Button type="submit" size="lg" fullWidth loading={submitting}>
          {submitting ? 'Ingresando...' : 'Iniciar sesión'}
        </Button>
      </form>
    </AuthTemplate>
  );
}