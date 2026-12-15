import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { UserRole } from '../../auth/types/Auth';
import { Alert, Badge, Button, Input, Select } from '../../components/atoms';
import { ActionPanel, Card, FormField, SearchBar } from '../../components/molecules';
import { DataTable, PageHeader, type DataTableColumn } from '../../components/organisms';
import { PageTemplate, SplitFormTemplate } from '../../components/templates';
import { extractApiError } from '../../conf/axios';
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

  const columns: Array<DataTableColumn<EmployeeUser>> = [
    {
      key: 'name',
      header: 'Nombre',
      cellClassName: 'font-medium text-ink',
      render: (u) => u.name,
    },
    {
      key: 'contact',
      header: 'Contacto',
      cellClassName: 'text-xs text-ink-secondary',
      render: (u) => (
        <div>
          <div>{u.email}</div>
          <div className="font-mono text-ink-muted">{u.phone || 'Sin teléfono'}</div>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Rol',
      cellClassName: 'capitalize text-ink-secondary',
      render: (u) => u.role,
    },
    {
      key: 'status',
      header: 'Estado',
      render: (u) => (
        <Badge variant={u.isActive ? 'success' : 'neutral'}>
          {u.isActive ? 'Activo' : 'Inactivo'}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Acciones',
      align: 'right',
      render: (u) => (
        <div className="inline-flex flex-wrap justify-end gap-1.5">
          {u.isActive ? (
            <>
              <Button type="button" variant="outline" size="sm" onClick={() => startEditing(u)}>
                Editar
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => openPasswordModal(u, 'reset')}
              >
                Resetear clave
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={() => void handleDeactivate(u)}
              >
                Baja
              </Button>
            </>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => openPasswordModal(u, 'reactivate')}
            >
              Reactivar
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <PageTemplate>
      <PageHeader
        title="Empleados y administradores"
        subtitle="Administra altas, edición de contacto, bajas lógicas, reactivaciones y contraseñas temporales."
      />

      {actionSuccess && <Alert variant="success" message={actionSuccess} />}

      <SplitFormTemplate
        sidebar={
          <Card padding="md">
            <form onSubmit={handleCreate} noValidate className="space-y-3">
              <h2 className="text-base font-semibold text-ink">Nueva cuenta</h2>

              {createError && <Alert variant="error" message={createError} />}

              <FormField id="emp-name" label="Nombre" required>
                <Input
                  id="emp-name"
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  required
                  minLength={2}
                  maxLength={100}
                />
              </FormField>

              <FormField id="emp-email" label="Correo" required>
                <Input
                  id="emp-email"
                  type="email"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  required
                  maxLength={120}
                />
              </FormField>

              <FormField id="emp-phone" label="Teléfono (10 dígitos)">
                <Input
                  id="emp-phone"
                  type="tel"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  pattern="\d{10}"
                  maxLength={10}
                  placeholder="4491234567"
                />
              </FormField>

              <FormField id="emp-role" label="Rol" required>
                <Select
                  id="emp-role"
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as UserRole)}
                >
                  <option value="empleado">Empleado</option>
                  <option value="administrador">Administrador</option>
                </Select>
              </FormField>

              <FormField id="emp-pass" label="Contraseña temporal" required>
                <Input
                  id="emp-pass"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  minLength={8}
                  maxLength={72}
                  placeholder="Mínimo 8 caracteres (letras y números)"
                />
              </FormField>

              <Button type="submit" fullWidth loading={creating}>
                {creating ? 'Creando...' : 'Crear cuenta'}
              </Button>
            </form>
          </Card>
        }
        main={
          <>
            <SearchBar
              value={searchTerm}
              onChange={setSearchTerm}
              onSubmit={handleFilterSubmit}
              placeholder="Buscar por nombre o correo..."
              loading={loadingList}
              extraControls={
                <Select
                  aria-label="Filtrar por estado"
                  value={statusFilter}
                  onChange={(e) => {
                    const nextStatus = e.target.value as UserStatusFilter;
                    setStatusFilter(nextStatus);
                    void loadUsers(searchTerm, nextStatus);
                  }}
                  className="sm:w-36"
                >
                  <option value="all">Todos</option>
                  <option value="true">Activos</option>
                  <option value="false">Inactivos</option>
                </Select>
              }
            />

            {listError && <Alert variant="error" message={listError} />}

            {editingUser && (
              <ActionPanel
                title={`Editando a ${editingUser.name}`}
                onClose={() => setEditingUser(null)}
                closeLabel="Cancelar"
              >
                <form onSubmit={handleSaveEdit} noValidate className="space-y-3">
                  {editError && <Alert variant="error" message={editError} />}

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <FormField label="Nombre">
                      <Input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        required
                        minLength={2}
                        maxLength={100}
                      />
                    </FormField>
                    <FormField label="Correo">
                      <Input
                        type="email"
                        value={editEmail}
                        onChange={(e) => setEditEmail(e.target.value)}
                        required
                        maxLength={120}
                      />
                    </FormField>
                    <FormField label="Teléfono">
                      <Input
                        type="tel"
                        value={editPhone}
                        onChange={(e) => setEditPhone(e.target.value)}
                        pattern="\d{10}"
                        maxLength={10}
                      />
                    </FormField>
                    <FormField label="Rol">
                      <Select
                        value={editRole}
                        onChange={(e) => setEditRole(e.target.value as UserRole)}
                      >
                        <option value="empleado">Empleado</option>
                        <option value="administrador">Administrador</option>
                      </Select>
                    </FormField>
                  </div>

                  <Button type="submit" loading={savingEdit}>
                    {savingEdit ? 'Guardando...' : 'Guardar cambios'}
                  </Button>
                </form>
              </ActionPanel>
            )}

            {passwordTarget && (
              <ActionPanel
                title={
                  passwordTarget.mode === 'reactivate'
                    ? `Reactivar cuenta: ${passwordTarget.user.name}`
                    : `Restablecer contraseña: ${passwordTarget.user.name}`
                }
                onClose={() => setPasswordTarget(null)}
                closeLabel="Cancelar"
              >
                <form onSubmit={handlePasswordSubmit} noValidate className="space-y-3">
                  {passwordError && <Alert variant="error" message={passwordError} />}
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Input
                      type="password"
                      value={tempPassword}
                      onChange={(e) => setTempPassword(e.target.value)}
                      required
                      minLength={8}
                      maxLength={72}
                      placeholder="Nueva contraseña temporal (mín. 8 caracteres, letras y números)"
                      className="flex-1"
                    />
                    <Button type="submit" loading={savingPassword}>
                      {savingPassword ? 'Aplicando...' : 'Confirmar'}
                    </Button>
                  </div>
                </form>
              </ActionPanel>
            )}

            <DataTable
              columns={columns}
              data={users}
              keyExtractor={(u) => u.id}
              loading={loadingList}
              loadingMessage="Cargando personal..."
              emptyMessage="No se encontraron cuentas con ese criterio."
            />
          </>
        }
      />
    </PageTemplate>
  );
}