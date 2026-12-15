import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Printer, Search } from 'lucide-react';
import { useAuth } from '../../auth/context/useAuth';
import {
  Alert,
  Badge,
  Button,
  ButtonLink,
  Checkbox,
  Input,
  Select,
} from '../../components/atoms';
import { ActionPanel, Card, FormField } from '../../components/molecules';
import { DataTable, PageHeader, TicketCard, type DataTableColumn } from '../../components/organisms';
import { PageTemplate } from '../../components/templates';
import { extractApiError } from '../../conf/axios';
import { searchProducts } from '../../products/services/products.service';
import type { ProductItem } from '../../products/types/Product';
import type { PaymentMethod } from '../../sales/types/Sale';
import { formatCurrency, formatDate, formatDateTime } from '../../utils/formatters';
import {
  createExchange,
  listExchanges,
  lookupExchangeSales,
} from '../services/exchanges.service';
import type {
  ExchangeDto,
  ExchangeReason,
  LookupSaleForExchangeDto,
} from '../types/Exchange';

interface VariantOption {
  variantId: number;
  productName: string;
  sku: string;
  size: string;
  color: string;
  price: number;
  availableStock: number;
}

export function ExchangesScreen() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'administrador';

  const [lookupQuery, setLookupQuery] = useState('');
  const [searchingSales, setSearchingSales] = useState(false);
  const [matchingSales, setMatchingSales] = useState<LookupSaleForExchangeDto[]>([]);
  const [hasSearchedSales, setHasSearchedSales] = useState(false);

  const [selectedSale, setSelectedSale] = useState<LookupSaleForExchangeDto | null>(null);
  const [returnedVariantId, setReturnedVariantId] = useState<number>(0);
  const [reason, setReason] = useState<ExchangeReason>('normal');
  const [conditionConfirmed, setConditionConfirmed] = useState(false);
  const [defectDescription, setDefectDescription] = useState('');

  const [catalogProducts, setCatalogProducts] = useState<ProductItem[]>([]);
  const [productFilter, setProductFilter] = useState('');
  const [newVariantId, setNewVariantId] = useState<number>(0);

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('efectivo');
  const [reference, setReference] = useState('');

  const [exchanges, setExchanges] = useState<ExchangeDto[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [ticketExchange, setTicketExchange] = useState<ExchangeDto | null>(null);

  const loadExchanges = useCallback(async () => {
    try {
      const data = await listExchanges();
      setExchanges(data);
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [historyData, catalogRes] = await Promise.all([
          listExchanges(),
          searchProducts(),
        ]);
        if (!active) return;
        setExchanges(historyData);
        setCatalogProducts(catalogRes.data);
      } catch (err) {
        if (active) setError(extractApiError(err).message);
      } finally {
        if (active) setLoadingHistory(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const variantOptions = useMemo<VariantOption[]>(() => {
    const q = productFilter.trim().toLowerCase();
    const list: VariantOption[] = [];

    for (const product of catalogProducts) {
      for (const variant of product.variants) {
        if (variant.availableStock <= 0) continue;
        if (q) {
          const text =
            `${product.name} ${product.sku} ${variant.size} ${variant.color}`.toLowerCase();
          if (!text.includes(q)) continue;
        }
        list.push({
          variantId: variant.id,
          productName: product.name,
          sku: product.sku,
          size: variant.size,
          color: variant.color,
          price: product.price,
          availableStock: variant.availableStock,
        });
      }
    }
    return list;
  }, [catalogProducts, productFilter]);

  const returnedItem = useMemo(
    () => selectedSale?.items.find((item) => item.variantId === returnedVariantId) ?? null,
    [selectedSale, returnedVariantId]
  );

  const selectedNewVariant = useMemo(
    () => variantOptions.find((v) => v.variantId === newVariantId) ?? null,
    [variantOptions, newVariantId]
  );

  const difference = useMemo(() => {
    if (!returnedItem || !selectedNewVariant) return null;
    return Math.round((selectedNewVariant.price - returnedItem.unitPrice) * 100) / 100;
  }, [returnedItem, selectedNewVariant]);

  const maxAllowedDays = selectedSale
    ? reason === 'defecto_fabrica'
      ? selectedSale.windowDays.defect
      : selectedSale.windowDays.normal
    : 15;
  const isOutOfWindow = Boolean(selectedSale && selectedSale.daysSinceSale > maxAllowedDays);

  const handleLookupSales = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    setSuccessMessage('');

    if (!lookupQuery.trim()) {
      setError('Ingresa un folio de venta, nombre o teléfono del cliente.');
      return;
    }

    setSearchingSales(true);
    try {
      const results = await lookupExchangeSales(lookupQuery);
      setMatchingSales(results);
      setHasSearchedSales(true);
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setSearchingSales(false);
    }
  };

  const handleSelectSale = (sale: LookupSaleForExchangeDto) => {
    setSelectedSale(sale);
    const firstAvailable = sale.items.find((item) => item.remainingQty > 0);
    setReturnedVariantId(firstAvailable ? firstAvailable.variantId : 0);
    setReason('normal');
    setConditionConfirmed(false);
    setDefectDescription('');
    setNewVariantId(0);
    setPaymentMethod('efectivo');
    setReference('');
    setError('');
    setSuccessMessage('');
  };

  const handleConfirmExchange = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedSale) return;

    setError('');
    setSuccessMessage('');

    if (!returnedItem || returnedItem.remainingQty <= 0) {
      setError('Selecciona una prenda válida del ticket con unidades disponibles para cambio.');
      return;
    }
    if (!selectedNewVariant) {
      setError('Selecciona la prenda nueva del catálogo.');
      return;
    }
    if (difference === null || difference < 0) {
      setError('No se permiten cambios por una prenda de menor precio (sin reembolsos).');
      return;
    }
    if (reason === 'normal' && !conditionConfirmed) {
      setError('Confirma que la prenda está limpia, sin uso/olores y con etiquetas.');
      return;
    }
    if (reason === 'defecto_fabrica' && !defectDescription.trim()) {
      setError('Describe brevemente el defecto de fábrica.');
      return;
    }
    if (difference > 0 && paymentMethod === 'transferencia' && !reference.trim()) {
      setError('El número de referencia es obligatorio en transferencias.');
      return;
    }
    if (isOutOfWindow && !isAdmin) {
      setError(
        `El plazo de cambio (${maxAllowedDays} días) venció. Solo un Administrador puede autorizarlo.`
      );
      return;
    }

    setSubmitting(true);
    try {
      const created = await createExchange({
        saleId: selectedSale.id,
        returnedVariantId: returnedItem.variantId,
        newVariantId: selectedNewVariant.variantId,
        reason,
        conditionConfirmed: reason === 'normal' ? conditionConfirmed : false,
        defectDescription: reason === 'defecto_fabrica' ? defectDescription.trim() : null,
        payment:
          difference > 0
            ? {
                method: paymentMethod,
                reference: paymentMethod === 'transferencia' ? reference.trim() : null,
              }
            : null,
      });

      setTicketExchange(created);
      setSelectedSale(null);
      setSuccessMessage(`Cambio ${created.folio} registrado correctamente.`);

      const [catalogRes] = await Promise.all([searchProducts(), loadExchanges()]);
      setCatalogProducts(catalogRes.data);
      if (lookupQuery.trim()) {
        const refreshed = await lookupExchangeSales(lookupQuery);
        setMatchingSales(refreshed);
      }
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setSubmitting(false);
    }
  };

  const historyColumns: Array<DataTableColumn<ExchangeDto>> = [
    {
      key: 'folio',
      header: 'Folio',
      cellClassName: 'font-mono font-semibold text-ink',
      render: (ex) => (
        <div>
          <div>{ex.folio}</div>
          <div className="font-sans text-xs font-normal text-ink-muted">
            {formatDate(ex.createdAt)}
          </div>
        </div>
      ),
    },
    {
      key: 'sale',
      header: 'Venta / Cliente',
      render: (ex) => (
        <div>
          <div className="font-mono text-ink">{ex.originalSale.folio}</div>
          <div className="text-ink-secondary">{ex.originalSale.customer.name}</div>
        </div>
      ),
    },
    {
      key: 'returnedItem',
      header: 'Devuelta',
      cellClassName: 'text-ink-secondary',
      render: (ex) =>
        `${ex.returnedItem.productName} (${ex.returnedItem.size} · ${ex.returnedItem.color})`,
    },
    {
      key: 'newItem',
      header: 'Nueva',
      cellClassName: 'text-ink-secondary',
      render: (ex) => `${ex.newItem.productName} (${ex.newItem.size} · ${ex.newItem.color})`,
    },
    {
      key: 'reason',
      header: 'Motivo',
      render: (ex) => (
        <Badge variant={ex.reason === 'defecto_fabrica' ? 'warning' : 'neutral'}>
          {ex.reason === 'defecto_fabrica' ? 'Defecto de fábrica' : 'Normal'}
        </Badge>
      ),
    },
    {
      key: 'difference',
      header: 'Diferencia',
      cellClassName: 'font-medium text-ink',
      render: (ex) => formatCurrency(ex.difference),
    },
    {
      key: 'ticket',
      header: 'Ticket',
      align: 'right',
      render: (ex) => (
        <Button type="button" variant="outline" size="sm" onClick={() => setTicketExchange(ex)}>
          Ver ticket
        </Button>
      ),
    },
  ];

  return (
    <PageTemplate>
      <PageHeader
        className="print:hidden"
        title="Cambios de prenda"
        subtitle="Busca el ticket original, valida condiciones o defecto de fábrica y registra el cambio por una prenda de igual o mayor precio."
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

      {ticketExchange && (
        <TicketCard
          title="DON NACHO - TICKET DE CAMBIO"
          folio={`Folio cambio: ${ticketExchange.folio} | Venta original: ${ticketExchange.originalSale.folio}`}
          onClose={() => setTicketExchange(null)}
          closeLabel="Cerrar ticket"
          policy={ticketExchange.policy}
          actions={
            <>
              <Button
                type="button"
                size="sm"
                onClick={() => window.print()}
                leftIcon={<Printer className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                Imprimir / Guardar PDF
              </Button>
              <ButtonLink to={`/ticket/${ticketExchange.originalSale.id}`} variant="outline" size="sm">
                Ver ticket original
              </ButtonLink>
            </>
          }
        >
          <div className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
            <div>
              <span className="text-ink-muted">Cliente: </span>
              <span className="font-medium text-ink">
                {ticketExchange.originalSale.customer.name} (
                {ticketExchange.originalSale.customer.phone})
              </span>
            </div>
            <div>
              <span className="text-ink-muted">Fecha: </span>
              <span className="font-medium text-ink">
                {formatDateTime(ticketExchange.createdAt)}
              </span>
            </div>
            <div>
              <span className="text-ink-muted">Prenda devuelta: </span>
              <span className="font-medium text-ink">
                {ticketExchange.returnedItem.productName} ({ticketExchange.returnedItem.size} ·{' '}
                {ticketExchange.returnedItem.color})
              </span>
            </div>
            <div>
              <span className="text-ink-muted">Prenda nueva: </span>
              <span className="font-medium text-ink">
                {ticketExchange.newItem.productName} ({ticketExchange.newItem.size} ·{' '}
                {ticketExchange.newItem.color})
              </span>
            </div>
            <div>
              <span className="text-ink-muted">Motivo: </span>
              <span className="font-medium text-ink">
                {ticketExchange.reason === 'defecto_fabrica'
                  ? `Defecto de fábrica (${ticketExchange.defectDescription || 'Sin detalle'})`
                  : 'Cambio normal (buen estado y etiquetas)'}
              </span>
            </div>
            <div>
              <span className="text-ink-muted">Diferencia pagada: </span>
              <span className="font-bold text-ink">
                {formatCurrency(ticketExchange.difference)}
                {ticketExchange.payment
                  ? ` (${ticketExchange.payment.method}${
                      ticketExchange.payment.reference
                        ? ` - ${ticketExchange.payment.reference}`
                        : ''
                    })`
                  : ''}
              </span>
            </div>
            <div>
              <span className="text-ink-muted">Atendió: </span>
              <span className="font-medium text-ink">{ticketExchange.employee.name}</span>
            </div>
            {ticketExchange.authorizedBy && (
              <div>
                <span className="text-ink-muted">Autorizó fuera de plazo: </span>
                <span className="font-medium text-ink">
                  {ticketExchange.authorizedBy.name}
                </span>
              </div>
            )}
          </div>
        </TicketCard>
      )}

      <Card padding="md" className="print:hidden">
        <form onSubmit={handleLookupSales} noValidate className="space-y-3">
          <h2 className="text-base font-semibold text-ink">1. Buscar ticket de compra</h2>

          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-muted"
                aria-hidden="true"
              />
              <Input
                type="text"
                value={lookupQuery}
                onChange={(e) => setLookupQuery(e.target.value)}
                placeholder="Folio (ej. V-2026...), nombre o teléfono del cliente..."
                maxLength={100}
                className="pl-9"
              />
            </div>
            <Button type="submit" loading={searchingSales}>
              {searchingSales ? 'Buscando...' : 'Buscar ticket'}
            </Button>
          </div>

          {hasSearchedSales && (
            <div className="pt-1">
              {matchingSales.length === 0 ? (
                <p className="text-xs text-ink-secondary">
                  No se encontraron ventas liquidadas o apartados entregados con esa búsqueda.
                </p>
              ) : (
                <div className="space-y-2">
                  {matchingSales.map((sale) => {
                    const isSelected = selectedSale?.id === sale.id;
                    return (
                      <div
                        key={sale.id}
                        className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-xs ${
                          isSelected
                            ? 'border-brand-border bg-brand-soft/60'
                            : 'border-border bg-surface-subtle'
                        }`}
                      >
                        <div>
                          <span className="font-mono font-semibold text-ink">{sale.folio}</span>
                          <span className="mx-2 text-ink-muted">|</span>
                          <span className="font-medium text-ink">
                            {sale.customer.name} ({sale.customer.phone})
                          </span>
                          <span className="mx-2 text-ink-muted">|</span>
                          <span className="text-ink-secondary">
                            {formatDate(sale.createdAt)} (hace {sale.daysSinceSale} días)
                          </span>
                        </div>
                        <Button
                          type="button"
                          variant={isSelected ? 'secondary' : 'outline'}
                          size="sm"
                          onClick={() => handleSelectSale(sale)}
                        >
                          {isSelected ? 'Seleccionado' : 'Elegir para cambio'}
                        </Button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </form>
      </Card>

      {selectedSale && (
        <ActionPanel
          className="print:hidden"
          title={`2. Registrar cambio sobre ${selectedSale.folio}`}
          onClose={() => setSelectedSale(null)}
          closeLabel="Cancelar"
        >
          <form onSubmit={handleConfirmExchange} noValidate className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <FormField id="returned-variant" label="Prenda que devuelve el cliente" required>
                <Select
                  id="returned-variant"
                  value={returnedVariantId}
                  onChange={(e) => setReturnedVariantId(Number(e.target.value))}
                >
                  <option value={0}>Selecciona una prenda...</option>
                  {selectedSale.items.map((item) => (
                    <option
                      key={item.variantId}
                      value={item.variantId}
                      disabled={item.remainingQty <= 0}
                    >
                      {item.productName} ({item.size} · {item.color}) -{' '}
                      {formatCurrency(item.unitPrice)} [{item.remainingQty} disp. para cambio]
                    </option>
                  ))}
                </Select>
              </FormField>

              <FormField id="exchange-reason" label="Motivo del cambio" required>
                <Select
                  id="exchange-reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value as ExchangeReason)}
                >
                  <option value="normal">
                    Cambio normal (talla/modelo - máx. {selectedSale.windowDays.normal} días)
                  </option>
                  <option value="defecto_fabrica">
                    Defecto de fábrica (máx. {selectedSale.windowDays.defect} días)
                  </option>
                </Select>
              </FormField>
            </div>

            {isOutOfWindow && (
              <Alert
                variant={isAdmin ? 'warning' : 'error'}
                message={`Esta compra tiene ${selectedSale.daysSinceSale} días (plazo configurado: ${maxAllowedDays} días). ${
                  isAdmin
                    ? 'Como Administrador, al confirmar autorizarás este cambio fuera de plazo.'
                    : 'Solo un Administrador puede autorizar cambios fuera de plazo.'
                }`}
              />
            )}

            {reason === 'normal' ? (
              <Card variant="subtle" padding="sm">
                <Checkbox
                  checked={conditionConfirmed}
                  onChange={(e) => setConditionConfirmed(e.target.checked)}
                  label="Confirmo que la prenda está limpia, sin olores ni señales de uso y conserva sus etiquetas originales (el stock disponible aumentará en 1 unidad)."
                />
              </Card>
            ) : (
              <FormField
                id="defect-description"
                label="Descripción del defecto de fábrica"
                required
                helperText="La prenda devuelta se registrará como defectuosa y no volverá al inventario general."
              >
                <Input
                  id="defect-description"
                  type="text"
                  value={defectDescription}
                  onChange={(e) => setDefectDescription(e.target.value)}
                  placeholder="Ej. Cierre atorado, costura descosida..."
                  maxLength={255}
                />
              </FormField>
            )}

            <div className="space-y-2 border-t border-border pt-3">
              <FormField
                id="new-variant-filter"
                label="Prenda nueva (igual o mayor precio)"
                required
              >
                <Input
                  id="new-variant-filter"
                  type="text"
                  value={productFilter}
                  onChange={(e) => setProductFilter(e.target.value)}
                  placeholder="Filtrar catálogo por nombre, SKU, talla o color..."
                  className="mb-2"
                />
                <Select
                  value={newVariantId}
                  onChange={(e) => setNewVariantId(Number(e.target.value))}
                >
                  <option value={0}>Selecciona la prenda nueva...</option>
                  {variantOptions.map((opt) => (
                    <option key={opt.variantId} value={opt.variantId}>
                      {opt.productName} · {opt.size} / {opt.color} ({opt.sku}) —{' '}
                      {formatCurrency(opt.price)} (Disp: {opt.availableStock})
                    </option>
                  ))}
                </Select>
              </FormField>
            </div>

            {difference !== null && (
              <Card variant="subtle" padding="sm">
                {difference < 0 ? (
                  <p className="text-sm font-medium text-danger">
                    La prenda nueva ({formatCurrency(selectedNewVariant!.price)}) cuesta menos que la
                    devuelta ({formatCurrency(returnedItem!.unitPrice)}). No se aceptan reembolsos ni
                    saldo a favor.
                  </p>
                ) : difference === 0 ? (
                  <p className="text-sm font-medium text-success">
                    Mismo precio ({formatCurrency(selectedNewVariant!.price)}). Diferencia a pagar:
                    $0.00.
                  </p>
                ) : (
                  <div className="space-y-3">
                    <p className="text-sm font-semibold text-ink">
                      Diferencia a pagar por el cliente: {formatCurrency(difference)}
                    </p>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <FormField id="diff-method" label="Método de pago" required>
                        <Select
                          id="diff-method"
                          value={paymentMethod}
                          onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                        >
                          <option value="efectivo">Efectivo</option>
                          <option value="transferencia">Transferencia</option>
                        </Select>
                      </FormField>

                      <FormField
                        id="diff-ref"
                        label={`Referencia ${paymentMethod === 'transferencia' ? '' : '(opcional)'}`}
                        required={paymentMethod === 'transferencia'}
                      >
                        <Input
                          id="diff-ref"
                          type="text"
                          value={reference}
                          onChange={(e) => setReference(e.target.value)}
                          disabled={paymentMethod !== 'transferencia'}
                          placeholder="Ej. TRF-9988"
                          maxLength={100}
                        />
                      </FormField>
                    </div>
                  </div>
                )}
              </Card>
            )}

            <Button
              type="submit"
              loading={submitting}
              disabled={(difference !== null && difference < 0) || (isOutOfWindow && !isAdmin)}
            >
              {submitting ? 'Procesando cambio...' : 'Confirmar cambio'}
            </Button>
          </form>
        </ActionPanel>
      )}

      <div className="space-y-2 print:hidden">
        <h2 className="text-base font-semibold text-ink">Historial reciente de cambios</h2>
        <DataTable
          compact
          columns={historyColumns}
          data={exchanges}
          keyExtractor={(ex) => ex.id}
          loading={loadingHistory}
          loadingMessage="Cargando cambios..."
          emptyMessage="Aún no hay cambios de prenda registrados."
        />
      </div>
    </PageTemplate>
  );
}
