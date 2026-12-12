import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { extractApiError } from '../../conf/axios';
import { Alert } from '../../components/atoms/Alert';
import { listSales } from '../../sales/services/sales.service';
import type { SaleDto } from '../../sales/types/Sale';
import { createCustomer, getCustomerById, listCustomers } from '../services/customers.service';
import type { Customer } from '../types/Customer';

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
  }).format(amount);
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('es-MX', { dateStyle: 'medium' });
}

export function CustomersScreen() {
  const [searchTerm, setSearchTerm] = useState('');
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [listError, setListError] = useState('');

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [socialMediaProfile, setSocialMediaProfile] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');

  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [customerSales, setCustomerSales] = useState<SaleDto[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(false);

  const loadCustomers = useCallback(async (q?: string) => {
    setLoadingList(true);
    setListError('');
    try {
      const data = await listCustomers(q);
      setCustomers(data);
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
        const data = await listCustomers();
        if (active) setCustomers(data);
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

  const handleSearch = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void loadCustomers(searchTerm);
  };

  const handleCreate = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError('');
    setFormSuccess('');
    setSubmitting(true);

    try {
      const created = await createCustomer({
        name: name.trim(),
        phone: phone.trim(),
        socialMediaProfile: socialMediaProfile.trim() ? socialMediaProfile.trim() : null,
      });

      setName('');
      setPhone('');
      setSocialMediaProfile('');
      setFormSuccess(`Cliente "${created.name}" registrado correctamente.`);
      await loadCustomers(searchTerm);
    } catch (err) {
      setFormError(extractApiError(err).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleViewDetail = async (id: number) => {
    setLoadingDetail(true);
    setListError('');
    try {
      const [detail, sales] = await Promise.all([
        getCustomerById(id),
        listSales({ customerId: id }),
      ]);
      setSelectedCustomer(detail);
      setCustomerSales(sales);
    } catch (err) {
      setListError(extractApiError(err).message);
    } finally {
      setLoadingDetail(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">Clientes</h1>
        <p className="mt-1 text-sm text-stone-600">
          Registra nuevos clientes y consulta su directorio por nombre o teléfono.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <form
          onSubmit={handleCreate}
          noValidate
          className="space-y-4 rounded-xl border border-stone-200 bg-white p-4 shadow-xs"
        >
          <h2 className="text-base font-semibold text-ink">Nuevo cliente</h2>

          {formError && <Alert variant="error" message={formError} />}
          {formSuccess && <Alert variant="success" message={formSuccess} />}

          <div>
            <label htmlFor="cust-name" className="mb-1 block text-xs font-medium text-ink">
              Nombre completo *
            </label>
            <input
              id="cust-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. Ana López"
              required
              minLength={2}
              maxLength={100}
              className="w-full rounded-lg border border-brand bg-white px-3 py-2 text-sm text-ink focus:ring-2 focus:ring-brand/30 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="cust-phone" className="mb-1 block text-xs font-medium text-ink">
              Teléfono (10 dígitos) *
            </label>
            <input
              id="cust-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="4491234567"
              required
              pattern="\d{10}"
              maxLength={10}
              className="w-full rounded-lg border border-brand bg-white px-3 py-2 text-sm text-ink focus:ring-2 focus:ring-brand/30 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="cust-social" className="mb-1 block text-xs font-medium text-ink">
              Red social (opcional)
            </label>
            <input
              id="cust-social"
              type="text"
              value={socialMediaProfile}
              onChange={(e) => setSocialMediaProfile(e.target.value)}
              placeholder="Ej. @analopez en Instagram"
              maxLength={100}
              className="w-full rounded-lg border border-brand bg-white px-3 py-2 text-sm text-ink focus:ring-2 focus:ring-brand/30 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full cursor-pointer rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-brand-hover disabled:opacity-60"
          >
            {submitting ? 'Guardando...' : 'Registrar cliente'}
          </button>
        </form>

        <div className="space-y-4 lg:col-span-2">
          <form
            onSubmit={handleSearch}
            className="flex flex-wrap gap-2 rounded-xl border border-stone-200 bg-white p-4 shadow-xs"
          >
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por nombre o teléfono..."
              maxLength={100}
              className="min-w-48 flex-1 rounded-lg border border-brand bg-white px-3 py-2 text-sm text-ink focus:ring-2 focus:ring-brand/30 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loadingList}
              className="cursor-pointer rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-brand-hover"
            >
              Buscar
            </button>
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                void loadCustomers();
              }}
              className="cursor-pointer rounded-lg border border-brand bg-white px-3 py-2 text-sm font-medium text-ink hover:bg-amber-50"
            >
              Todos
            </button>
          </form>

          {listError && <Alert variant="error" message={listError} />}

          <div className="rounded-xl border border-stone-200 bg-white shadow-xs">
            {loadingList ? (
              <div className="p-6 text-center text-sm text-stone-600">Cargando clientes...</div>
            ) : customers.length === 0 ? (
              <div className="p-6 text-center text-sm text-stone-600">
                No se encontraron clientes.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-stone-200 bg-stone-50 text-xs font-semibold text-ink uppercase">
                      <th className="px-4 py-3">Nombre</th>
                      <th className="px-4 py-3">Teléfono</th>
                      <th className="px-4 py-3">Red social</th>
                      <th className="px-4 py-3 text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200">
                    {customers.map((customer) => (
                      <tr key={customer.id} className="hover:bg-amber-50/30">
                        <td className="px-4 py-3 font-medium text-ink">{customer.name}</td>
                        <td className="px-4 py-3 font-mono text-xs text-stone-700">
                          {customer.phone}
                        </td>
                        <td className="px-4 py-3 text-stone-600">
                          {customer.socialMediaProfile || '-'}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleViewDetail(customer.id)}
                            disabled={loadingDetail}
                            className="cursor-pointer rounded-lg border border-brand bg-white px-2.5 py-1 text-xs font-medium text-ink hover:bg-amber-50"
                          >
                            Ver detalle
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {selectedCustomer && (
            <div className="rounded-xl border border-brand bg-white p-4 shadow-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold text-ink">
                    Detalle del cliente: {selectedCustomer.name}
                  </h3>
                  <p className="mt-1 text-sm text-stone-700">Teléfono: {selectedCustomer.phone}</p>
                  <p className="text-sm text-stone-700">
                    Red social: {selectedCustomer.socialMediaProfile || 'No registrada'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCustomer(null);
                    setCustomerSales([]);
                  }}
                  className="cursor-pointer rounded-lg border border-brand bg-white px-2.5 py-1 text-xs font-medium text-ink hover:bg-amber-50"
                >
                  Cerrar
                </button>
              </div>
              {customerSales.length === 0 ? (
                <p className="mt-3 rounded-lg bg-stone-50 p-2.5 text-xs text-stone-600">
                  Este cliente aún no tiene ventas ni apartados registrados.
                </p>
              ) : (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-stone-200 bg-stone-50 font-semibold text-ink uppercase">
                        <th className="px-3 py-2">Folio</th>
                        <th className="px-3 py-2">Tipo</th>
                        <th className="px-3 py-2">Estado</th>
                        <th className="px-3 py-2">Total</th>
                        <th className="px-3 py-2">Saldo</th>
                        <th className="px-3 py-2">Vencimiento</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-200">
                      {customerSales.map((sale) => (
                        <tr key={sale.id} className="hover:bg-amber-50/30">
                          <td className="px-3 py-2 font-mono font-semibold text-ink">
                            <Link to={`/ticket/${sale.id}`} className="hover:underline">
                              {sale.folio}
                            </Link>
                          </td>
                          <td className="px-3 py-2 capitalize text-stone-700">{sale.type}</td>
                          <td className="px-3 py-2 capitalize text-stone-700">{sale.status}</td>
                          <td className="px-3 py-2 font-medium text-ink">
                            {formatCurrency(sale.total)}
                          </td>
                          <td className="px-3 py-2 font-semibold text-ink">
                            {formatCurrency(sale.balance)}
                          </td>
                          <td className="px-3 py-2 text-stone-600">
                            {sale.dueDate
                              ? `${formatDate(sale.dueDate)}${
                                  sale.balance > 0 && sale.daysLeft !== null
                                    ? sale.daysLeft < 0
                                      ? ' (Vencido)'
                                      : ` (${sale.daysLeft}d)`
                                    : ''
                                }`
                              : '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
