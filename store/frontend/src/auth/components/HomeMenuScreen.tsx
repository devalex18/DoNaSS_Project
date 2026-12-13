import { Link } from 'react-router-dom';
import { useAuth } from '../context/useAuth';

interface MenuOption {
  title: string;
  description: string;
  to?: string;
  adminOnly?: boolean;
  disabled?: boolean;
}

const MENU_OPTIONS: MenuOption[] = [
  {
    title: 'Nueva venta',
    description: 'Registrar una venta o apartado',
    to: '/venta-nueva',
  },
  {
    title: 'Catálogo',
    description: 'Consultar prendas y existencias',
    to: '/catalogo',
  },
  {
    title: 'Apartados',
    description: 'Abonos y fechas de vencimiento',
    to: '/apartados',
  },
  {
    title: 'Cambios',
    description: 'Cambios de prenda por talla, modelo o defecto',
    to: '/cambios',
  },
  {
    title: 'Clientes',
    description: 'Directorio de clientes y registro de contacto',
    to: '/clientes',
  },
  {
    title: 'Inventario',
    description: 'Agregar, editar y dar de baja',
    to: '/inventario',
    adminOnly: true,
  },
  {
    title: 'Alertas de stock',
    description: 'Prendas agotadas o por debajo del mínimo',
    adminOnly: true,
    disabled: true,
  },
  {
    title: 'Empleados',
    description: 'Altas, bajas y datos de contacto',
    to: '/empleados',
    adminOnly: true,
  },
  {
    title: 'Reportes',
    description: 'Ventas, productos y comisiones',
    adminOnly: true,
    disabled: true,
  },
];

export function HomeMenuScreen() {
  const { user } = useAuth();

  if (!user) {
    return null;
  }

  const visibleOptions = MENU_OPTIONS.filter(
    (item) => !item.adminOnly || user.role === 'administrador'
  );

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-ink">Hola, {user.name}</h1>
        <p className="mt-0.5 text-sm text-stone-500">
          {user.role === 'administrador' ? 'Administrador' : 'Empleado de mostrador'}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visibleOptions.map((option) => {
          if (option.disabled || !option.to) {
            return (
              <div
                key={option.title}
                aria-disabled="true"
                className="flex cursor-not-allowed flex-col items-center justify-center rounded-xl border border-stone-200 bg-stone-50 px-5 py-6 text-center opacity-60"
              >
                <h2 className="text-lg font-semibold text-stone-600">{option.title}</h2>
                <p className="mt-1 text-sm text-stone-500">{option.description}</p>
                <span className="mt-3 rounded bg-stone-200 px-2 py-0.5 text-xs font-medium text-stone-600">
                  Próximamente
                </span>
              </div>
            );
          }

          return (
            <Link
              key={option.title}
              to={option.to}
              className="flex flex-col items-center justify-center rounded-xl border border-brand bg-white px-5 py-6 text-center no-underline shadow-xs transition-colors hover:bg-amber-50/40"
            >
              <h2 className="text-lg font-semibold text-ink">{option.title}</h2>
              <p className="mt-1 text-sm text-stone-500">{option.description}</p>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
