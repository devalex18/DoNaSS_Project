import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { extractApiError } from '../../conf/axios';
import { Alert } from '../../components/atoms/Alert';
import { getFullCatalog } from '../services/products.service';
import {
  DEPARTMENTS,
  type CatalogPagination,
  type CatalogSortField,
  type FullCatalogQuery,
  type ProductItem,
  type SortOrder,
} from '../types/Product';

const PAGE_LIMIT = 15;

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
  }).format(amount);
}

export function FullCatalogScreen() {
  const [q, setQ] = useState('');
  const [department, setDepartment] = useState('');
  const [includeInactive, setIncludeInactive] = useState(false);
  const [sortBy, setSortBy] = useState<CatalogSortField>('id');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');

  const [items, setItems] = useState<ProductItem[]>([]);
  const [pagination, setPagination] = useState<CatalogPagination>({
    page: 1,
    limit: PAGE_LIMIT,
    total: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadCatalog = useCallback(async (query: FullCatalogQuery) => {
    setLoading(true);
    setError('');
    try {
      const result = await getFullCatalog({
        limit: PAGE_LIMIT,
        ...query,
      });
      setItems(result.items);
      setPagination(result.pagination);
    } catch (err) {
      setError(extractApiError(err).message);
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const result = await getFullCatalog({
          page: 1,
          limit: PAGE_LIMIT,
          sortBy: 'id',
          sortOrder: 'asc',
          includeInactive: false,
        });
        if (!active) return;
        setItems(result.items);
        setPagination(result.pagination);
      } catch (err) {
        if (!active) return;
        setError(extractApiError(err).message);
        setItems([]);
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const handleSearch = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void loadCatalog({
      q,
      department,
      includeInactive,
      page: 1,
      sortBy,
      sortOrder,
    });
  };

  const handleReset = () => {
    setQ('');
    setDepartment('');
    setIncludeInactive(false);
    setSortBy('id');
    setSortOrder('asc');
    void loadCatalog({
      page: 1,
      sortBy: 'id',
      sortOrder: 'asc',
      includeInactive: false,
    });
  };

  const handleSort = (field: CatalogSortField) => {
    const nextOrder: SortOrder = sortBy === field && sortOrder === 'asc' ? 'desc' : 'asc';
    setSortBy(field);
    setSortOrder(nextOrder);
    void loadCatalog({
      q,
      department,
      includeInactive,
      page: 1,
      sortBy: field,
      sortOrder: nextOrder,
    });
  };

  const handlePageChange = (nextPage: number) => {
    void loadCatalog({
      q,
      department,
      includeInactive,
      page: nextPage,
      sortBy,
      sortOrder,
    });
  };

  const handleToggleInactive = (checked: boolean) => {
    setIncludeInactive(checked);
    void loadCatalog({
      q,
      department,
      includeInactive: checked,
      page: 1,
      sortBy,
      sortOrder,
    });
  };

  const renderSortLabel = (label: string, field: CatalogSortField) => {
    const active = sortBy === field;
    return (
      <button
        type="button"
        onClick={() => handleSort(field)}
        className="inline-flex cursor-pointer items-center gap-1 font-semibold text-ink uppercase hover:underline"
      >
        <span>{label}</span>
        {active && <span className="text-[10px] text-stone-500">({sortOrder})</span>}
      </button>
    );
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink">Inventario completo</h1>
          <p className="mt-1 text-sm text-stone-600">
            Consulta todo el catálogo, existencias, proveedores y accede directo a editar.
          </p>
        </div>

        <Link
          to="/producto-nuevo"
          className="rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-ink no-underline transition-colors hover:bg-brand-hover"
        >
          + Nuevo producto
        </Link>
      </div>

      <form
        onSubmit={handleSearch}
        noValidate
        className="rounded-xl border border-stone-200 bg-white p-4 shadow-xs"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label htmlFor="inv-q" className="mb-1 block text-sm font-medium text-ink">
              Nombre o SKU
            </label>
            <input
              id="inv-q"
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar producto o SKU..."
              maxLength={100}
              className="w-full rounded-lg border border-brand bg-white px-3 py-2 text-sm text-ink focus:ring-2 focus:ring-brand/30 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="inv-dept" className="mb-1 block text-sm font-medium text-ink">
              Departamento
            </label>
            <select
              id="inv-dept"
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

          <div className="flex items-end pb-1">
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                checked={includeInactive}
                onChange={(e) => handleToggleInactive(e.target.checked)}
                className="h-4 w-4 accent-[#E3B04B]"
              />
              <span>Mostrar productos inactivos</span>
            </label>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <button
            type="submit"
            disabled={loading}
            className="w-full cursor-pointer rounded-lg bg-brand px-5 py-2 text-sm font-semibold text-ink transition-colors hover:bg-brand-hover disabled:opacity-60 sm:w-auto"
          >
            {loading ? 'Buscando...' : 'Buscar'}
          </button>
          <button
            type="button"
            onClick={handleReset}
            disabled={loading}
            className="w-full cursor-pointer rounded-lg border border-brand bg-white px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-amber-50 sm:w-auto"
          >
            Limpiar
          </button>
        </div>
      </form>

      {error && <Alert variant="error" message={error} />}

      <div className="rounded-xl border border-stone-200 bg-white shadow-xs">
        {loading ? (
          <div className="p-6 text-center text-sm text-stone-600">Cargando inventario...</div>
        ) : items.length === 0 ? (
          <div className="p-6 text-center text-sm text-stone-600">
            No se encontraron productos con los filtros actuales.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-stone-200 bg-stone-50 text-xs">
                  <th className="px-4 py-3">{renderSortLabel('SKU', 'sku')}</th>
                  <th className="px-4 py-3">{renderSortLabel('Producto', 'name')}</th>
                  <th className="px-4 py-3">{renderSortLabel('Depto', 'department')}</th>
                  <th className="px-4 py-3 font-semibold text-ink uppercase">Variantes</th>
                  <th className="px-4 py-3">{renderSortLabel('Precio', 'price')}</th>
                  <th className="px-4 py-3">{renderSortLabel('Stock', 'totalStock')}</th>
                  <th className="px-4 py-3">{renderSortLabel('Proveedor', 'supplier')}</th>
                  <th className="px-4 py-3">{renderSortLabel('Estado', 'isActive')}</th>
                  <th className="px-4 py-3 text-right font-semibold text-ink uppercase">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200">
                {items.map((product) => (
                  <tr key={product.id} className="hover:bg-amber-50/30">
                    <td className="px-4 py-3 font-mono text-xs text-stone-600">{product.sku}</td>
                    <td className="px-4 py-3">
                      <Link
                        to={`/inventario/${product.id}/editar`}
                        className="font-medium text-ink hover:underline"
                      >
                        {product.name}
                      </Link>
                      {product.brand ? (
                        <div className="text-xs text-stone-500">{product.brand}</div>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-stone-700">{product.department || '-'}</td>
                    <td className="px-4 py-3 text-xs text-stone-700">
                      {product.variants.map((v) => (
                        <div key={v.id}>
                          {v.size} / {v.color}: {v.stock}
                        </div>
                      ))}
                    </td>
                    <td className="px-4 py-3 font-medium text-ink">
                      {formatCurrency(product.price)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          product.totalStock > 0
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {product.totalStock}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-stone-700">
                      {product.supplier?.name || 'Sin proveedor'}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          product.isActive
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-stone-200 text-stone-700'
                        }`}
                      >
                        {product.isActive ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        to={`/inventario/${product.id}/editar`}
                        className="inline-block rounded-lg border border-brand bg-white px-2.5 py-1 text-xs font-medium text-ink no-underline hover:bg-amber-50"
                      >
                        Editar
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pagination.totalPages > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 px-4 py-3 text-xs text-stone-600">
            <span>
              Página {pagination.page} de {pagination.totalPages} ({pagination.total} productos)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={loading || pagination.page <= 1}
                onClick={() => handlePageChange(pagination.page - 1)}
                className="cursor-pointer rounded-lg border border-brand bg-white px-3 py-1.5 font-medium text-ink hover:bg-amber-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Anterior
              </button>
              <button
                type="button"
                disabled={loading || pagination.page >= pagination.totalPages}
                onClick={() => handlePageChange(pagination.page + 1)}
                className="cursor-pointer rounded-lg border border-brand bg-white px-3 py-1.5 font-medium text-ink hover:bg-amber-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Siguiente
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
