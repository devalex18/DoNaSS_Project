import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { extractApiError } from '../../conf/axios';
import { Alert } from '../../components/atoms/Alert';
import type { UserRole } from '../../auth/types/Auth';
import {
  createUser,
  deactivateUser,
  listUsers,
  reactivateUser,
  resetUserPassword,
  updateUser,
} from '../services/users.service';
import type { EmployeeUser, UserStatusFilter } from '../types/User';

type PasswordActionMode = 'reset' | 'reactivate';

export function EmployeesScreen() {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<UserStatusFilter>('all');
  const [users, setUsers] = useState<EmployeeUser[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [listError, setListError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');

  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newRole, setNewRole] = useState<UserRole>('empleado');
  const [newPassword, setNewPassword] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');

  const [editingUser, setEditingUser] = useState<EmployeeUser | null>(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('empleado');
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState('');

  const [passwordTarget, setPasswordTarget] = useState<{
    user: EmployeeUser;
    mode: PasswordActionMode;
  } | null>(null);
  const [tempPassword, setTempPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');

  const loadUsers = useCallback(async (q: string, active: UserStatusFilter) => {
    setLoadingList(true);
    setListError('');
    try {
      const data = await listUsers({ q, active });
      setUsers(data);
    } catch (err) {
      setListError(extractApiError(err).message);
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await listUsers({ q: '', active: 'all' });
        if (active) setUsers(data);
      } catch (err) {
        if (active) setListError(extractApiError(err).message);
      } finally {
        if (active) setLoadingList(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const handleFilterSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void loadUsers(searchTerm, statusFilter);
  };

  const handleCreate = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setCreateError('');
    setActionSuccess('');
    setCreating(true);

    try {
      const created = await createUser({
        name: newName.trim(),
        email: newEmail.trim(),
        phone: newPhone.trim() ? newPhone.trim() : null,
        role: newRole,
        password: newPassword,
      });

      setNewName('');
      setNewEmail('');
      setNewPhone('');
      setNewRole('empleado');
      setNewPassword('');
      setActionSuccess(`Cuenta creada para ${created.name}.`);
      await loadUsers(searchTerm, statusFilter);
    } catch (err) {
      setCreateError(extractApiError(err).message);
    } finally {
      setCreating(false);
    }
  };

  const startEditing = (user: EmployeeUser) => {
    setEditingUser(user);
    setEditName(user.name);
    setEditEmail(user.email);
    setEditPhone(user.phone ?? '');
    setEditRole(user.role);
    setEditError('');
    setPasswordTarget(null);
  };

  const handleSaveEdit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editingUser) return;

    setEditError('');
    setActionSuccess('');
    setSavingEdit(true);

    try {
      const updated = await updateUser(editingUser.id, {
        name: editName.trim(),
        email: editEmail.trim(),
        phone: editPhone.trim() ? editPhone.trim() : null,
        role: editRole,
      });
      setEditingUser(null);
      setActionSuccess(`Datos de ${updated.name} actualizados.`);
      await loadUsers(searchTerm, statusFilter);
    } catch (err) {
      setEditError(extractApiError(err).message);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeactivate = async (user: EmployeeUser) => {
    const confirmed = window.confirm(
      `Confirmas dar de baja a ${user.name}? Sus ventas e historial se conservarán.`
    );
    if (!confirmed) return;

    setListError('');
    setActionSuccess('');
    try {
      await deactivateUser(user.id);
      setActionSuccess(`Cuenta de ${user.name} dada de baja.`);
      await loadUsers(searchTerm, statusFilter);
    } catch (err) {
      setListError(extractApiError(err).message);
    }
  };

  const openPasswordModal = (user: EmployeeUser, mode: PasswordActionMode) => {
    setPasswordTarget({ user, mode });
    setTempPassword('');
    setPasswordError('');
    setEditingUser(null);
  };

  const handlePasswordSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!passwordTarget) return;

    setPasswordError('');
    setActionSuccess('');
    setSavingPassword(true);

    try {
      if (passwordTarget.mode === 'reactivate') {
        await reactivateUser(passwordTarget.user.id, tempPassword);
        setActionSuccess(
          `Cuenta de ${passwordTarget.user.name} reactivada con contraseña temporal.`
        );
      } else {
        await resetUserPassword(passwordTarget.user.id, tempPassword);
        setActionSuccess(
          `Contraseña temporal restablecida para ${passwordTarget.user.name}.`
        );
      }
      setPasswordTarget(null);
      setTempPassword('');
      await loadUsers(searchTerm, statusFilter);
    } catch (err) {
      setPasswordError(extractApiError(err).message);
    } finally {
      setSavingPassword(false);
    }
  };

  const inputClass =
    'w-full rounded-lg border border-brand bg-white px-3 py-2 text-sm text-ink focus:ring-2 focus:ring-brand/30 focus:outline-none';

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">Empleados y administradores</h1>
        <p className="mt-1 text-sm text-stone-600">
          Administra altas, edición de contacto, bajas lógicas, reactivaciones y contraseñas
          temporales.
        </p>
      </div>

      {actionSuccess && <Alert variant="success" message={actionSuccess} />}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <form
          onSubmit={handleCreate}
          noValidate
          className="space-y-3 rounded-xl border border-stone-200 bg-white p-4 shadow-xs"
        >
          <h2 className="text-base font-semibold text-ink">Nueva cuenta</h2>

          {createError && <Alert variant="error" message={createError} />}

          <div>
            <label htmlFor="emp-name" className="mb-1 block text-xs font-medium text-ink">
              Nombre *
            </label>
            <input
              id="emp-name"
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              required
              minLength={2}
              maxLength={100}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="emp-email" className="mb-1 block text-xs font-medium text-ink">
              Correo *
            </label>
            <input
              id="emp-email"
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              required
              maxLength={120}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="emp-phone" className="mb-1 block text-xs font-medium text-ink">
              Teléfono (10 dígitos)
            </label>
            <input
              id="emp-phone"
              type="tel"
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value)}
              pattern="\d{10}"
              maxLength={10}
              placeholder="4491234567"
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="emp-role" className="mb-1 block text-xs font-medium text-ink">
              Rol *
            </label>
            <select
              id="emp-role"
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as UserRole)}
              className={inputClass}
            >
              <option value="empleado">Empleado</option>
              <option value="administrador">Administrador</option>
            </select>
          </div>

          <div>
            <label htmlFor="emp-pass" className="mb-1 block text-xs font-medium text-ink">
              Contraseña temporal *
            </label>
            <input
              id="emp-pass"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              minLength={8}
              maxLength={72}
              placeholder="Mínimo 8 caracteres (letras y números)"
              className={inputClass}
            />
          </div>

          <button
            type="submit"
            disabled={creating}
            className="w-full cursor-pointer rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-brand-hover disabled:opacity-60"
          >
            {creating ? 'Creando...' : 'Crear cuenta'}
          </button>
        </form>

        <div className="space-y-4 lg:col-span-2">
          <form
            onSubmit={handleFilterSubmit}
            className="flex flex-wrap gap-2 rounded-xl border border-stone-200 bg-white p-4 shadow-xs"
          >
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por nombre o correo..."
              maxLength={100}
              className="min-w-44 flex-1 rounded-lg border border-brand bg-white px-3 py-2 text-sm text-ink focus:ring-2 focus:ring-brand/30 focus:outline-none"
            />
            <select
              value={statusFilter}
              onChange={(e) => {
                const nextStatus = e.target.value as UserStatusFilter;
                setStatusFilter(nextStatus);
                void loadUsers(searchTerm, nextStatus);
              }}
              className="rounded-lg border border-brand bg-white px-3 py-2 text-sm text-ink focus:ring-2 focus:ring-brand/30 focus:outline-none"
            >
              <option value="all">Todos</option>
              <option value="true">Activos</option>
              <option value="false">Inactivos</option>
            </select>
            <button
              type="submit"
              className="cursor-pointer rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-ink hover:bg-brand-hover"
            >
              Buscar
            </button>
          </form>

          {listError && <Alert variant="error" message={listError} />}

          {editingUser && (
            <form
              onSubmit={handleSaveEdit}
              noValidate
              className="space-y-3 rounded-xl border border-brand bg-white p-4 shadow-xs"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-ink">
                  Editando a {editingUser.name}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="cursor-pointer text-xs font-medium text-stone-600 hover:text-ink"
                >
                  Cancelar
                </button>
              </div>
              {editError && <Alert variant="error" message={editError} />}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-ink">Nombre</label>
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    required
                    minLength={2}
                    maxLength={100}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-ink">Correo</label>
                  <input
                    type="email"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    required
                    maxLength={120}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-ink">Teléfono</label>
                  <input
                    type="tel"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    pattern="\d{10}"
                    maxLength={10}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-ink">Rol</label>
                  <select
                    value={editRole}
                    onChange={(e) => setEditRole(e.target.value as UserRole)}
                    className={inputClass}
                  >
                    <option value="empleado">Empleado</option>
                    <option value="administrador">Administrador</option>
                  </select>
                </div>
              </div>
              <button
                type="submit"
                disabled={savingEdit}
                className="cursor-pointer rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-ink hover:bg-brand-hover disabled:opacity-60"
              >
                {savingEdit ? 'Guardando...' : 'Guardar cambios'}
              </button>
            </form>
          )}

          {passwordTarget && (
            <form
              onSubmit={handlePasswordSubmit}
              noValidate
              className="space-y-3 rounded-xl border border-brand bg-white p-4 shadow-xs"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-ink">
                  {passwordTarget.mode === 'reactivate'
                    ? `Reactivar cuenta: ${passwordTarget.user.name}`
                    : `Restablecer contraseña: ${passwordTarget.user.name}`}
                </h3>
                <button
                  type="button"
                  onClick={() => setPasswordTarget(null)}
                  className="cursor-pointer text-xs font-medium text-stone-600 hover:text-ink"
                >
                  Cancelar
                </button>
              </div>
              {passwordError && <Alert variant="error" message={passwordError} />}
              <div className="flex flex-wrap gap-2">
                <input
                  type="password"
                  value={tempPassword}
                  onChange={(e) => setTempPassword(e.target.value)}
                  required
                  minLength={8}
                  maxLength={72}
                  placeholder="Nueva contraseña temporal (mín. 8 caracteres, letras y números)"
                  className="min-w-56 flex-1 rounded-lg border border-brand bg-white px-3 py-2 text-sm"
                />
                <button
                  type="submit"
                  disabled={savingPassword}
                  className="cursor-pointer rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-ink hover:bg-brand-hover disabled:opacity-60"
                >
                  {savingPassword ? 'Aplicando...' : 'Confirmar'}
                </button>
              </div>
            </form>
          )}

          <div className="rounded-xl border border-stone-200 bg-white shadow-xs">
            {loadingList ? (
              <div className="p-6 text-center text-sm text-stone-600">Cargando personal...</div>
            ) : users.length === 0 ? (
              <div className="p-6 text-center text-sm text-stone-600">
                No se encontraron cuentas con ese criterio.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-stone-200 bg-stone-50 text-xs font-semibold text-ink uppercase">
                      <th className="px-4 py-3">Nombre</th>
                      <th className="px-4 py-3">Contacto</th>
                      <th className="px-4 py-3">Rol</th>
                      <th className="px-4 py-3">Estado</th>
                      <th className="px-4 py-3 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200">
                    {users.map((u) => (
                      <tr key={u.id} className="hover:bg-amber-50/30">
                        <td className="px-4 py-3 font-medium text-ink">{u.name}</td>
                        <td className="px-4 py-3 text-xs text-stone-700">
                          <div>{u.email}</div>
                          <div className="text-stone-500">{u.phone || 'Sin teléfono'}</div>
                        </td>
                        <td className="px-4 py-3 text-stone-700 capitalize">{u.role}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              u.isActive
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-stone-200 text-stone-700'
                            }`}
                          >
                            {u.isActive ? 'Activo' : 'Inactivo'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex flex-wrap justify-end gap-1.5">
                            {u.isActive ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => startEditing(u)}
                                  className="cursor-pointer rounded-lg border border-brand bg-white px-2 py-1 text-xs font-medium text-ink hover:bg-amber-50"
                                >
                                  Editar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openPasswordModal(u, 'reset')}
                                  className="cursor-pointer rounded-lg border border-brand bg-white px-2 py-1 text-xs font-medium text-ink hover:bg-amber-50"
                                >
                                  Resetear clave
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleDeactivate(u)}
                                  className="cursor-pointer rounded-lg border border-red-300 bg-red-50 px-2 py-1 text-xs font-medium text-red-800 hover:bg-red-100"
                                >
                                  Baja
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => openPasswordModal(u, 'reactivate')}
                                className="cursor-pointer rounded-lg border border-brand bg-white px-2.5 py-1 text-xs font-medium text-ink hover:bg-amber-50"
                              >
                                Reactivar
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
