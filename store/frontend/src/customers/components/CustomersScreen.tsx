import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Badge, Button, Input } from '../../components/atoms';
import { ActionPanel, Card, EmptyState, FormField, SearchBar } from '../../components/molecules';
import { DataTable, PageHeader, type DataTableColumn } from '../../components/organisms';
import { PageTemplate, SplitFormTemplate } from '../../components/templates';
import { extractApiError } from '../../conf/axios';
import { listSales } from '../../sales/services/sales.service';
import type { SaleDto } from '../../sales/types/Sale';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { createCustomer, getCustomerById, listCustomers } from '../services/customers.service';
import type { Customer } from '../types/Customer';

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

  const handleResetSearch = () => {
    setSearchTerm('');
    void loadCustomers();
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

  const customerColumns: Array<DataTableColumn<Customer>> = [
    {
      key: 'name',
      header: 'Nombre',
      cellClassName: 'font-medium text-ink',
      render: (c) => c.name,
    },
    {
      key: 'phone',
      header: 'Teléfono',
      cellClassName: 'font-mono text-xs text-ink-secondary',
      render: (c) => c.phone,
    },
    {
      key: 'socialMediaProfile',
      header: 'Red social',
      cellClassName: 'text-ink-secondary',
      render: (c) => c.socialMediaProfile || '-',
    },
    {
      key: 'action',
      header: 'Acción',
      align: 'right',
      render: (c) => (
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={loadingDetail}
          onClick={() => void handleViewDetail(c.id)}
        >
          Ver detalle
        </Button>
      ),
    },
  ];

  const saleColumns: Array<DataTableColumn<SaleDto>> = [
    {
      key: 'folio',
      header: 'Folio',
      cellClassName: 'font-mono font-semibold text-ink',
      render: (sale) => (
        <Link to={`/ticket/${sale.id}`} className="text-ink hover:underline">
          {sale.folio}
        </Link>
      ),
    },
    {
      key: 'type',
      header: 'Tipo',
      cellClassName: 'capitalize text-ink-secondary',
      render: (sale) => sale.type,
    },
    {
      key: 'status',
      header: 'Estado',
      render: (sale) => (
        <Badge
          variant={
            sale.status === 'pagada' || sale.status === 'entregada'
              ? 'success'
              : sale.status === 'enviada'
                ? 'info'
                : sale.status === 'vencida'
                  ? 'danger'
                  : 'warning'
          }
        >
          <span className="capitalize">{sale.status}</span>
        </Badge>
      ),
    },
    {
      key: 'total',
      header: 'Total',
      cellClassName: 'font-medium text-ink',
      render: (sale) => formatCurrency(sale.total),
    },
    {
      key: 'balance',
      header: 'Saldo',
      cellClassName: 'font-semibold text-ink',
      render: (sale) => formatCurrency(sale.balance),
    },
    {
      key: 'dueDate',
      header: 'Vencimiento',
      cellClassName: 'text-ink-secondary',
      render: (sale) =>
        sale.dueDate
          ? `${formatDate(sale.dueDate)}${
              sale.balance > 0 && sale.daysLeft !== null
                ? sale.daysLeft < 0
                  ? ' (Vencido)'
                  : ` (${sale.daysLeft}d)`
                : ''
            }`
          : '-',
    },
  ];

  return (
    <PageTemplate>
      <PageHeader
        title="Clientes"
        subtitle="Registra nuevos clientes y consulta su directorio por nombre o teléfono."
      />

      <SplitFormTemplate
        sidebar={
          <Card padding="md">
            <form onSubmit={handleCreate} noValidate className="space-y-4">
              <h2 className="text-base font-semibold text-ink">Nuevo cliente</h2>

              {formError && <Alert variant="error" message={formError} />}
              {formSuccess && <Alert variant="success" message={formSuccess} />}

              <FormField id="cust-name" label="Nombre completo" required>
                <Input
                  id="cust-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nombre y Apellido"
                  required
                  minLength={2}
                  maxLength={100}
                />
              </FormField>

              <FormField id="cust-phone" label="Teléfono (10 dígitos)" required>
                <Input
                  id="cust-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="4491234567"
                  required
                  pattern="\d{10}"
                  maxLength={10}
                />
              </FormField>

              <FormField id="cust-social" label="Red social (opcional)">
                <Input
                  id="cust-social"
                  type="text"
                  value={socialMediaProfile}
                  onChange={(e) => setSocialMediaProfile(e.target.value)}
                  placeholder="Ej. @user en Instagram"
                  maxLength={100}
                />
              </FormField>

              <Button type="submit" fullWidth loading={submitting}>
                {submitting ? 'Guardando...' : 'Registrar cliente'}
              </Button>
            </form>
          </Card>
        }
        main={
          <>
            <SearchBar
              value={searchTerm}
              onChange={setSearchTerm}
              onSubmit={handleSearch}
              onReset={handleResetSearch}
              resetLabel="Todos"
              placeholder="Buscar por nombre o teléfono..."
              loading={loadingList}
            />

            {listError && <Alert variant="error" message={listError} />}

            <DataTable
              columns={customerColumns}
              data={customers}
              keyExtractor={(c) => c.id}
              loading={loadingList}
              loadingMessage="Cargando clientes..."
              emptyMessage="No se encontraron clientes."
            />

            {selectedCustomer && (
              <ActionPanel
                title={`Detalle del cliente: ${selectedCustomer.name}`}
                onClose={() => {
                  setSelectedCustomer(null);
                  setCustomerSales([]);
                }}
              >
                <div className="grid grid-cols-1 gap-2 text-sm text-ink-secondary sm:grid-cols-2">
                  <div>
                    Teléfono:{' '}
                    <span className="font-mono font-medium text-ink">{selectedCustomer.phone}</span>
                  </div>
                  <div>
                    Red social:{' '}
                    <span className="font-medium text-ink">
                      {selectedCustomer.socialMediaProfile || 'No registrada'}
                    </span>
                  </div>
                  {selectedCustomer.shippingAddress && (
                    <div className="sm:col-span-2">
                      Última dirección de envío:{' '}
                      <span className="font-medium text-ink">
                        {selectedCustomer.shippingAddress.street}{' '}
                        {selectedCustomer.shippingAddress.number},{' '}
                        {selectedCustomer.shippingAddress.neighborhood},{' '}
                        {selectedCustomer.shippingAddress.city},{' '}
                        {selectedCustomer.shippingAddress.state} CP{' '}
                        {selectedCustomer.shippingAddress.zipCode} (Tel:{' '}
                        {selectedCustomer.shippingAddress.phone})
                      </span>
                    </div>
                  )}
                </div>

                {customerSales.length === 0 ? (
                  <EmptyState
                    message="Este cliente aún no tiene ventas ni apartados registrados."
                    className="rounded-lg bg-surface-subtle p-4"
                  />
                ) : (
                  <DataTable
                    compact
                    columns={saleColumns}
                    data={customerSales}
                    keyExtractor={(sale) => sale.id}
                  />
                )}
              </ActionPanel>
            )}
          </>
        }
      />
    </PageTemplate>
  );
}