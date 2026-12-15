import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Plus, RotateCcw, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Alert,
  Badge,
  Button,
  ButtonLink,
  Checkbox,
  Input,
  Select,
} from '../../components/atoms';
import { ActionPanel, Card, FormField, Pagination } from '../../components/molecules';
import { DataTable, PageHeader, type DataTableColumn } from '../../components/organisms';
import { PageTemplate } from '../../components/templates';
import { extractApiError } from '../../conf/axios';
import { formatCurrency } from '../../utils/formatters';
import { deactivateProduct, getFullCatalog, reactivateProduct } from '../services/products.service';
import {
  DEACTIVATION_REASON_LABELS,
  DEPARTMENTS,
  type CatalogPagination,
  type CatalogSortField,
  type DeactivationReason,
  type FullCatalogQuery,
  type ProductItem,
  type SortOrder,
} from '../types/Product';

const PAGE_LIMIT = 15;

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
  const [successMessage, setSuccessMessage] = useState('');
  const [deactivatingProduct, setDeactivatingProduct] = useState<ProductItem | null>(null);
  const [selectedReason, setSelectedReason] = useState<DeactivationReason>('sin_surtido');
  const [actionLoadingId, setActionLoadingId] = useState<number | null>(null);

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

  const handleSort = (rawField: string) => {
    const field = rawField as CatalogSortField;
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

  const openDeactivatePanel = (product: ProductItem) => {
    setDeactivatingProduct(product);
    setSelectedReason('sin_surtido');
    setError('');
    setSuccessMessage('');
  };

  const handleConfirmDeactivate = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!deactivatingProduct) return;

    setActionLoadingId(deactivatingProduct.id);
    setError('');
    setSuccessMessage('');

    try {
      const updated = await deactivateProduct(deactivatingProduct.id, selectedReason);
      setDeactivatingProduct(null);
      setSuccessMessage(`Prenda "${updated.name}" (${updated.sku}) dada de baja correctamente.`);
      await loadCatalog({
        q,
        department,
        includeInactive,
        page: pagination.page,
        sortBy,
        sortOrder,
      });
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleReactivate = async (product: ProductItem) => {
    setActionLoadingId(product.id);
    setError('');
    setSuccessMessage('');

    try {
      const updated = await reactivateProduct(product.id);
      setSuccessMessage(`Prenda "${updated.name}" (${updated.sku}) reactivada correctamente.`);
      await loadCatalog({
        q,
        department,
        includeInactive,
        page: pagination.page,
        sortBy,
        sortOrder,
      });
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setActionLoadingId(null);
    }
  };

  const columns: Array<DataTableColumn<ProductItem>> = [
    {
      key: 'sku',
      header: 'SKU',
      sortable: true,
      sortField: 'sku',
      cellClassName: 'font-mono text-xs text-ink-secondary',
      render: (product) => product.sku,
    },
    {
      key: 'name',
      header: 'Producto',
      sortable: true,
      sortField: 'name',
      render: (product) => (
        <div>
          <Link
            to={`/inventario/${product.id}/editar`}
            className="font-medium text-ink hover:underline"
          >
            {product.name}
          </Link>
          {product.brand ? <div className="text-xs text-ink-muted">{product.brand}</div> : null}
        </div>
      ),
    },
    {
      key: 'department',
      header: 'Depto',
      sortable: true,
      sortField: 'department',
      cellClassName: 'text-ink-secondary',
      render: (product) => product.department || '-',
    },
    {
      key: 'variants',
      header: 'Variantes',
      cellClassName: 'text-xs text-ink-secondary',
      render: (product) => (
        <div>
          {product.variants.map((v) => (
            <div key={v.id}>
              {v.size} / {v.color}: {v.stock}
            </div>
          ))}
        </div>
      ),
    },
    {
      key: 'price',
      header: 'Precio',
      sortable: true,
      sortField: 'price',
      cellClassName: 'font-medium text-ink',
      render: (product) => formatCurrency(product.price),
    },
    {
      key: 'totalStock',
      header: 'Stock',
      sortable: true,
      sortField: 'totalStock',
      render: (product) => (
        <Badge variant={product.totalStock > 0 ? 'success' : 'danger'}>
          {product.totalStock}
        </Badge>
      ),
    },
    {
      key: 'supplier',
      header: 'Proveedor',
      sortable: true,
      sortField: 'supplier',
      cellClassName: 'text-ink-secondary',
      render: (product) => product.supplier?.name || 'Sin proveedor',
    },
    {
      key: 'isActive',
      header: 'Estado',
      sortable: true,
      sortField: 'isActive',
      render: (product) => (
        <div>
          <Badge variant={product.isActive ? 'success' : 'neutral'}>
            {product.isActive ? 'Activo' : 'Inactivo'}
          </Badge>
          {!product.isActive && product.deactivationReason && (
            <div className="mt-1 text-xs text-ink-muted">
              {DEACTIVATION_REASON_LABELS[product.deactivationReason as DeactivationReason] ??
                product.deactivationReason}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'action',
      header: 'Acción',
      align: 'right',
      render: (product) => (
        <div className="flex justify-end gap-1.5">
          <ButtonLink to={`/inventario/${product.id}/editar`} variant="outline" size="sm">
            Editar
          </ButtonLink>
          {product.isActive ? (
            <Button
              type="button"
              variant="danger"
              size="sm"
              disabled={actionLoadingId === product.id}
              onClick={() => openDeactivatePanel(product)}
            >
              Dar de baja
            </Button>
          ) : (
            <Button
              type="button"
              variant="success"
              size="sm"
              loading={actionLoadingId === product.id}
              onClick={() => void handleReactivate(product)}
            >
              {actionLoadingId === product.id ? 'Reactivando...' : 'Reactivar'}
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <PageTemplate>
      <PageHeader
        title="Inventario completo"
        subtitle="Consulta todo el catálogo, existencias, proveedores y accede directo a editar."
        action={
          <ButtonLink
            to="/producto-nuevo"
            leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
          >
            Nuevo producto
          </ButtonLink>
        }
      />

      <Card padding="md">
        <form onSubmit={handleSearch} noValidate>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <FormField id="inv-q" label="Nombre o SKU">
              <Input
                id="inv-q"
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Buscar producto o SKU..."
                maxLength={100}
              />
            </FormField>

            <FormField id="inv-dept" label="Departamento">
              <Select
                id="inv-dept"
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

            <div className="flex items-end pb-2">
              <Checkbox
                checked={includeInactive}
                onChange={(e) => handleToggleInactive(e.target.checked)}
                label="Mostrar productos inactivos"
              />
            </div>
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
      {successMessage && <Alert variant="success" message={successMessage} />}

      {deactivatingProduct && (
        <ActionPanel
          variant="danger"
          title={`Dar de baja prenda: ${deactivatingProduct.name} (${deactivatingProduct.sku})`}
          subtitle="La prenda dejará de aparecer en búsquedas y ventas nuevas, pero su historial de ventas y tickets anteriores se mantendrá intacto."
          onClose={() => setDeactivatingProduct(null)}
          closeLabel="Cancelar"
        >
          <form onSubmit={handleConfirmDeactivate} noValidate className="space-y-3">
            <div className="max-w-sm">
              <FormField id="deactivate-reason" label="Motivo de baja" required>
                <Select
                  id="deactivate-reason"
                  value={selectedReason}
                  onChange={(e) => setSelectedReason(e.target.value as DeactivationReason)}
                >
                  {Object.entries(DEACTIVATION_REASON_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Select>
              </FormField>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                type="submit"
                variant="danger"
                loading={actionLoadingId === deactivatingProduct.id}
              >
                {actionLoadingId === deactivatingProduct.id ? 'Procesando...' : 'Confirmar baja'}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={actionLoadingId === deactivatingProduct.id}
                onClick={() => setDeactivatingProduct(null)}
              >
                Cancelar
              </Button>
            </div>
          </form>
        </ActionPanel>
      )}

      <DataTable
        columns={columns}
        data={items}
        keyExtractor={(product) => product.id}
        loading={loading}
        loadingMessage="Cargando inventario..."
        emptyMessage="No se encontraron productos con los filtros actuales."
        sortBy={sortBy}
        sortOrder={sortOrder}
        onSort={handleSort}
        footer={
          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            total={pagination.total}
            itemLabel="productos"
            loading={loading}
            onPageChange={handlePageChange}
          />
        }
      />
    </PageTemplate>
  );
}
