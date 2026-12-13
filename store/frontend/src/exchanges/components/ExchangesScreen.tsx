import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../auth/context/useAuth';
import { Alert } from '../../components/atoms/Alert';
import { extractApiError } from '../../conf/axios';
import { searchProducts } from '../../products/services/products.service';
import type { ProductItem } from '../../products/types/Product';
import type { PaymentMethod } from '../../sales/types/Sale';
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
          const text = `${product.name} ${product.sku} ${variant.size} ${variant.color}`.toLowerCase();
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

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-6">
      <div className="print:hidden">
        <h1 className="text-2xl font-bold text-ink">Cambios de prenda</h1>
        <p className="mt-1 text-sm text-stone-600">
          Busca el ticket original, valida condiciones o defecto de fábrica y registra el cambio por
          una prenda de igual o mayor precio.
        </p>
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

      {ticketExchange && (
        <div className="rounded-xl border border-brand bg-white p-5 shadow-xs print:border-none print:shadow-none">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-dashed border-stone-300 pb-3">
            <div>
              <h2 className="font-julius text-lg text-ink">DON NACHO - TICKET DE CAMBIO</h2>
              <p className="font-mono text-xs text-stone-600">
                Folio cambio: {ticketExchange.folio} | Venta original:{' '}
                {ticketExchange.originalSale.folio}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setTicketExchange(null)}
              className="cursor-pointer rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-medium text-ink hover:bg-stone-50 print:hidden"
            >
              Cerrar ticket
            </button>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
            <div>
              <span className="text-stone-500">Cliente: </span>
              <span className="font-medium text-ink">
                {ticketExchange.originalSale.customer.name} (
                {ticketExchange.originalSale.customer.phone})
              </span>
            </div>
            <div>
              <span className="text-stone-500">Fecha: </span>
              <span className="font-medium text-ink">
                {formatDateTime(ticketExchange.createdAt)}
              </span>
            </div>
            <div>
              <span className="text-stone-500">Prenda devuelta: </span>
              <span className="font-medium text-ink">
                {ticketExchange.returnedItem.productName} ({ticketExchange.returnedItem.size} ·{' '}
                {ticketExchange.returnedItem.color})
              </span>
            </div>
            <div>
              <span className="text-stone-500">Prenda nueva: </span>
              <span className="font-medium text-ink">
                {ticketExchange.newItem.productName} ({ticketExchange.newItem.size} ·{' '}
                {ticketExchange.newItem.color})
              </span>
            </div>
            <div>
              <span className="text-stone-500">Motivo: </span>
              <span className="font-medium text-ink">
                {ticketExchange.reason === 'defecto_fabrica'
                  ? `Defecto de fábrica (${ticketExchange.defectDescription || 'Sin detalle'})`
                  : 'Cambio normal (buen estado y etiquetas)'}
              </span>
            </div>
            <div>
              <span className="text-stone-500">Diferencia pagada: </span>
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
              <span className="text-stone-500">Atendió: </span>
              <span className="font-medium text-ink">{ticketExchange.employee.name}</span>
            </div>
            {ticketExchange.authorizedBy && (
              <div>
                <span className="text-stone-500">Autorizó fuera de plazo: </span>
                <span className="font-medium text-ink">
                  {ticketExchange.authorizedBy.name}
                </span>
              </div>
            )}
          </div>

          <p className="mt-3 border-t border-dashed border-stone-300 pt-2 text-[11px] text-stone-600">
            {ticketExchange.policy}
          </p>

          <div className="mt-3 flex flex-wrap gap-2 print:hidden">
            <button
              type="button"
              onClick={() => window.print()}
              className="cursor-pointer rounded-lg bg-brand px-4 py-2 text-xs font-semibold text-ink hover:bg-brand-hover"
            >
              Imprimir / Guardar PDF
            </button>
            <Link
              to={`/ticket/${ticketExchange.originalSale.id}`}
              className="rounded-lg border border-brand bg-white px-4 py-2 text-xs font-medium text-ink no-underline hover:bg-amber-50"
            >
              Ver ticket original
            </Link>
          </div>
        </div>
      )}

      <form
        onSubmit={handleLookupSales}
        noValidate
        className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs print:hidden"
      >
        <h2 className="mb-2 text-base font-semibold text-ink">1. Buscar ticket de compra</h2>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={lookupQuery}
            onChange={(e) => setLookupQuery(e.target.value)}
            placeholder="Folio (ej. V-2026...), nombre o teléfono del cliente..."
            maxLength={100}
            className="flex-1 rounded-lg border border-brand bg-white px-3 py-2 text-sm text-ink focus:ring-2 focus:ring-brand/30 focus:outline-none"
          />
          <button
            type="submit"
            disabled={searchingSales}
            className="cursor-pointer rounded-lg bg-brand px-5 py-2 text-sm font-semibold text-ink transition-colors hover:bg-brand-hover disabled:opacity-60"
          >
            {searchingSales ? 'Buscando...' : 'Buscar ticket'}
          </button>
        </div>

        {hasSearchedSales && (
          <div className="mt-3">
            {matchingSales.length === 0 ? (
              <p className="text-xs text-stone-600">
                No se encontraron ventas liquidadas o apartados entregados con esa búsqueda.
              </p>
            ) : (
              <div className="space-y-2">
                {matchingSales.map((sale) => (
                  <div
                    key={sale.id}
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-xs ${
                      selectedSale?.id === sale.id
                        ? 'border-brand bg-amber-50/40'
                        : 'border-stone-200 bg-stone-50/40'
                    }`}
                  >
                    <div>
                      <span className="font-mono font-semibold text-ink">{sale.folio}</span>
                      <span className="mx-2 text-stone-400">|</span>
                      <span className="font-medium text-ink">
                        {sale.customer.name} ({sale.customer.phone})
                      </span>
                      <span className="mx-2 text-stone-400">|</span>
                      <span className="text-stone-600">
                        {formatDate(sale.createdAt)} (hace {sale.daysSinceSale} días)
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSelectSale(sale)}
                      className="cursor-pointer rounded-lg border border-brand bg-white px-3 py-1.5 font-medium text-ink hover:bg-amber-50"
                    >
                      {selectedSale?.id === sale.id ? 'Seleccionado' : 'Elegir para cambio'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </form>

      {selectedSale && (
        <form
          onSubmit={handleConfirmExchange}
          noValidate
          className="space-y-4 rounded-xl border border-brand bg-white p-5 shadow-xs print:hidden"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-3">
            <h2 className="text-base font-semibold text-ink">
              2. Registrar cambio sobre {selectedSale.folio}
            </h2>
            <button
              type="button"
              onClick={() => setSelectedSale(null)}
              className="cursor-pointer text-xs font-medium text-stone-600 hover:underline"
            >
              Cancelar
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label
                htmlFor="returned-variant"
                className="mb-1 block text-xs font-medium text-ink"
              >
                Prenda que devuelve el cliente *
              </label>
              <select
                id="returned-variant"
                value={returnedVariantId}
                onChange={(e) => setReturnedVariantId(Number(e.target.value))}
                className="w-full rounded-lg border border-brand bg-white px-3 py-2 text-sm text-ink focus:ring-2 focus:ring-brand/30 focus:outline-none"
              >
                <option value={0}>Selecciona una prenda...</option>
                {selectedSale.items.map((item) => (
                  <option
                    key={item.variantId}
                    value={item.variantId}
                    disabled={item.remainingQty <= 0}
                  >
                    {item.productName} ({item.size} · {item.color}) - {formatCurrency(item.unitPrice)}{' '}
                    [{item.remainingQty} disp. para cambio]
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="exchange-reason" className="mb-1 block text-xs font-medium text-ink">
                Motivo del cambio *
              </label>
              <select
                id="exchange-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value as ExchangeReason)}
                className="w-full rounded-lg border border-brand bg-white px-3 py-2 text-sm text-ink focus:ring-2 focus:ring-brand/30 focus:outline-none"
              >
                <option value="normal">
                  Cambio normal (talla/modelo - máx. {selectedSale.windowDays.normal} días)
                </option>
                <option value="defecto_fabrica">
                  Defecto de fábrica (máx. {selectedSale.windowDays.defect} días)
                </option>
              </select>
            </div>
          </div>

          {isOutOfWindow && (
            <div
              className={`rounded-lg border p-3 text-xs ${
                isAdmin
                  ? 'border-amber-300 bg-amber-50 text-amber-900'
                  : 'border-red-300 bg-red-50 text-red-800'
              }`}
            >
              Esta compra tiene {selectedSale.daysSinceSale} días (plazo configurado:{' '}
              {maxAllowedDays} días).{' '}
              {isAdmin
                ? 'Como Administrador, al confirmar autorizarás este cambio fuera de plazo.'
                : 'Solo un Administrador puede autorizar cambios fuera de plazo.'}
            </div>
          )}

          {reason === 'normal' ? (
            <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-stone-200 bg-stone-50 p-3 text-xs text-ink">
              <input
                type="checkbox"
                checked={conditionConfirmed}
                onChange={(e) => setConditionConfirmed(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#E3B04B]"
              />
              <span>
                Confirmo que la prenda está limpia, sin olores ni señales de uso y conserva sus
                etiquetas originales (el stock disponible aumentará en 1 unidad).
              </span>
            </label>
          ) : (
            <div>
              <label
                htmlFor="defect-description"
                className="mb-1 block text-xs font-medium text-ink"
              >
                Descripción del defecto de fábrica *
              </label>
              <input
                id="defect-description"
                type="text"
                value={defectDescription}
                onChange={(e) => setDefectDescription(e.target.value)}
                placeholder="Ej. Cierre atorado, costura descosida..."
                maxLength={255}
                className="w-full rounded-lg border border-brand bg-white px-3 py-2 text-sm text-ink focus:ring-2 focus:ring-brand/30 focus:outline-none"
              />
              <p className="mt-1 text-[11px] text-stone-500">
                La prenda devuelta se registrará como defectuosa y no volverá al inventario general.
              </p>
            </div>
          )}

          <div className="space-y-2 border-t border-stone-200 pt-3">
            <label htmlFor="new-variant-filter" className="block text-xs font-medium text-ink">
              Prenda nueva (igual o mayor precio) *
            </label>
            <input
              id="new-variant-filter"
              type="text"
              value={productFilter}
              onChange={(e) => setProductFilter(e.target.value)}
              placeholder="Filtrar catálogo por nombre, SKU, talla o color..."
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none"
            />
            <select
              value={newVariantId}
              onChange={(e) => setNewVariantId(Number(e.target.value))}
              className="w-full rounded-lg border border-brand bg-white px-3 py-2 text-sm text-ink focus:ring-2 focus:ring-brand/30 focus:outline-none"
            >
              <option value={0}>Selecciona la prenda nueva...</option>
              {variantOptions.map((opt) => (
                <option key={opt.variantId} value={opt.variantId}>
                  {opt.productName} · {opt.size} / {opt.color} ({opt.sku}) —{' '}
                  {formatCurrency(opt.price)} (Disp: {opt.availableStock})
                </option>
              ))}
            </select>
          </div>

          {difference !== null && (
            <div className="rounded-lg border border-stone-200 bg-stone-50 p-3 text-sm">
              {difference < 0 ? (
                <p className="font-medium text-red-700">
                  La prenda nueva ({formatCurrency(selectedNewVariant!.price)}) cuesta menos que la
                  devuelta ({formatCurrency(returnedItem!.unitPrice)}). No se aceptan reembolsos ni
                  saldo a favor.
                </p>
              ) : difference === 0 ? (
                <p className="font-medium text-emerald-800">
                  Mismo precio ({formatCurrency(selectedNewVariant!.price)}). Diferencia a pagar:
                  $0.00.
                </p>
              ) : (
                <div className="space-y-3">
                  <p className="font-semibold text-ink">
                    Diferencia a pagar por el cliente: {formatCurrency(difference)}
                  </p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="diff-method"
                        className="mb-1 block text-xs font-medium text-ink"
                      >
                        Método de pago *
                      </label>
                      <select
                        id="diff-method"
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                        className="w-full rounded-lg border border-brand bg-white px-3 py-2 text-sm text-ink focus:ring-2 focus:ring-brand/30 focus:outline-none"
                      >
                        <option value="efectivo">Efectivo</option>
                        <option value="transferencia">Transferencia</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="diff-ref" className="mb-1 block text-xs font-medium text-ink">
                        Referencia {paymentMethod === 'transferencia' ? '*' : '(opcional)'}
                      </label>
                      <input
                        id="diff-ref"
                        type="text"
                        value={reference}
                        onChange={(e) => setReference(e.target.value)}
                        disabled={paymentMethod !== 'transferencia'}
                        placeholder="Ej. TRF-9988"
                        maxLength={100}
                        className="w-full rounded-lg border border-brand bg-white px-3 py-2 text-sm text-ink focus:ring-2 focus:ring-brand/30 focus:outline-none disabled:bg-stone-100 disabled:text-stone-400"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || (difference !== null && difference < 0) || (isOutOfWindow && !isAdmin)}
            className="cursor-pointer rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? 'Procesando cambio...' : 'Confirmar cambio'}
          </button>
        </form>
      )}

      <div className="rounded-xl border border-stone-200 bg-white shadow-xs print:hidden">
        <div className="border-b border-stone-200 px-4 py-3">
          <h2 className="text-base font-semibold text-ink">Historial reciente de cambios</h2>
        </div>

        {loadingHistory ? (
          <div className="p-6 text-center text-sm text-stone-600">Cargando cambios...</div>
        ) : exchanges.length === 0 ? (
          <div className="p-6 text-center text-sm text-stone-600">
            Aún no hay cambios de prenda registrados.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-stone-200 bg-stone-50 font-semibold text-ink uppercase">
                  <th className="px-4 py-3">Folio</th>
                  <th className="px-4 py-3">Venta / Cliente</th>
                  <th className="px-4 py-3">Devuelta</th>
                  <th className="px-4 py-3">Nueva</th>
                  <th className="px-4 py-3">Motivo</th>
                  <th className="px-4 py-3">Diferencia</th>
                  <th className="px-4 py-3 text-right">Ticket</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200">
                {exchanges.map((ex) => (
                  <tr key={ex.id} className="hover:bg-amber-50/30">
                    <td className="px-4 py-3 font-mono font-semibold text-ink">
                      {ex.folio}
                      <div className="text-[11px] font-normal text-stone-500">
                        {formatDate(ex.createdAt)}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-mono text-ink">{ex.originalSale.folio}</div>
                      <div className="text-stone-600">{ex.originalSale.customer.name}</div>
                    </td>
                    <td className="px-4 py-3 text-stone-700">
                      {ex.returnedItem.productName} ({ex.returnedItem.size} ·{' '}
                      {ex.returnedItem.color})
                    </td>
                    <td className="px-4 py-3 text-stone-700">
                      {ex.newItem.productName} ({ex.newItem.size} · {ex.newItem.color})
                    </td>
                    <td className="px-4 py-3 text-stone-700">
                      {ex.reason === 'defecto_fabrica' ? 'Defecto de fábrica' : 'Normal'}
                    </td>
                    <td className="px-4 py-3 font-medium text-ink">
                      {formatCurrency(ex.difference)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setTicketExchange(ex)}
                        className="cursor-pointer rounded-lg border border-brand bg-white px-2.5 py-1 text-xs font-medium text-ink hover:bg-amber-50"
                      >
                        Ver ticket
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
