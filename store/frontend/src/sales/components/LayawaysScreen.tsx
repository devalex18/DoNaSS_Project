import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { extractApiError } from '../../conf/axios';
import { Alert } from '../../components/atoms/Alert';
import { addSalePayment, deliverLayaway, listSales } from '../services/sales.service';
import type { PaymentMethod, SaleDto, SalePaymentDto } from '../types/Sale';

type StatusFilter = 'todos' | 'apartado' | 'pagada' | 'entregada' | 'vencida';

interface PaymentReceipt {
  sale: SaleDto;
  payment: SalePaymentDto;
}

const STATUS_BADGES: Record<string, { label: string; className: string }> = {
  apartado: { label: 'Apartado (con saldo)', className: 'bg-amber-100 text-amber-900' },
  pagada: { label: 'Pagado - listo para entregar', className: 'bg-emerald-100 text-emerald-800' },
  entregada: { label: 'Entregado', className: 'bg-stone-200 text-stone-700' },
  vencida: { label: 'Vencido', className: 'bg-red-100 text-red-800' },
};

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
  }).format(amount);
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('es-MX', { dateStyle: 'medium' });
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' });
}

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

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <h1 className="text-2xl font-bold text-ink">Apartados y abonos</h1>
          <p className="mt-1 text-sm text-stone-600">
            Registra abonos, consulta saldos pendientes, vencimientos y entrega prendas liquidadas.
          </p>
        </div>

        <Link
          to="/venta-nueva"
          className="rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-ink no-underline transition-colors hover:bg-brand-hover"
        >
          + Nuevo apartado
        </Link>
      </div>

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
        <div className="rounded-xl border border-brand bg-white p-5 shadow-xs print:border-none print:shadow-none">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-dashed border-stone-300 pb-3">
            <div>
              <h2 className="font-julius text-lg text-ink">DON NACHO - RECIBO DE ABONO</h2>
              <p className="font-mono text-xs text-stone-600">Folio: {receipt.sale.folio}</p>
            </div>
            <button
              type="button"
              onClick={() => setReceipt(null)}
              className="cursor-pointer rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-medium text-ink hover:bg-stone-50 print:hidden"
            >
              Cerrar recibo
            </button>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
            <div>
              <span className="text-stone-500">Cliente: </span>
              <span className="font-medium text-ink">
                {receipt.sale.customer.name} ({receipt.sale.customer.phone})
              </span>
            </div>
            <div>
              <span className="text-stone-500">Fecha del abono: </span>
              <span className="font-medium text-ink">{formatDateTime(receipt.payment.paidAt)}</span>
            </div>
            <div>
              <span className="text-stone-500">Monto abonado: </span>
              <span className="font-bold text-ink">{formatCurrency(receipt.payment.amount)}</span>
            </div>
            <div>
              <span className="text-stone-500">Método: </span>
              <span className="font-medium text-ink capitalize">
                {receipt.payment.method}
                {receipt.payment.reference ? ` (Ref: ${receipt.payment.reference})` : ''}
              </span>
            </div>
            <div>
              <span className="text-stone-500">Nuevo saldo pendiente: </span>
              <span className="font-bold text-ink">{formatCurrency(receipt.sale.balance)}</span>
            </div>
            <div>
              <span className="text-stone-500">Vigencia: </span>
              <span className="font-medium text-ink">
                {formatDaysLeftLabel(receipt.sale)}
                {receipt.sale.dueDate ? ` (${formatDate(receipt.sale.dueDate)})` : ''}
              </span>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2 print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="cursor-pointer rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-ink hover:bg-brand-hover"
            >
              Imprimir recibo
            </button>
            <Link
              to={`/ticket/${receipt.sale.id}`}
              className="rounded-lg border border-brand bg-white px-4 py-2 text-xs font-medium text-ink no-underline hover:bg-amber-50"
            >
              Ver ticket completo
            </Link>
          </div>
        </div>
      )}

      {activeLayaway && (
        <form
          onSubmit={handleRegisterPayment}
          noValidate
          className="rounded-xl border border-brand bg-amber-50/30 p-4 shadow-xs print:hidden"
        >
          <div className="space-y-3">
            <div>
              <h2 className="text-base font-semibold text-ink">
                Registrar abono: {activeLayaway.folio} - {activeLayaway.customer.name}
              </h2>
              <p className="mt-1 text-xs text-stone-600">
                Saldo pendiente actual:{' '}
                <strong className="text-ink">{formatCurrency(activeLayaway.balance)}</strong>
                {activeLayaway.dueDate
                  ? ` | Vence el ${formatDate(activeLayaway.dueDate)} (${formatDaysLeftLabel(activeLayaway)})`
                  : ''}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="payment-method"
                  className="mb-1 block text-xs font-medium text-ink"
                >
                  Método de pago *
                </label>
                <select
                  id="payment-method"
                  value={method}
                  onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                  className="w-full rounded-lg border border-brand bg-white px-3 py-2 text-sm text-ink focus:ring-2 focus:ring-brand/30 focus:outline-none"
                >
                  <option value="efectivo">Efectivo</option>
                  <option value="transferencia">Transferencia</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="payment-amount"
                  className="mb-1 block text-xs font-medium text-ink"
                >
                  Monto a abonar (MXN) *
                </label>
                <input
                  id="payment-amount"
                  type="number"
                  min="0.01"
                  max={activeLayaway.balance}
                  step="0.01"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  className="w-full rounded-lg border border-brand bg-white px-3 py-2 text-sm text-ink focus:ring-2 focus:ring-brand/30 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="payment-reference"
                  className="mb-1 block text-xs font-medium text-ink"
                >
                  Número de referencia {method === 'transferencia' ? '*' : '(solo transferencia)'}
                </label>
                <input
                  id="payment-reference"
                  type="text"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  disabled={method !== 'transferencia'}
                  placeholder="Ej. TRF-482910"
                  maxLength={100}
                  className="w-full rounded-lg border border-brand bg-white px-3 py-2 text-sm text-ink focus:ring-2 focus:ring-brand/30 focus:outline-none disabled:bg-stone-100 disabled:text-stone-400"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={submittingId === activeLayaway.id}
                className="cursor-pointer rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-ink transition-colors hover:bg-brand-hover disabled:opacity-60"
              >
                {submittingId === activeLayaway.id ? 'Guardando...' : 'Confirmar abono'}
              </button>
              <button
                type="button"
                disabled={submittingId === activeLayaway.id}
                onClick={() => setActiveLayaway(null)}
                className="cursor-pointer rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-ink hover:bg-stone-50 disabled:opacity-60"
              >
                Cancelar
              </button>
            </div>
          </div>
        </form>
      )}

      <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs print:hidden">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar por folio, cliente o teléfono..."
            className="w-full rounded-lg border border-brand bg-white px-3 py-2 text-sm text-ink focus:ring-2 focus:ring-brand/30 focus:outline-none sm:max-w-xs"
          />

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['todos', 'Todos'],
                ['apartado', 'Con saldo'],
                ['pagada', 'Liquidados'],
                ['entregada', 'Entregados'],
                ['vencida', 'Vencidos'],
              ] as Array<[StatusFilter, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  statusFilter === key
                    ? 'bg-ink text-white'
                    : 'border border-stone-200 bg-white text-ink hover:bg-amber-50'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-stone-200 bg-white shadow-xs print:hidden">
        {loading ? (
          <div className="p-6 text-center text-sm text-stone-600">Cargando apartados...</div>
        ) : filteredLayaways.length === 0 ? (
          <div className="p-6 text-center text-sm text-stone-600">
            No se encontraron apartados con los filtros actuales.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-stone-200 bg-stone-50 text-xs font-semibold text-ink uppercase">
                  <th className="px-4 py-3">Folio</th>
                  <th className="px-4 py-3">Cliente</th>
                  <th className="px-4 py-3">Total / Pagado</th>
                  <th className="px-4 py-3">Saldo</th>
                  <th className="px-4 py-3">Vencimiento</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200">
                {filteredLayaways.map((sale) => {
                  const expired = isLayawayExpired(sale);
                  const badgeKey = expired ? 'vencida' : sale.status;
                  const badge = STATUS_BADGES[badgeKey] ?? {
                    label: sale.status,
                    className: 'bg-stone-100 text-stone-700',
                  };

                  return (
                    <tr key={sale.id} className="hover:bg-amber-50/30">
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-ink">
                        {sale.folio}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-ink">{sale.customer.name}</div>
                        <div className="font-mono text-xs text-stone-500">
                          {sale.customer.phone}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-stone-700">
                        <div className="font-semibold text-ink">{formatCurrency(sale.total)}</div>
                        <div>Pagado: {formatCurrency(sale.paidAmount)}</div>
                      </td>
                      <td className="px-4 py-3 font-semibold text-ink">
                        {formatCurrency(sale.balance)}
                      </td>
                      <td className="px-4 py-3 text-xs text-stone-700">
                        {sale.dueDate ? formatDate(sale.dueDate) : '-'}
                        <div className="text-[11px] text-stone-500">
                          {formatDaysLeftLabel(sale)}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-1.5">
                          {sale.status === 'apartado' && !expired && (
                            <button
                              type="button"
                              disabled={submittingId === sale.id}
                              onClick={() => openPaymentPanel(sale)}
                              className="cursor-pointer rounded-lg bg-brand px-2.5 py-1 text-xs font-semibold text-ink hover:bg-brand-hover disabled:opacity-50"
                            >
                              Registrar abono
                            </button>
                          )}
                          {sale.status === 'pagada' && (
                            <button
                              type="button"
                              disabled={submittingId === sale.id}
                              onClick={() => handleDeliver(sale)}
                              className="cursor-pointer rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-50 disabled:opacity-50"
                            >
                              {submittingId === sale.id ? 'Entregando...' : 'Marcar entregado'}
                            </button>
                          )}
                          <Link
                            to={`/ticket/${sale.id}`}
                            className="inline-block rounded-lg border border-brand bg-white px-2.5 py-1 text-xs font-medium text-ink no-underline hover:bg-amber-50"
                          >
                            Ticket
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
