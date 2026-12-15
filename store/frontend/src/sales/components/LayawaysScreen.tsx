import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Plus, Printer, Search } from 'lucide-react';
import {
  Alert,
  Badge,
  Button,
  ButtonLink,
  Input,
  Select,
  type BadgeVariant,
} from '../../components/atoms';
import {
  ActionPanel,
  Card,
  FilterPills,
  FormField,
  type FilterOption,
} from '../../components/molecules';
import { DataTable, PageHeader, TicketCard, type DataTableColumn } from '../../components/organisms';
import { PageTemplate } from '../../components/templates';
import { extractApiError } from '../../conf/axios';
import { formatCurrency, formatDate, formatDateTime } from '../../utils/formatters';
import { addSalePayment, deliverLayaway, listSales } from '../services/sales.service';
import type { PaymentMethod, SaleDto, SalePaymentDto } from '../types/Sale';

type StatusFilter = 'todos' | 'apartado' | 'pagada' | 'entregada' | 'vencida';

interface PaymentReceipt {
  sale: SaleDto;
  payment: SalePaymentDto;
}

const STATUS_BADGES: Record<string, { label: string; variant: BadgeVariant }> = {
  apartado: { label: 'Apartado (con saldo)', variant: 'warning' },
  pagada: { label: 'Pagado - listo para entregar', variant: 'success' },
  entregada: { label: 'Entregado', variant: 'neutral' },
  vencida: { label: 'Vencido', variant: 'danger' },
};

const FILTER_OPTIONS: Array<FilterOption<StatusFilter>> = [
  { key: 'todos', label: 'Todos' },
  { key: 'apartado', label: 'Con saldo' },
  { key: 'pagada', label: 'Liquidados' },
  { key: 'entregada', label: 'Entregados' },
  { key: 'vencida', label: 'Vencidos' },
];

function isLayawayExpired(sale: SaleDto): boolean {
  return (
    sale.status === 'vencida' ||
    (sale.status === 'apartado' && sale.daysLeft !== null && sale.daysLeft < 0)
  );
}

function formatDaysLeftLabel(sale: SaleDto): string {
  if (sale.status === 'entregada') return 'Entregado';
  if (sale.status === 'pagada' || sale.balance <= 0) return 'Liquidado';
  if (isLayawayExpired(sale)) return 'Vencido';
  if (sale.daysLeft === null) return '-';
  if (sale.daysLeft === 0) return 'Vence hoy';
  if (sale.daysLeft === 1) return '1 día restante';
  return `${sale.daysLeft} días restantes`;
}

