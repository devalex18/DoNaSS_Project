import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { RotateCcw, Search } from 'lucide-react';
import { Alert, Badge, Button, Input, Select } from '../../components/atoms';
import { Card, FormField } from '../../components/molecules';
import { DataTable, PageHeader, type DataTableColumn } from '../../components/organisms';
import { PageTemplate } from '../../components/templates';
import { extractApiError } from '../../conf/axios';
import { formatCurrency } from '../../utils/formatters';
import { searchProducts } from '../services/products.service';
import {
  DEPARTMENTS,
  type ProductItem,
  type ProductSearchFilters,
  type ProductVariant,
} from '../types/Product';

interface CatalogVariantRow {
  product: ProductItem;
  variant: ProductVariant;
}

export function CatalogSearchScreen() {
  const [q, setQ] = useState('');
  const [department, setDepartment] = useState('');
  const [size, setSize] = useState('');
  const [brand, setBrand] = useState('');
  const [color, setColor] = useState('');

  const [products, setProducts] = useState<ProductItem[]>([]);
  const [emptyMessage, setEmptyMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const runSearch = useCallback(async (filters: ProductSearchFilters) => {
    setLoading(true);
    setError('');
    try {
      const result = await searchProducts(filters);
      setProducts(result.data);
      setEmptyMessage(result.data.length === 0 ? result.message || 'Sin resultados' : '');
    } catch (err) {
      const apiError = extractApiError(err);
      setError(apiError.message);
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const result = await searchProducts({});
        if (!active) return;
        setProducts(result.data);
        setEmptyMessage(result.data.length === 0 ? result.message || 'Sin resultados' : '');
      } catch (err) {
        if (!active) return;
        setError(extractApiError(err).message);
        setProducts([]);
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void runSearch({ q, department, size, brand, color });
  };

  const handleReset = () => {
    setQ('');
    setDepartment('');
    setSize('');
    setBrand('');
    setColor('');
    void runSearch({});
  };

  const rows = useMemo<CatalogVariantRow[]>(
    () =>
      products.flatMap((product) =>
        product.variants.map((variant) => ({ product, variant }))
      ),
    [products]
  );

  const columns: Array<DataTableColumn<CatalogVariantRow>> = [
    {
      key: 'sku',
      header: 'SKU',
      cellClassName: 'font-mono text-xs text-ink-secondary',
      render: ({ product }) => product.sku,
    },
    {
      key: 'name',
      header: 'Producto',
      cellClassName: 'font-medium text-ink',
      render: ({ product }) => (
        <>
          {product.name}
          {product.brand ? (
            <span className="ml-2 text-xs font-normal text-ink-muted">({product.brand})</span>
          ) : null}
        </>
      ),
    },
    {
      key: 'department',
      header: 'Departamento',
      cellClassName: 'text-ink-secondary',
      render: ({ product }) => product.department || '-',
    },
    {
      key: 'size',
      header: 'Talla',
      cellClassName: 'text-ink-secondary',
      render: ({ variant }) => variant.size,
    },
    {
      key: 'color',
      header: 'Color',
      cellClassName: 'text-ink-secondary',
      render: ({ variant }) => variant.color,
    },
    {
      key: 'availableStock',
      header: 'Disp.',
      render: ({ variant }) => (
        <Badge variant={variant.availableStock > 0 ? 'success' : 'danger'}>
          {variant.availableStock}
        </Badge>
      ),
    },
    {
      key: 'price',
      header: 'Precio',
      cellClassName: 'font-medium text-ink',
      render: ({ product }) => formatCurrency(product.price),
    },
  ];

  return (
    <PageTemplate>
      <PageHeader
        title="Catálogo"
        subtitle="Consulta prendas por nombre, SKU, departamento, talla, marca o color."
      />

      <Card padding="md">
        <form onSubmit={handleSubmit} noValidate>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-5">
            <FormField id="cat-q" label="Nombre o SKU">
              <Input
                id="cat-q"
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Ej. Pantalón o DN-001"
                maxLength={100}
              />
            </FormField>

            <FormField id="cat-dept" label="Departamento">
              <Select
                id="cat-dept"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
              >
                <option value="">Todos</option>
                {DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </Select>
            </FormField>

            <FormField id="cat-size" label="Talla">
              <Input
                id="cat-size"
                type="text"
                value={size}
                onChange={(e) => setSize(e.target.value)}
                placeholder="Ej. CH, M, G, 32"
                maxLength={30}
              />
            </FormField>

            <FormField id="cat-brand" label="Marca">
              <Input
                id="cat-brand"
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="Ej. Levi's"
                maxLength={50}
              />
            </FormField>

            <FormField id="cat-color" label="Color">
              <Input
                id="cat-color"
                type="text"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                placeholder="Ej. Negro, Azul"
                maxLength={30}
              />
            </FormField>
          </div>

          <div className="mt-4 flex flex-col gap-2 sm:flex-row">
            <Button
              type="submit"
              loading={loading}
              leftIcon={<Search className="h-4 w-4" aria-hidden="true" />}
              className="w-full sm:w-auto"
            >
              {loading ? 'Buscando...' : 'Buscar'}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handleReset}
              disabled={loading}
              leftIcon={<RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />}
              className="w-full sm:w-auto"
            >
              Limpiar
            </Button>
          </div>
        </form>
      </Card>

      {error && <Alert variant="error" message={error} />}

      <DataTable
        columns={columns}
        data={rows}
        keyExtractor={({ product, variant }) => `${product.id}-${variant.id}`}
        loading={loading}
        loadingMessage="Cargando catálogo..."
        emptyMessage={emptyMessage || 'Sin resultados'}
      />
    </PageTemplate>
  );
}
