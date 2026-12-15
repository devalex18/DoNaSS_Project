import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { RotateCcw, Save, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Alert,
  Badge,
  Button,
  Input,
  Select,
  type BadgeVariant,
} from '../../components/atoms';
import {
  Card,
  FilterPills,
  FormField,
  type FilterOption,
} from '../../components/molecules';
import { DataTable, PageHeader, type DataTableColumn } from '../../components/organisms';
import { PageTemplate } from '../../components/templates';
import { extractApiError } from '../../conf/axios';
import {
  getCommissionReport,
  getCommissionSettings,
  updateCommissionSettings,
} from '../../sales/services/sales.service';
import type {
  CommissionRateEntry,
  CommissionReportResponse,
  CommissionSettingsResponse,
} from '../../sales/types/Sale';
import { listUsers } from '../../users/services/users.service';
import type { EmployeeUser } from '../../users/types/User';
import { formatCurrency, formatDateTime } from '../../utils/formatters';
import { getSalesReport } from '../services/reports.service';
import type {
  SalesReportQuery,
  SalesReportResponse,
  SalesReportSaleItem,
  SalesReportTopProduct,
} from '../types/Report';

type ReportTab = 'ventas' | 'comisiones';

const TAB_OPTIONS: Array<FilterOption<ReportTab>> = [
  { key: 'ventas', label: 'Reporte de ventas' },
  { key: 'comisiones', label: 'Comisiones por empleado' },
];

const STATUS_BADGE: Record<string, BadgeVariant> = {
  pagada: 'success',
  entregada: 'neutral',
  apartado: 'warning',
  vencida: 'danger',
};

