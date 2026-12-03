import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { extractApiError } from '../../conf/axios';
import { Alert } from '../../components/atoms/Alert';
import { listCustomers } from '../../customers/services/customers.service';
import type { Customer } from '../../customers/types/Customer';
import { searchProducts } from '../../products/services/products.service';
import type { ProductItem } from '../../products/types/Product';
import { createSale } from '../services/sales.service';
import type { PaymentMethod, SaleType } from '../types/Sale';

interface VariantOption {
  variantId: number;
  productName: string;
  sku: string;
  size: string;
  color: string;
  price: number;
  availableStock: number;
}

interface CartRow {
  variantId: number;
  label: string;
  unitPrice: number;
  quantity: number;
  availableStock: number;
}

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
  }).format(amount);
}

export function NewSaleScreen() {
  const navigate = useNavigate();

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [customerSearch, setCustomerSearch] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');

  const [products, setProducts] = useState<ProductItem[]>([]);
  const [itemSearch, setItemSearch] = useState('');
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [cart, setCart] = useState<CartRow[]>([]);

  const [isShipping, setIsShipping] = useState(false);
  const [operationType, setOperationType] = useState<SaleType>('venta');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('efectivo');
  const [amountInput, setAmountInput] = useState('');
  const [amountEdited, setAmountEdited] = useState(false);
  const [reference, setReference] = useState('');

  const [loadingInitial, setLoadingInitial] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [customerList, productRes] = await Promise.all([
          listCustomers(),
          searchProducts({}),
        ]);
        if (!active) return;
        setCustomers(customerList);
        setProducts(productRes.data);
      } catch (err) {
        if (!active) return;
        setError(extractApiError(err).message);
      } finally {
        if (active) setLoadingInitial(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const filteredCustomers = customers.filter((c) => {
    const term = customerSearch.trim().toLowerCase();
    if (!term) return true;
    return c.name.toLowerCase().includes(term) || c.phone.includes(term);
  });

  const allVariantOptions: VariantOption[] = products.flatMap((product) =>
    product.variants.map((variant) => ({
      variantId: variant.id,
      productName: product.name,
      sku: product.sku,
      size: variant.size,
      color: variant.color,
      price: product.price,
      availableStock: variant.availableStock,
    }))
  );

  const filteredVariants = allVariantOptions.filter((v) => {
    const term = itemSearch.trim().toLowerCase();
    if (!term) return true;
    return (
      v.productName.toLowerCase().includes(term) ||
      v.sku.toLowerCase().includes(term) ||
      v.size.toLowerCase().includes(term) ||
      v.color.toLowerCase().includes(term)
    );
  });

  const total = Math.round(cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0) * 100) / 100;
  const displayedAmount = operationType === 'venta' && !amountEdited ? (total > 0 ? total.toFixed(2) : '') : amountInput;
  const parsedAmount = displayedAmount.trim() === '' ? 0 : Number(displayedAmount);
  const remainingBalance = Math.max(0, Math.round((total - parsedAmount) * 100) / 100);
  const handleAddItem = () => {
    setError('');
    const variantId = Number(selectedVariantId);
    if (!variantId) {
      setError('Selecciona una prenda para agregar a la venta');
      return;
    }

    const option = allVariantOptions.find((v) => v.variantId === variantId);
    if (!option) return;

    if (option.availableStock <= 0) {
      setError(`Prenda agotada: ${option.productName} (${option.size} - ${option.color})`);
      return;
    }

    const existing = cart.find((row) => row.variantId === variantId);
    if (existing) {
      if (existing.quantity + 1 > option.availableStock) {
        setError(
          `Solo hay ${option.availableStock} unidad(es) disponible(s) de ${option.productName} (${option.size} - ${option.color})`
        );
        return;
      }
      setCart((prev) =>
        prev.map((row) =>
          row.variantId === variantId ? { ...row, quantity: row.quantity + 1 } : row
        )
      );
      return;
    }

    setCart((prev) => [
      ...prev,
      {
        variantId: option.variantId,
        label: `${option.productName} · ${option.size} · ${option.color}`,
        unitPrice: option.price,
        quantity: 1,
        availableStock: option.availableStock,
      },
    ]);
  };

  const handleQuantityChange = (variantId: number, rawValue: string) => {
    const qty = Number(rawValue);
    if (!Number.isInteger(qty) || qty < 1) return;

    const row = cart.find((item) => item.variantId === variantId);
    if (!row) return;

    if (qty > row.availableStock) {
      setError(`Stock disponible máximo: ${row.availableStock} unidad(es)`);
      return;
    }
    setError('');
    setCart((prev) =>
      prev.map((item) => (item.variantId === variantId ? { ...item, quantity: qty } : item))
    );
  };

  const handleRemoveItem = (variantId: number) => {
    setCart((prev) => prev.filter((item) => item.variantId !== variantId));
  };

  const handleOperationTypeChange = (nextType: SaleType) => {
    setOperationType(nextType);
    if (nextType === 'venta') {
      setAmountEdited(false);
    } else {
      setAmountInput('');
      setAmountEdited(true);
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');

    const customerId = Number(selectedCustomerId);
    if (!customerId) {
      setError('Debes seleccionar un cliente para registrar la operación');
      return;
    }

    if (cart.length === 0) {
      setError('Debes agregar al menos una prenda a la venta');
      return;
    }

    const numericAmount = displayedAmount.trim() === '' ? NaN : Number(displayedAmount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Ingresa un monto recibido válido mayor a 0');
      return;
    }

    setSubmitting(true);
    try {
      const created = await createSale({
        customerId,
        type: operationType,
        isShipping,
        items: cart.map((row) => ({
          variantId: row.variantId,
          quantity: row.quantity,
        })),
        payment: {
          method: paymentMethod,
          amount: numericAmount,
          reference: paymentMethod === 'transferencia' ? reference.trim() : null,
        },
      });

      navigate(`/ticket/${created.id}`);
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    'w-full rounded-lg border border-brand bg-white px-3 py-2 text-sm text-ink focus:ring-2 focus:ring-brand/30 focus:outline-none';

  return (
    <div className="mx-auto max-w-3xl space-y-5 px-4 py-6">
      <h1 className="text-2xl font-bold text-ink">Nueva venta o apartado</h1>

      {loadingInitial ? (
        <div className="rounded-xl border border-stone-200 bg-white p-6 text-center text-sm text-stone-600">
          Cargando clientes y prendas...
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {error && <Alert variant="error" message={error} />}

          {/* Cliente */}
          <div className="space-y-3 rounded-xl border border-stone-200 bg-white p-4 shadow-xs">
            <h2 className="text-base font-semibold text-ink">Cliente</h2>
            <div>
              <label htmlFor="sale-cust-search" className="mb-1 block text-xs font-medium text-ink">
                Buscar cliente
              </label>
              <input
                id="sale-cust-search"
                type="text"
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                placeholder="Filtrar por nombre o teléfono..."
                className={inputClass}
              />
            </div>
            <div>
              <label htmlFor="sale-cust-select" className="mb-1 block text-xs font-medium text-ink">
                Seleccionar cliente *
              </label>
              <select
                id="sale-cust-select"
                value={selectedCustomerId}
                onChange={(e) => setSelectedCustomerId(e.target.value)}
                className={inputClass}
              >
                <option value="">Selecciona un cliente...</option>
                {filteredCustomers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} - {c.phone}
                  </option>
                ))}
              </select>
              <Link to="/clientes" className="mt-2 inline-block text-xs font-medium text-blue-700 hover:underline">
                ¿Cliente nuevo? Regístralo
              </Link>
            </div>
          </div>

          {/* Prenda */}
          <div className="space-y-3 rounded-xl border border-stone-200 bg-white p-4 shadow-xs">
            <h2 className="text-base font-semibold text-ink">Prenda</h2>

            <div>
              <label htmlFor="sale-item-search" className="mb-1 block text-xs font-medium text-ink">
                Buscar prenda
              </label>
              <input
                id="sale-item-search"
                type="text"
                value={itemSearch}
                onChange={(e) => setItemSearch(e.target.value)}
                placeholder="Nombre, SKU, talla o color"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="sale-item-select" className="mb-1 block text-xs font-medium text-ink">
                Variante disponible
              </label>
              <select
                id="sale-item-select"
                value={selectedVariantId}
                onChange={(e) => setSelectedVariantId(e.target.value)}
                className={inputClass}
              >
                <option value="">Selecciona una prenda...</option>
                {filteredVariants.map((v) => (
                  <option key={v.variantId} value={v.variantId}>
                    {v.productName} · {v.size} · {v.color} — {formatCurrency(v.price)} (
                    {v.availableStock > 0 ? `Disp: ${v.availableStock}` : 'Agotado'})
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleAddItem}
              className="w-full cursor-pointer rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-brand-hover"
            >
              + Agregar a la venta
            </button>

            {cart.length > 0 && (
              <div className="overflow-x-auto pt-2">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-stone-200 text-xs font-semibold text-stone-600 uppercase">
                      <th className="py-2 pr-2">Prenda</th>
                      <th className="px-2 py-2">MXN</th>
                      <th className="px-2 py-2">Cantidad</th>
                      <th className="px-2 py-2">Subtotal</th>
                      <th className="py-2 pl-2 text-right"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200">
                    {cart.map((row) => (
                      <tr key={row.variantId}>
                        <td className="py-2.5 pr-2 font-medium text-ink">{row.label}</td>
                        <td className="px-2 py-2.5 text-stone-700">
                          {formatCurrency(row.unitPrice)}
                        </td>
                        <td className="px-2 py-2.5">
                          <input
                            type="number"
                            min={1}
                            max={row.availableStock}
                            value={row.quantity}
                            onChange={(e) => handleQuantityChange(row.variantId, e.target.value)}
                            className="w-16 rounded border border-brand px-2 py-1 text-center text-sm text-ink"
                          />
                        </td>
                        <td className="px-2 py-2.5 font-medium text-ink">
                          {formatCurrency(row.unitPrice * row.quantity)}
                        </td>
                        <td className="py-2.5 pl-2 text-right">
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(row.variantId)}
                            className="cursor-pointer rounded bg-brand px-2.5 py-1 text-xs font-semibold text-ink hover:bg-brand-hover"
                          >
                            Quitar
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="mt-3 flex justify-end border-t border-stone-200 pt-3 text-base font-bold text-ink">
                  Total: {formatCurrency(total)}
                </div>
              </div>
            )}
          </div>

          {/* Envío */}
          <div className="space-y-2 rounded-xl border border-stone-200 bg-white p-4 shadow-xs">
            <h2 className="text-base font-semibold text-ink">Envío</h2>
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                checked={isShipping}
                onChange={(e) => setIsShipping(e.target.checked)}
                className="h-4 w-4 accent-[#E3B04B]"
              />
              <span>Se enviará por Estafeta</span>
            </label>
            <p className="text-xs text-stone-500">
              PENDIENTE S10.
            </p>
          </div>

          {/* Tipo de operación */}
          <div className="space-y-3 rounded-xl border border-stone-200 bg-white p-4 shadow-xs">
            <h2 className="text-base font-semibold text-ink">Tipo de operación</h2>
            <div className="flex flex-wrap gap-6 text-sm text-ink">
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="radio"
                  name="operationType"
                  checked={operationType === 'venta'}
                  onChange={() => handleOperationTypeChange('venta')}
                  className="accent-[#E3B04B]"
                />
                <span>Venta de contado</span>
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="radio"
                  name="operationType"
                  checked={operationType === 'apartado'}
                  onChange={() => handleOperationTypeChange('apartado')}
                  className="accent-[#E3B04B]"
                />
                <span>Apartado (con anticipo)</span>
              </label>
            </div>

            {operationType === 'apartado' && (
              <Alert
                variant="info"
                message="Los apartados vencen a los 30 días. Si el cliente no liquida a tiempo, pierde el anticipo."
              />
            )}
          </div>

          {/* Pago */}
          <div className="space-y-3 rounded-xl border border-stone-200 bg-white p-4 shadow-xs">
            <h2 className="text-base font-semibold text-ink">Pago *</h2>

            <div>
              <label htmlFor="sale-method" className="mb-1 block text-xs font-medium text-ink">
                Método de pago
              </label>
              <select
                id="sale-method"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className={inputClass}
              >
                <option value="efectivo">Efectivo</option>
                <option value="transferencia">Transferencia</option>
              </select>
            </div>

            <div>
              <label htmlFor="sale-amount" className="mb-1 block text-xs font-medium text-ink">
                Monto recibido (MXN)
              </label>
              <input
                id="sale-amount"
                type="number"
                step="0.01"
                min="0.01"
                value={displayedAmount}
                onChange={(e) => {
                  setAmountInput(e.target.value);
                  setAmountEdited(true);
                }}
                placeholder="100.00"
                className={inputClass}
              />
              {operationType === 'apartado' && total > 0 && (
                <p className="mt-1 text-xs text-stone-600">
                  Saldo restante estimado: {formatCurrency(remainingBalance)}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="sale-ref" className="mb-1 block text-xs font-medium text-ink">
                Número de referencia {paymentMethod === 'transferencia' ? '*' : ''}
              </label>
              <input
                id="sale-ref"
                type="text"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="Sólo si es transferencia"
                maxLength={100}
                className={inputClass}
              />
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <button
              type="submit"
              disabled={submitting}
              className="w-full cursor-pointer rounded-lg bg-brand px-4 py-3 text-sm font-semibold text-ink transition-colors hover:bg-brand-hover disabled:opacity-60"
            >
              {submitting ? 'Registrando...' : 'Registrar y generar ticket'}
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              disabled={submitting}
              className="w-full cursor-pointer rounded-lg border border-brand bg-white px-4 py-3 text-sm font-medium text-ink transition-colors hover:bg-amber-50"
            >
              Cancelar
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
