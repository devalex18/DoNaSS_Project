import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { extractApiError } from '../../conf/axios';
import { Alert } from '../../components/atoms/Alert';
import { getSaleById } from '../services/sales.service';
import type { SaleDto } from '../types/Sale';

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
  }).format(amount);
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('es-MX', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('es-MX', {
    dateStyle: 'medium',
  });
}

export function TicketScreen() {
  const { id } = useParams<{ id: string }>();
  const saleId = id ? Number(id) : NaN;
  const isValidId = Number.isInteger(saleId) && saleId > 0;

  const [sale, setSale] = useState<SaleDto | null>(null);
  const [loading, setLoading] = useState(isValidId);
  const [error, setError] = useState(isValidId ? '' : 'ID de ticket inválido');

  useEffect(() => {
    if (!isValidId) return;

    let active = true;
    (async () => {
      try {
        const data = await getSaleById(saleId);
        if (active) setSale(data);
      } catch (err) {
        if (active) setError(extractApiError(err).message);
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [isValidId, saleId]);

  if (loading) {
    return (
      <div className="mx-auto max-w-md px-4 py-12 text-center text-sm text-stone-600">
        Cargando ticket...
      </div>
    );
  }

  if (error || !sale) {
    return (
      <div className="mx-auto max-w-md space-y-4 px-4 py-8">
        <Alert variant="error" message={error || 'No se encontró el ticket'} />
        <Link
          to="/"
          className="inline-block rounded-lg border border-brand bg-white px-4 py-2 text-sm font-medium text-ink no-underline hover:bg-amber-50"
        >
          Volver al inicio
        </Link>
      </div>
    );
  }

  const paymentStatusLabels: Record<SaleDto['paymentStatus'], string> = {
    pagada: 'Pagada',
    parcial: 'Pago parcial',
    pendiente: 'Pendiente',
  };

  return (
    <div className="mx-auto max-w-md space-y-4 px-4 py-6">
      <div className="rounded-xl border border-stone-200 bg-white p-6 shadow-xs print:border-none print:p-0 print:shadow-none">
        <div className="border-b border-dashed border-stone-300 pb-4 text-center">
          <h1 className="font-julius text-2xl tracking-wider text-ink">DON NACHO</h1>
          <p className="font-julius text-xs tracking-widest text-stone-500 uppercase">Novedades</p>
          <p className="mt-2 font-mono text-sm font-semibold text-ink">Folio: {sale.folio}</p>
        </div>

        <div className="space-y-1.5 border-b border-dashed border-stone-300 py-3 text-xs text-stone-700">
          <div className="flex justify-between">
            <span>Fecha:</span>
            <span className="font-medium text-ink">{formatDateTime(sale.createdAt)}</span>
          </div>
          <div className="flex justify-between">
            <span>Operación:</span>
            <span className="font-medium text-ink capitalize">{sale.type}</span>
          </div>
          <div className="flex justify-between">
            <span>Estado:</span>
            <span className="font-medium text-ink capitalize">{sale.status}</span>
          </div>
          <div className="flex justify-between">
            <span>Cliente:</span>
            <span className="font-medium text-ink">
              {sale.customer.name} ({sale.customer.phone})
            </span>
          </div>
          <div className="flex justify-between">
            <span>Atendió:</span>
            <span className="font-medium text-ink">{sale.employee.name}</span>
          </div>
          {sale.dueDate && (
            <div className="flex justify-between">
              <span>Fecha límite (apartado):</span>
              <span className="font-semibold text-ink">
                {formatDate(sale.dueDate)}
                {sale.daysLeft !== null && sale.balance > 0
                  ? sale.daysLeft < 0
                    ? ' (Vencido)'
                    : ` (${sale.daysLeft} días restantes)`
                  : ''}
              </span>
            </div>
          )}
          <div className="flex justify-between">
            <span>Envío:</span>
            <span className="font-medium text-ink">{sale.isShipping ? 'Sí (Estafeta)' : 'En tienda'}</span>
          </div>
        </div>

        <div className="border-b border-dashed border-stone-300 py-3">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200 text-stone-500 uppercase">
                <th className="pb-1.5">Prenda</th>
                <th className="pb-1.5 text-center">Cant.</th>
                <th className="pb-1.5 text-right">Subtotal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {sale.items.map((item) => (
                <tr key={item.id}>
                  <td className="py-1.5 pr-2 text-ink">
                    <div className="font-medium">{item.productName}</div>
                    <div className="text-[11px] text-stone-500">
                      {item.size} · {item.color} ({formatCurrency(item.unitPrice)})
                    </div>
                  </td>
                  <td className="py-1.5 text-center text-ink">{item.quantity}</td>
                  <td className="py-1.5 text-right font-medium text-ink">
                    {formatCurrency(item.subtotal)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="space-y-1.5 border-b border-dashed border-stone-300 py-3 text-sm">
          <div className="flex justify-between font-bold text-ink">
            <span>Total:</span>
            <span>{formatCurrency(sale.total)}</span>
          </div>
          <div className="flex justify-between text-xs text-stone-700">
            <span>Pagado:</span>
            <span className="font-medium text-ink">{formatCurrency(sale.paidAmount)}</span>
          </div>
          <div className="flex justify-between text-xs text-stone-700">
            <span>Saldo pendiente:</span>
            <span className="font-semibold text-ink">{formatCurrency(sale.balance)}</span>
          </div>
          <div className="flex justify-between text-xs text-stone-700">
            <span>Estado del pago:</span>
            <span className="font-medium text-ink">{paymentStatusLabels[sale.paymentStatus]}</span>
          </div>
        </div>

        <div className="border-b border-dashed border-stone-300 py-3">
          <p className="mb-1.5 text-xs font-semibold text-ink uppercase">Historial de pagos</p>
          <div className="space-y-1 text-xs text-stone-700">
            {sale.payments.map((p) => (
              <div key={p.id} className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-medium text-ink capitalize">{p.method}</span>
                  {p.reference && <span className="ml-1 font-mono text-[11px]">({p.reference})</span>}
                  <div className="text-[11px] text-stone-500">{formatDateTime(p.paidAt)}</div>
                </div>
                <span className="font-medium text-ink">{formatCurrency(p.amount)}</span>
              </div>
            ))}
          </div>
        </div>

        <p className="pt-3 text-center text-[11px] leading-relaxed text-stone-600">{sale.policy}</p>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row print:hidden">
        <button
          type="button"
          onClick={() => window.print()}
          className="w-full cursor-pointer rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-brand-hover"
        >
          Imprimir / Guardar PDF
        </button>
        <Link
          to="/venta-nueva"
          className="w-full rounded-lg border border-brand bg-white px-4 py-2.5 text-center text-sm font-medium text-ink no-underline transition-colors hover:bg-amber-50"
        >
          Nueva venta
        </Link>
        {sale.type === 'apartado' && (
          <Link
            to="/apartados"
            className="w-full rounded-lg border border-brand bg-white px-4 py-2.5 text-center text-sm font-medium text-ink no-underline transition-colors hover:bg-amber-50"
          >
            Ver apartados
          </Link>
        )}
        <Link
          to="/"
          className="w-full rounded-lg border border-stone-300 bg-white px-4 py-2.5 text-center text-sm font-medium text-ink no-underline transition-colors hover:bg-stone-100 sm:w-auto"
        >
          Inicio
        </Link>
      </div>
    </div>
  );
}