export function ReportsScreen() {
  const [activeTab, setActiveTab] = useState<ReportTab>('ventas');
  const [employees, setEmployees] = useState<EmployeeUser[]>([]);

  // Estado S3: Reporte de ventas
  const [employeeId, setEmployeeId] = useState('');
  const [saleType, setSaleType] = useState<SalesReportQuery['type']>('');
  const [saleStatus, setSaleStatus] = useState<SalesReportQuery['status']>('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [report, setReport] = useState<SalesReportResponse | null>(null);
  const [loadingReport, setLoadingReport] = useState(true);
  const [reportError, setReportError] = useState('');

  // Estado S11: Comisiones
  const [commissionSettings, setCommissionSettings] = useState<CommissionSettingsResponse | null>(
    null
  );
  const [commissionAmountInput, setCommissionAmountInput] = useState('');
  const [savingCommission, setSavingCommission] = useState(false);
  const [commissionSuccess, setCommissionSuccess] = useState('');
  const [commissionError, setCommissionError] = useState('');

  const [commEmployeeId, setCommEmployeeId] = useState('');
  const [commFrom, setCommFrom] = useState('');
  const [commTo, setCommTo] = useState('');
  const [commissionReport, setCommissionReport] = useState<CommissionReportResponse | null>(null);
  const [loadingComm, setLoadingComm] = useState(true);

  const loadSalesReport = useCallback(async (query: SalesReportQuery = {}) => {
    setLoadingReport(true);
    setReportError('');
    try {
      const data = await getSalesReport(query);
      setReport(data);
    } catch (err) {
      setReportError(extractApiError(err).message);
    } finally {
      setLoadingReport(false);
    }
  }, []);

  const loadCommissionData = useCallback(
    async (empId?: number, from?: string, to?: string) => {
      setLoadingComm(true);
      setCommissionError('');
      try {
        const [settings, commReport] = await Promise.all([
          getCommissionSettings(),
          getCommissionReport({
            ...(empId ? { employeeId: empId } : {}),
            ...(from ? { from: `${from}T00:00:00.000Z` } : {}),
            ...(to ? { to: `${to}T23:59:59.999Z` } : {}),
          }),
        ]);
        setCommissionSettings(settings);
        setCommissionAmountInput(String(settings.current.amount));
        setCommissionReport(commReport);
      } catch (err) {
        setCommissionError(extractApiError(err).message);
      } finally {
        setLoadingComm(false);
      }
    },
    []
  );

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [usersData, reportData, settingsData, commData] = await Promise.all([
          listUsers({ active: 'all' }),
          getSalesReport(),
          getCommissionSettings(),
          getCommissionReport(),
        ]);
        if (!active) return;
        setEmployees(usersData);
        setReport(reportData);
        setCommissionSettings(settingsData);
        setCommissionAmountInput(String(settingsData.current.amount));
        setCommissionReport(commData);
      } catch (err) {
        if (!active) return;
        const msg = extractApiError(err).message;
        setReportError(msg);
        setCommissionError(msg);
      } finally {
        if (active) {
          setLoadingReport(false);
          setLoadingComm(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  const handleReportFilter = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void loadSalesReport({
      employeeId: employeeId ? Number(employeeId) : undefined,
      type: saleType,
      status: saleStatus,
      from: fromDate || undefined,
      to: toDate || undefined,
    });
  };

  const handleResetReport = () => {
    setEmployeeId('');
    setSaleType('');
    setSaleStatus('');
    setFromDate('');
    setToDate('');
    void loadSalesReport({});
  };

  const handleUpdateCommission = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setCommissionError('');
    setCommissionSuccess('');

    const parsed = Number(commissionAmountInput);
    if (!Number.isFinite(parsed) || parsed < 0) {
      setCommissionError('Ingresa un monto válido mayor o igual a 0.');
      return;
    }

    setSavingCommission(true);
    try {
      const updated = await updateCommissionSettings(parsed);
      setCommissionSettings(updated);
      setCommissionSuccess(
        `Comisión vigente actualizada a ${formatCurrency(updated.current.amount)} por venta.`
      );
      await loadCommissionData(
        commEmployeeId ? Number(commEmployeeId) : undefined,
        commFrom || undefined,
        commTo || undefined
      );
    } catch (err) {
      setCommissionError(extractApiError(err).message);
    } finally {
      setSavingCommission(false);
    }
  };

  const handleCommissionFilter = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void loadCommissionData(
      commEmployeeId ? Number(commEmployeeId) : undefined,
      commFrom || undefined,
      commTo || undefined
    );
  };

  const topProductColumns: Array<DataTableColumn<SalesReportTopProduct>> = [
    {
      key: 'sku',
      header: 'SKU',
      cellClassName: 'font-mono text-xs text-ink-secondary',
      render: (item) => item.sku || '-',
    },
    {
      key: 'name',
      header: 'Prenda',
      cellClassName: 'font-medium text-ink',
      render: (item) => `${item.name} (${item.size} · ${item.color})`,
    },
    {
      key: 'quantitySold',
      header: 'Unidades',
      align: 'center',
      render: (item) => <Badge variant="brand">{item.quantitySold}</Badge>,
    },
    {
      key: 'revenue',
      header: 'Ingreso',
      align: 'right',
      cellClassName: 'font-semibold text-ink',
      render: (item) => formatCurrency(item.revenue),
    },
  ];

  const saleColumns: Array<DataTableColumn<SalesReportSaleItem>> = [
    {
      key: 'folio',
      header: 'Folio',
      cellClassName: 'font-mono font-semibold text-ink',
      render: (sale) => (
        <Link to={`/ticket/${sale.id}`} className="text-ink hover:underline">
          {sale.folio}
        </Link>
      ),
    },
    {
      key: 'date',
      header: 'Fecha',
      cellClassName: 'text-xs text-ink-secondary',
      render: (sale) => formatDateTime(sale.createdAt),
    },
    {
      key: 'customer',
      header: 'Cliente',
      render: (sale) => sale.customer.name,
    },
    {
      key: 'employee',
      header: 'Atendió',
      cellClassName: 'text-ink-secondary',
      render: (sale) => sale.employee.name,
    },
    {
      key: 'type',
      header: 'Tipo',
      cellClassName: 'capitalize text-ink-secondary',
      render: (sale) => sale.type,
    },
    {
      key: 'status',
      header: 'Estado',
      render: (sale) => (
        <Badge variant={STATUS_BADGE[sale.status] ?? 'neutral'}>
          <span className="capitalize">{sale.status}</span>
        </Badge>
      ),
    },
    {
      key: 'total',
      header: 'Total',
      align: 'right',
      cellClassName: 'font-semibold text-ink',
      render: (sale) => formatCurrency(sale.total),
    },
  ];

  const commissionHistoryColumns: Array<DataTableColumn<CommissionRateEntry>> = [
    {
      key: 'effectiveFrom',
      header: 'Vigente desde',
      cellClassName: 'text-ink-secondary',
      render: (entry) => formatDateTime(entry.vigenteDesde),
    },
    {
      key: 'tipo',
      header: 'Esquema',
      render: (entry) => (
        <Badge variant="neutral">
          {entry.tipo === 'porcentaje' ? 'Porcentaje' : 'Monto fijo por venta'}
        </Badge>
      ),
    },
    {
      key: 'amount',
      header: 'Valor',
      align: 'right',
      cellClassName: 'font-semibold text-ink',
      render: (entry) =>
        entry.tipo === 'porcentaje' ? `${entry.amount}%` : formatCurrency(entry.amount),
    },
  ];

  return (
    <PageTemplate>
      <PageHeader
        title="Reportes y comisiones"
        subtitle="Consulta el desempeño de ventas, productos más vendidos y comisiones por empleado."
        action={<FilterPills<ReportTab> options={TAB_OPTIONS} value={activeTab} onChange={setActiveTab} />}
      />

      {activeTab === 'ventas' ? (
        <div className="space-y-5">
          <Card padding="md">
            <form onSubmit={handleReportFilter} noValidate className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <FormField id="rep-emp" label="Empleado">
                  <Select
                    id="rep-emp"
                    value={employeeId}
                    onChange={(e) => setEmployeeId(e.target.value)}
                  >
                    <option value="">Todos</option>
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name}
                      </option>
                    ))}
                  </Select>
                </FormField>

                <FormField id="rep-type" label="Tipo">
                  <Select
                    id="rep-type"
                    value={saleType}
                    onChange={(e) => setSaleType(e.target.value as SalesReportQuery['type'])}
                  >
                    <option value="">Todos</option>
                    <option value="venta">Venta</option>
                    <option value="apartado">Apartado</option>
                  </Select>
                </FormField>

                <FormField id="rep-status" label="Estado">
                  <Select
                    id="rep-status"
                    value={saleStatus}
                    onChange={(e) => setSaleStatus(e.target.value as SalesReportQuery['status'])}
                  >
                    <option value="">Todos</option>
                    <option value="pagada">Pagada</option>
                    <option value="apartado">Apartado</option>
                    <option value="entregada">Entregada</option>
                    <option value="vencida">Vencida</option>
                  </Select>
                </FormField>

                <FormField id="rep-from" label="Desde">
                  <Input
                    id="rep-from"
                    type="date"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                  />
                </FormField>

                <FormField id="rep-to" label="Hasta">
                  <Input
                    id="rep-to"
                    type="date"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                  />
                </FormField>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row">
                <Button
                  type="submit"
                  loading={loadingReport}
                  leftIcon={<Search className="h-4 w-4" aria-hidden="true" />}
                >
                  Generar reporte
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleResetReport}
                  disabled={loadingReport}
                  leftIcon={<RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />}
                >
                  Limpiar
                </Button>
              </div>
            </form>
          </Card>

          {reportError && <Alert variant="error" message={reportError} />}

          {report && (
            <>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                <Card padding="md">
                  <p className="text-xs font-medium text-ink-muted uppercase">Operaciones</p>
                  <p className="mt-1 text-xl font-bold text-ink">{report.summary.salesCount}</p>
                </Card>
                <Card padding="md">
                  <p className="text-xs font-medium text-ink-muted uppercase">Prendas</p>
                  <p className="mt-1 text-xl font-bold text-ink">{report.summary.itemsCount}</p>
                </Card>
                <Card padding="md">
                  <p className="text-xs font-medium text-ink-muted uppercase">Total vendido</p>
                  <p className="mt-1 text-xl font-bold text-ink">
                    {formatCurrency(report.summary.totalSold)}
                  </p>
                </Card>
                <Card padding="md">
                  <p className="text-xs font-medium text-ink-muted uppercase">Cobrado</p>
                  <p className="mt-1 text-xl font-bold text-success">
                    {formatCurrency(report.summary.totalCollected)}
                  </p>
                </Card>
                <Card padding="md">
                  <p className="text-xs font-medium text-ink-muted uppercase">Por cobrar</p>
                  <p className="mt-1 text-xl font-bold text-warning">
                    {formatCurrency(report.summary.pendingBalance)}
                  </p>
                </Card>
              </div>

              <div className="space-y-2">
                <h2 className="text-base font-semibold text-ink">Productos más vendidos</h2>
                <DataTable
                  compact
                  columns={topProductColumns}
                  data={report.topProducts}
                  keyExtractor={(item) => item.variantId}
                  loading={loadingReport}
                  emptyMessage="No hay prendas vendidas en el periodo seleccionado."
                />
              </div>

              <div className="space-y-2">
                <h2 className="text-base font-semibold text-ink">Detalle de operaciones</h2>
                <DataTable
                  compact
                  columns={saleColumns}
                  data={report.sales}
                  keyExtractor={(sale) => sale.id}
                  loading={loadingReport}
                  emptyMessage="No se encontraron ventas con esos filtros."
                />
              </div>
            </>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {commissionError && <Alert variant="error" message={commissionError} />}
          {commissionSuccess && <Alert variant="success" message={commissionSuccess} />}

          <Card padding="md">
            <form onSubmit={handleUpdateCommission} noValidate className="space-y-3">
              <h2 className="text-base font-semibold text-ink">Configuración de comisión vigente</h2>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <FormField
                  id="comm-amount"
                  label="Monto fijo por venta liquidada (MXN)"
                  className="sm:w-72"
                >
                  <Input
                    id="comm-amount"
                    type="number"
                    min="0"
                    step="0.01"
                    value={commissionAmountInput}
                    onChange={(e) => setCommissionAmountInput(e.target.value)}
                  />
                </FormField>
                <Button
                  type="submit"
                  loading={savingCommission}
                  leftIcon={<Save className="h-4 w-4" aria-hidden="true" />}
                >
                  Guardar tarifa
                </Button>
              </div>
            </form>
          </Card>

          <Card padding="md">
            <form onSubmit={handleCommissionFilter} noValidate className="space-y-3">
              <h2 className="text-base font-semibold text-ink">Calcular comisiones por periodo</h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <FormField id="comm-emp" label="Empleado">
                  <Select
                    id="comm-emp"
                    value={commEmployeeId}
                    onChange={(e) => setCommEmployeeId(e.target.value)}
                  >
                    <option value="">Todos</option>
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name}
                      </option>
                    ))}
                  </Select>
                </FormField>

                <FormField id="comm-from" label="Desde">
                  <Input
                    id="comm-from"
                    type="date"
                    value={commFrom}
                    onChange={(e) => setCommFrom(e.target.value)}
                  />
                </FormField>

                <FormField id="comm-to" label="Hasta">
                  <Input
                    id="comm-to"
                    type="date"
                    value={commTo}
                    onChange={(e) => setCommTo(e.target.value)}
                  />
                </FormField>
              </div>

              <Button
                type="submit"
                loading={loadingComm}
                leftIcon={<Search className="h-4 w-4" aria-hidden="true" />}
              >
                Consultar comisiones
              </Button>
            </form>
          </Card>

          {commissionReport && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Card padding="md">
                <p className="text-xs font-medium text-ink-muted uppercase">Comisión vigente</p>
                <p className="mt-1 text-xl font-bold text-ink">
                  {formatCurrency(commissionReport.currentCommissionPerSale)}
                </p>
              </Card>
              <Card padding="md">
                <p className="text-xs font-medium text-ink-muted uppercase">Ventas comisionables</p>
                <p className="mt-1 text-xl font-bold text-ink">{commissionReport.salesCount}</p>
              </Card>
              <Card padding="md">
                <p className="text-xs font-medium text-ink-muted uppercase">Total vendido</p>
                <p className="mt-1 text-xl font-bold text-ink">
                  {formatCurrency(commissionReport.totalSold)}
                </p>
              </Card>
              <Card variant="highlighted" padding="md">
                <p className="text-xs font-medium text-ink-muted uppercase">Comisión ganada</p>
                <p className="mt-1 text-xl font-bold text-success">
                  {formatCurrency(commissionReport.commissionEarned)}
                </p>
              </Card>
            </div>
          )}

          <div className="space-y-2">
            <h2 className="text-base font-semibold text-ink">Historial de tarifas</h2>
            <DataTable
              compact
              columns={commissionHistoryColumns}
              data={commissionSettings?.history ?? []}
              keyExtractor={(entry) => `${entry.id}-${entry.effectiveFrom}`}
              loading={loadingComm}
              emptyMessage="Sin historial de tarifas."
            />
          </div>
        </div>
      )}
    </PageTemplate>
  );
}
