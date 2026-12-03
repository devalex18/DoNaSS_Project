import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { extractApiError } from '../../conf/axios';
import { Alert } from '../../components/atoms/Alert';
import { searchProducts } from '../services/products.service';
import { DEPARTMENTS, type ProductItem, type ProductSearchFilters } from '../types/Product';

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
  }).format(amount);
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

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-6">
      <h1 className="text-2xl font-bold text-ink">Catálogo</h1>

      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs"
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-5">
          <div>
            <label htmlFor="cat-q" className="mb-1 block text-sm font-medium text-ink">
              Nombre o SKU
            </label>
            <input
              id="cat-q"
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Ej. Pantalón o DN-001"
              maxLength={100}
              className="w-full rounded-lg border border-brand bg-white px-3 py-2 text-sm text-ink focus:ring-2 focus:ring-brand/30 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="cat-dept" className="mb-1 block text-sm font-medium text-ink">
              Departamento
            </label>
            <select
              id="cat-dept"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full rounded-lg border border-brand bg-white px-3 py-2 text-sm text-ink focus:ring-2 focus:ring-brand/30 focus:outline-none"
            >
              <option value="">Todos</option>
              {DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="cat-size" className="mb-1 block text-sm font-medium text-ink">
              Talla
            </label>
            <input
              id="cat-size"
              type="text"
              value={size}
              onChange={(e) => setSize(e.target.value)}
              placeholder="Ej. CH, M, G, 32"
              maxLength={30}
              className="w-full rounded-lg border border-brand bg-white px-3 py-2 text-sm text-ink focus:ring-2 focus:ring-brand/30 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="cat-brand" className="mb-1 block text-sm font-medium text-ink">
              Marca
            </label>
            <input
              id="cat-brand"
              type="text"
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              placeholder="Ej. Levi's"
              maxLength={50}
              className="w-full rounded-lg border border-brand bg-white px-3 py-2 text-sm text-ink focus:ring-2 focus:ring-brand/30 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="cat-color" className="mb-1 block text-sm font-medium text-ink">
              Color
            </label>
            <input
              id="cat-color"
              type="text"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              placeholder="Ej. Negro, Azul"
              maxLength={30}
              className="w-full rounded-lg border border-brand bg-white px-3 py-2 text-sm text-ink focus:ring-2 focus:ring-brand/30 focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <button
            type="submit"
            disabled={loading}
            className="w-full cursor-pointer rounded-lg bg-brand px-6 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-brand-hover disabled:opacity-60 sm:w-auto"
          >
            {loading ? 'Buscando...' : 'BUSCAR'}
          </button>
          <button
            type="button"
            onClick={handleReset}
            disabled={loading}
            className="w-full cursor-pointer rounded-lg border border-brand bg-white px-5 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-amber-50 sm:w-auto"
          >
            Limpiar
          </button>
        </div>
      </form>

      {error && <Alert variant="error" message={error} />}

      <div className="rounded-xl border border-stone-200 bg-white shadow-xs">
        {loading ? (
          <div className="p-6 text-center text-sm text-stone-600">Cargando catálogo...</div>
        ) : products.length === 0 ? (
          <div className="p-6 text-center text-sm text-stone-600">
            {emptyMessage || 'Sin resultados'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-stone-200 bg-stone-50 text-xs font-semibold text-ink uppercase">
                  <th className="px-4 py-3">SKU</th>
                  <th className="px-4 py-3">Producto</th>
                  <th className="px-4 py-3">Departamento</th>
                  <th className="px-4 py-3">Talla</th>
                  <th className="px-4 py-3">Color</th>
                  <th className="px-4 py-3">Disp.</th>
                  <th className="px-4 py-3">Precio</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200">
                {products.flatMap((product) =>
                  product.variants.map((variant) => (
                    <tr key={`${product.id}-${variant.id}`} className="hover:bg-amber-50/30">
                      <td className="px-4 py-3 font-mono text-xs text-stone-600">{product.sku}</td>
                      <td className="px-4 py-3 font-medium text-ink">
                        {product.name}
                        {product.brand ? (
                          <span className="ml-2 text-xs font-normal text-stone-500">
                            ({product.brand})
                          </span>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-stone-700">{product.department || '-'}</td>
                      <td className="px-4 py-3 text-stone-700">{variant.size}</td>
                      <td className="px-4 py-3 text-stone-700">{variant.color}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            variant.availableStock > 0
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {variant.availableStock}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-medium text-ink">
                        {formatCurrency(product.price)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
