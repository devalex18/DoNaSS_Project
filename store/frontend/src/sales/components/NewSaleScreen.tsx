import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Printer, Trash2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Alert,
  Button,
  Input,
  Radio,
  Select,
  Spinner,
} from '../../components/atoms';
import { Card, FormField } from '../../components/molecules';
import { DataTable, PageHeader, type DataTableColumn } from '../../components/organisms';
import { PageTemplate } from '../../components/templates';
import { extractApiError } from '../../conf/axios';
import { listCustomers } from '../../customers/services/customers.service';
import type { Customer } from '../../customers/types/Customer';
import { searchProducts } from '../../products/services/products.service';
import type { ProductItem } from '../../products/types/Product';
import { formatCurrency } from '../../utils/formatters';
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

export function NewSaleScreen() {
  const navigate = useNavigate();

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [customerSearch, setCustomerSearch] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');

  const [products, setProducts] = useState<ProductItem[]>([]);
  const [itemSearch, setItemSearch] = useState('');
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [cart, setCart] = useState<CartRow[]>([]);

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

  const total =
    Math.round(cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0) * 100) / 100;
  const displayedAmount =
    operationType === 'venta' && !amountEdited ? (total > 0 ? total.toFixed(2) : '') : amountInput;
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
        isShipping: false,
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

  const cartColumns: Array<DataTableColumn<CartRow>> = [
    {
      key: 'label',
      header: 'Prenda',
      cellClassName: 'font-medium text-ink',
      render: (row) => row.label,
    },
    {
      key: 'unitPrice',
      header: 'MXN',
      cellClassName: 'text-ink-secondary',
      render: (row) => formatCurrency(row.unitPrice),
    },
    {
      key: 'quantity',
      header: 'Cantidad',
      render: (row) => (
        <Input
          type="number"
          inputSize="sm"
          min={1}
          max={row.availableStock}
          value={row.quantity}
          onChange={(e) => handleQuantityChange(row.variantId, e.target.value)}
          className="w-16 text-center"
        />
      ),
    },
    {
      key: 'subtotal',
      header: 'Subtotal',
      cellClassName: 'font-medium text-ink',
      render: (row) => formatCurrency(row.unitPrice * row.quantity),
    },
    {
      key: 'action',
      header: '',
      align: 'right',
      render: (row) => (
        <Button
          type="button"
          variant="danger"
          size="sm"
          onClick={() => handleRemoveItem(row.variantId)}
          leftIcon={<Trash2 className="h-3.5 w-3.5" aria-hidden="true" />}
        >
          Quitar
        </Button>
      ),
    },
  ];

  return (
    <PageTemplate maxWidth="md">
      <PageHeader
        title="Nueva venta o apartado"
        subtitle="Selecciona al cliente, agrega las prendas y registra el pago inicial o total."
      />

      {loadingInitial ? (
        <Card padding="lg" className="flex justify-center">
          <Spinner size="md" label="Cargando clientes y prendas..." />
        </Card>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {error && <Alert variant="error" message={error} />}

          <Card padding="md" className="space-y-3">
            <h2 className="text-base font-semibold text-ink">1. Cliente</h2>

            <FormField id="sale-cust-search" label="Buscar cliente">
              <Input
                id="sale-cust-search"
                type="text"
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                placeholder="Filtrar por nombre o teléfono..."
              />
            </FormField>

            <FormField id="sale-cust-select" label="Seleccionar cliente" required>
              <Select
                id="sale-cust-select"
                value={selectedCustomerId}
                onChange={(e) => setSelectedCustomerId(e.target.value)}
              >
                <option value="">Selecciona un cliente...</option>
                {filteredCustomers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} - {c.phone}
                  </option>
                ))}
              </Select>
              <Link
                to="/clientes"
                className="mt-2 inline-block text-xs font-semibold text-brand-active hover:underline"
              >
                ¿Cliente nuevo? Regístralo
              </Link>
            </FormField>
          </Card>

          <Card padding="md" className="space-y-3">
            <h2 className="text-base font-semibold text-ink">2. Prenda</h2>

            <FormField id="sale-item-search" label="Buscar prenda">
              <Input
                id="sale-item-search"
                type="text"
                value={itemSearch}
                onChange={(e) => setItemSearch(e.target.value)}
                placeholder="Nombre, SKU, talla o color"
              />
            </FormField>

            <FormField id="sale-item-select" label="Variante disponible">
              <Select
                id="sale-item-select"
                value={selectedVariantId}
                onChange={(e) => setSelectedVariantId(e.target.value)}
              >
                <option value="">Selecciona una prenda...</option>
                {filteredVariants.map((v) => (
                  <option key={v.variantId} value={v.variantId}>
                    {v.productName} · {v.size} · {v.color} — {formatCurrency(v.price)} (
                    {v.availableStock > 0 ? `Disp: ${v.availableStock}` : 'Agotado'})
                  </option>
                ))}
              </Select>
            </FormField>

            <Button
              type="button"
              fullWidth
              onClick={handleAddItem}
              leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
            >
              Agregar a la venta
            </Button>

            {cart.length > 0 && (
              <div className="pt-2">
                <DataTable
                  compact
                  columns={cartColumns}
                  data={cart}
                  keyExtractor={(row) => row.variantId}
                  footer={
                    <div className="flex justify-end border-t border-border px-4 py-3 text-base font-bold text-ink">
                      Total: {formatCurrency(total)}
                    </div>
                  }
                />
              </div>
            )}
          </Card>

          <Card padding="md" className="space-y-3">
            <h2 className="text-base font-semibold text-ink">3. Tipo de operación</h2>
            <div className="flex flex-wrap gap-6">
              <Radio
                name="operationType"
                checked={operationType === 'venta'}
                onChange={() => handleOperationTypeChange('venta')}
                label="Venta de contado"
              />
              <Radio
                name="operationType"
                checked={operationType === 'apartado'}
                onChange={() => handleOperationTypeChange('apartado')}
                label="Apartado (con anticipo)"
              />
            </div>

            {operationType === 'apartado' && (
              <Alert
                variant="info"
                message="Los apartados vencen a los 30 días. Si el cliente no liquida a tiempo, pierde el anticipo."
              />
            )}
          </Card>

          <Card padding="md" className="space-y-3">
            <h2 className="text-base font-semibold text-ink">4. Pago</h2>

            <FormField id="sale-method" label="Método de pago" required>
              <Select
                id="sale-method"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
              >
                <option value="efectivo">Efectivo</option>
                <option value="transferencia">Transferencia</option>
              </Select>
            </FormField>

            <FormField
              id="sale-amount"
              label="Monto recibido (MXN)"
              required
              helperText={
                operationType === 'apartado' && total > 0
                  ? `Saldo restante estimado: ${formatCurrency(remainingBalance)}`
                  : undefined
              }
            >
              <Input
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
              />
            </FormField>

            <FormField
              id="sale-ref"
              label="Número de referencia"
              required={paymentMethod === 'transferencia'}
            >
              <Input
                id="sale-ref"
                type="text"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                disabled={paymentMethod !== 'transferencia'}
                placeholder="Sólo si es transferencia"
                maxLength={100}
              />
            </FormField>
          </Card>

          <div className="space-y-2 pt-1">
            <Button
              type="submit"
              size="lg"
              fullWidth
              loading={submitting}
              leftIcon={<Printer className="h-4 w-4" aria-hidden="true" />}
            >
              {submitting ? 'Registrando...' : 'Registrar y generar ticket'}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="lg"
              fullWidth
              onClick={() => navigate('/')}
              disabled={submitting}
            >
              Cancelar
            </Button>
          </div>
        </form>
      )}
    </PageTemplate>
  );
}