export function LayawaysScreen() {
  const [layaways, setLayaways] = useState<SaleDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('todos');

  const [activeLayaway, setActiveLayaway] = useState<SaleDto | null>(null);
  const [method, setMethod] = useState<PaymentMethod>('efectivo');
  const [amountInput, setAmountInput] = useState('');
  const [reference, setReference] = useState('');
  const [submittingId, setSubmittingId] = useState<number | null>(null);

  const [receipt, setReceipt] = useState<PaymentReceipt | null>(null);

  const loadLayaways = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await listSales({ type: 'apartado' });
      setLayaways(data);
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await listSales({ type: 'apartado' });
        if (active) setLayaways(data);
      } catch (err) {
        if (active) setError(extractApiError(err).message);
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const filteredLayaways = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return layaways.filter((sale) => {
      const expired = isLayawayExpired(sale);
      if (statusFilter === 'vencida' && !expired) return false;
      if (statusFilter === 'apartado' && (sale.status !== 'apartado' || expired)) return false;
      if (statusFilter === 'pagada' && sale.status !== 'pagada') return false;
      if (statusFilter === 'entregada' && sale.status !== 'entregada') return false;

      if (!q) return true;
      return (
        sale.folio.toLowerCase().includes(q) ||
        sale.customer.name.toLowerCase().includes(q) ||
        sale.customer.phone.includes(q)
      );
    });
  }, [layaways, searchTerm, statusFilter]);

  const openPaymentPanel = (sale: SaleDto) => {
    setActiveLayaway(sale);
    setMethod('efectivo');
    setAmountInput(String(sale.balance));
    setReference('');
    setError('');
    setSuccessMessage('');
  };

  const handleRegisterPayment = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!activeLayaway) return;

    const amount = Number(amountInput);
    if (!Number.isFinite(amount) || amount <= 0) {
      setError('Ingresa un monto de abono mayor a 0.');
      return;
    }
    if (amount > activeLayaway.balance + 0.001) {
      setError('El abono no puede exceder el saldo pendiente.');
      return;
    }
    if (method === 'transferencia' && !reference.trim()) {
      setError('El número de referencia es obligatorio en transferencias.');
      return;
    }

    setSubmittingId(activeLayaway.id);
    setError('');
    setSuccessMessage('');

    try {
      const updated = await addSalePayment(activeLayaway.id, {
        method,
        amount,
        reference: method === 'transferencia' ? reference.trim() : null,
      });

      const lastPayment = updated.payments[updated.payments.length - 1];
      setActiveLayaway(null);
      if (lastPayment) {
        setReceipt({ sale: updated, payment: lastPayment });
      }
      setSuccessMessage(
        updated.balance <= 0
          ? `Apartado ${updated.folio} liquidado. Ya puedes marcarlo como entregado.`
          : `Abono registrado en ${updated.folio}. Nuevo saldo: ${formatCurrency(updated.balance)}.`
      );
      await loadLayaways();
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setSubmittingId(null);
    }
  };

  const handleDeliver = async (sale: SaleDto) => {
    setSubmittingId(sale.id);
    setError('');
    setSuccessMessage('');

    try {
      const updated = await deliverLayaway(sale.id);
      setSuccessMessage(
        `Apartado ${updated.folio} marcado como entregado y descontado de inventario.`
      );
      if (receipt?.sale.id === updated.id) {
        setReceipt({ ...receipt, sale: updated });
      }
      await loadLayaways();
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setSubmittingId(null);
    }
  };

  const columns: Array<DataTableColumn<SaleDto>> = [
    {
      key: 'folio',
      header: 'Folio',
      cellClassName: 'font-mono text-xs font-semibold text-ink',
      render: (sale) => sale.folio,
    },
    {
      key: 'customer',
      header: 'Cliente',
      render: (sale) => (
        <div>
          <div className="font-medium text-ink">{sale.customer.name}</div>
          <div className="font-mono text-xs text-ink-muted">{sale.customer.phone}</div>
        </div>
      ),
    },
    {
      key: 'total',
      header: 'Total / Pagado',
      cellClassName: 'text-xs text-ink-secondary',
      render: (sale) => (
        <div>
          <div className="font-semibold text-ink">{formatCurrency(sale.total)}</div>
          <div>Pagado: {formatCurrency(sale.paidAmount)}</div>
        </div>
      ),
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
      cellClassName: 'text-xs text-ink-secondary',
      render: (sale) => (
        <div>
          <div>{sale.dueDate ? formatDate(sale.dueDate) : '-'}</div>
          <div className="text-ink-muted">{formatDaysLeftLabel(sale)}</div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Estado',
      render: (sale) => {
        const expired = isLayawayExpired(sale);
        const badgeKey = expired ? 'vencida' : sale.status;
        const badge = STATUS_BADGES[badgeKey] ?? {
          label: sale.status,
          variant: 'neutral' as BadgeVariant,
        };
        return <Badge variant={badge.variant}>{badge.label}</Badge>;
      },
    },
    {
      key: 'actions',
      header: 'Acciones',
      align: 'right',
      render: (sale) => {
        const expired = isLayawayExpired(sale);
        return (
          <div className="flex flex-wrap justify-end gap-1.5">
            {sale.status === 'apartado' && !expired && (
              <Button
                type="button"
                size="sm"
                disabled={submittingId === sale.id}
                onClick={() => openPaymentPanel(sale)}
              >
                Registrar abono
              </Button>
            )}
            {sale.status === 'pagada' && (
              <Button
                type="button"
                variant="success"
                size="sm"
                loading={submittingId === sale.id}
                onClick={() => void handleDeliver(sale)}
              >
                {submittingId === sale.id ? 'Entregando...' : 'Marcar entregado'}
              </Button>
            )}
            <ButtonLink to={`/ticket/${sale.id}`} variant="outline" size="sm">
              Ticket
            </ButtonLink>
          </div>
        );
      },
    },
  ];

  return (
    <PageTemplate>
      <PageHeader
        className="print:hidden"
        title="Apartados y abonos"
        subtitle="Registra abonos, consulta saldos pendientes, vencimientos y entrega prendas liquidadas."
        action={
          <ButtonLink to="/venta-nueva" leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}>
            Nuevo apartado
          </ButtonLink>
        }
      />

      {error && (
        <div className="print:hidden">
          <Alert variant="error" message={error} />
        </div>
      )}
      {successMessage && (
        <div className="print:hidden">
          <Alert variant="success" message={successMessage} />
        </div>
      )}

      {receipt && (
        <TicketCard
          title="DON NACHO - RECIBO DE ABONO"
          folio={`Folio: ${receipt.sale.folio}`}
          onClose={() => setReceipt(null)}
          closeLabel="Cerrar recibo"
          actions={
            <>
              <Button
                type="button"
                size="sm"
                onClick={() => window.print()}
                leftIcon={<Printer className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                Imprimir recibo
              </Button>
              <ButtonLink to={`/ticket/${receipt.sale.id}`} variant="outline" size="sm">
                Ver ticket completo
              </ButtonLink>
            </>
          }
        >
          <div className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
            <div>
              <span className="text-ink-muted">Cliente: </span>
              <span className="font-medium text-ink">
                {receipt.sale.customer.name} ({receipt.sale.customer.phone})
              </span>
            </div>
            <div>
              <span className="text-ink-muted">Fecha del abono: </span>
              <span className="font-medium text-ink">
                {formatDateTime(receipt.payment.paidAt)}
              </span>
            </div>
            <div>
              <span className="text-ink-muted">Monto abonado: </span>
              <span className="font-bold text-ink">{formatCurrency(receipt.payment.amount)}</span>
            </div>
            <div>
              <span className="text-ink-muted">Método: </span>
              <span className="font-medium text-ink capitalize">
                {receipt.payment.method}
                {receipt.payment.reference ? ` (Ref: ${receipt.payment.reference})` : ''}
              </span>
            </div>
            <div>
              <span className="text-ink-muted">Nuevo saldo pendiente: </span>
              <span className="font-bold text-ink">{formatCurrency(receipt.sale.balance)}</span>
            </div>
            <div>
              <span className="text-ink-muted">Vigencia: </span>
              <span className="font-medium text-ink">
                {formatDaysLeftLabel(receipt.sale)}
                {receipt.sale.dueDate ? ` (${formatDate(receipt.sale.dueDate)})` : ''}
              </span>
            </div>
          </div>
        </TicketCard>
      )}

      {activeLayaway && (
        <ActionPanel
          className="print:hidden"
          title={`Registrar abono: ${activeLayaway.folio} - ${activeLayaway.customer.name}`}
          subtitle={`Saldo pendiente actual: ${formatCurrency(activeLayaway.balance)}${
            activeLayaway.dueDate
              ? ` | Vence el ${formatDate(activeLayaway.dueDate)} (${formatDaysLeftLabel(activeLayaway)})`
              : ''
          }`}
          onClose={() => setActiveLayaway(null)}
          closeLabel="Cancelar"
        >
          <form onSubmit={handleRegisterPayment} noValidate className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <FormField id="payment-method" label="Método de pago" required>
                <Select
                  id="payment-method"
                  value={method}
                  onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                >
                  <option value="efectivo">Efectivo</option>
                  <option value="transferencia">Transferencia</option>
                </Select>
              </FormField>

              <FormField id="payment-amount" label="Monto a abonar (MXN)" required>
                <Input
                  id="payment-amount"
                  type="number"
                  min="0.01"
                  max={activeLayaway.balance}
                  step="0.01"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                />
              </FormField>

              <FormField
                id="payment-reference"
                label={`Número de referencia ${method === 'transferencia' ? '' : '(solo transferencia)'}`}
                required={method === 'transferencia'}
              >
                <Input
                  id="payment-reference"
                  type="text"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  disabled={method !== 'transferencia'}
                  placeholder="Ej. TRF-482910"
                  maxLength={100}
                />
              </FormField>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button type="submit" loading={submittingId === activeLayaway.id}>
                {submittingId === activeLayaway.id ? 'Guardando...' : 'Confirmar abono'}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={submittingId === activeLayaway.id}
                onClick={() => setActiveLayaway(null)}
              >
                Cancelar
              </Button>
            </div>
          </form>
        </ActionPanel>
      )}

      <Card padding="md" className="print:hidden">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <Input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por folio, cliente o teléfono..."
              className="pl-9"
            />
          </div>

          <FilterPills<StatusFilter> options={FILTER_OPTIONS} value={statusFilter} onChange={setStatusFilter} />
        </div>
      </Card>

      <DataTable
        className="print:hidden"
        columns={columns}
        data={filteredLayaways}
        keyExtractor={(sale) => sale.id}
        loading={loading}
        loadingMessage="Cargando apartados..."
        emptyMessage="No se encontraron apartados con los filtros actuales."
      />
    </PageTemplate>
  );
}
