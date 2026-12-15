import { useEffect, useState } from 'react';
import { Printer } from 'lucide-react';
import { useParams } from 'react-router-dom';
import {
  Alert,
  Badge,
  Button,
  ButtonLink,
  Divider,
  Spinner,
} from '../../components/atoms';
import { TicketCard } from '../../components/organisms';
import { PageTemplate } from '../../components/templates';
import { extractApiError } from '../../conf/axios';
import { formatCurrency, formatDate, formatDateTime } from '../../utils/formatters';
import { getSaleById } from '../services/sales.service';
import type { SaleDto } from '../types/Sale';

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
      <PageTemplate maxWidth="sm" className="flex justify-center py-12">
        <Spinner size="md" label="Cargando ticket..." />
      </PageTemplate>
    );
  }

  if (error || !sale) {
    return (
      <PageTemplate maxWidth="sm">
        <Alert variant="error" message={error || 'No se encontró el ticket'} />
        <ButtonLink to="/" variant="outline">
          Volver al inicio
        </ButtonLink>
      </PageTemplate>
    );
  }

  const paymentStatusLabels: Record<SaleDto['paymentStatus'], string> = {
    pagada: 'Pagada',
    parcial: 'Pago parcial',
    pendiente: 'Pendiente',
  };

  return (
    <PageTemplate maxWidth="sm">
      <TicketCard
        title="DON NACHO"
        subtitle="Novedades"
        folio={`Folio: ${sale.folio}`}
        centeredHeader
        policy={sale.policy}
      >
        <div className="space-y-1.5 text-xs text-ink-secondary">
          <div className="flex justify-between gap-2">
            <span>Fecha:</span>
            <span className="font-medium text-ink">{formatDateTime(sale.createdAt)}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span>Operación:</span>
            <span className="font-medium text-ink capitalize">{sale.type}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span>Estado:</span>
            <Badge
              variant={
                sale.status === 'pagada' || sale.status === 'entregada'
                  ? 'success'
                  : sale.status === 'vencida'
                    ? 'danger'
                    : 'warning'
              }
            >
              <span className="capitalize">{sale.status}</span>
            </Badge>
          </div>
          <div className="flex justify-between gap-2">
            <span>Cliente:</span>
            <span className="text-right font-medium text-ink">
              {sale.customer.name} ({sale.customer.phone})
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span>Atendió:</span>
            <span className="font-medium text-ink">{sale.employee.name}</span>
          </div>
          {sale.dueDate && (
            <div className="flex justify-between gap-2">
              <span>Fecha límite (apartado):</span>
              <span className="text-right font-semibold text-ink">
                {formatDate(sale.dueDate)}
                {sale.daysLeft !== null && sale.balance > 0
                  ? sale.daysLeft < 0
                    ? ' (Vencido)'
                    : ` (${sale.daysLeft} días restantes)`
                  : ''}
              </span>
            </div>
          )}
        </div>

        <Divider variant="dashed" />

        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-border text-ink-muted uppercase">
              <th className="pb-1.5">Prenda</th>
              <th className="pb-1.5 text-center">Cant.</th>
              <th className="pb-1.5 text-right">Subtotal</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {sale.items.map((item) => (
              <tr key={item.id}>
                <td className="py-1.5 pr-2 text-ink">
                  <div className="font-medium">{item.productName}</div>
                  <div className="text-xs text-ink-muted">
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

        <Divider variant="dashed" />

        <div className="space-y-1.5 text-sm">
          <div className="flex justify-between font-bold text-ink">
            <span>Total:</span>
            <span>{formatCurrency(sale.total)}</span>
          </div>
          <div className="flex justify-between text-xs text-ink-secondary">
            <span>Pagado:</span>
            <span className="font-medium text-ink">{formatCurrency(sale.paidAmount)}</span>
          </div>
          <div className="flex justify-between text-xs text-ink-secondary">
            <span>Saldo pendiente:</span>
            <span className="font-semibold text-ink">{formatCurrency(sale.balance)}</span>
          </div>
          <div className="flex justify-between text-xs text-ink-secondary">
            <span>Estado del pago:</span>
            <span className="font-medium text-ink">{paymentStatusLabels[sale.paymentStatus]}</span>
          </div>
        </div>

        <Divider variant="dashed" />

        <div>
          <p className="mb-1.5 text-xs font-semibold text-ink uppercase">Historial de pagos</p>
          <div className="space-y-1.5 text-xs text-ink-secondary">
            {sale.payments.map((p) => (
              <div key={p.id} className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-medium text-ink capitalize">{p.method}</span>
                  {p.reference && <span className="ml-1 font-mono">({p.reference})</span>}
                  <div className="text-xs text-ink-muted">{formatDateTime(p.paidAt)}</div>
                </div>
                <span className="font-medium text-ink">{formatCurrency(p.amount)}</span>
              </div>
            ))}
          </div>
        </div>
      </TicketCard>

      <div className="flex flex-col gap-2 sm:flex-row print:hidden">
        <Button
          type="button"
          fullWidth
          onClick={() => window.print()}
          leftIcon={<Printer className="h-4 w-4" aria-hidden="true" />}
        >
          Imprimir / Guardar PDF
        </Button>
        <ButtonLink to="/venta-nueva" variant="outline" fullWidth>
          Nueva venta
        </ButtonLink>
        {sale.type === 'apartado' && (
          <ButtonLink to="/apartados" variant="outline" fullWidth>
            Ver apartados
          </ButtonLink>
        )}
        <ButtonLink to="/" variant="outline" className="w-full sm:w-auto">
          Inicio
        </ButtonLink>
      </div>
    </PageTemplate>
  );
}
