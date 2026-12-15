import type { ReactNode } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  Clock,
  Package,
  Search,
  ShoppingBag,
  UserCog,
  Users,
} from 'lucide-react';
import { MenuTile } from '../../components/molecules';
import { PageHeader } from '../../components/organisms';
import { PageTemplate } from '../../components/templates';
import { useAuth } from '../context/useAuth';

interface MenuOption {
  title: string;
  description: string;
  to: string;
  icon: ReactNode;
  adminOnly?: boolean;
}

const MENU_OPTIONS: MenuOption[] = [
  {
    title: 'Nueva venta',
    description: 'Registrar una venta o apartado',
    to: '/venta-nueva',
    icon: <ShoppingBag className="h-5 w-5" aria-hidden="true" />,
  },
  {
    title: 'Catálogo',
    description: 'Consultar prendas y existencias',
    to: '/catalogo',
    icon: <Search className="h-5 w-5" aria-hidden="true" />,
  },
  {
    title: 'Apartados',
    description: 'Abonos y fechas de vencimiento',
    to: '/apartados',
    icon: <Clock className="h-5 w-5" aria-hidden="true" />,
  },
  {
    title: 'Cambios',
    description: 'Cambios de prenda por talla, modelo o defecto',
    to: '/cambios',
    icon: <ArrowLeftRight className="h-5 w-5" aria-hidden="true" />,
  },
  {
    title: 'Clientes',
    description: 'Directorio de clientes y registro de contacto',
    to: '/clientes',
    icon: <Users className="h-5 w-5" aria-hidden="true" />,
  },
  {
    title: 'Inventario',
    description: 'Agregar, editar y dar de baja',
    to: '/inventario',
    icon: <Package className="h-5 w-5" aria-hidden="true" />,
    adminOnly: true,
  },
  {
    title: 'Empleados',
    description: 'Altas, bajas y datos de contacto',
    to: '/empleados',
    icon: <UserCog className="h-5 w-5" aria-hidden="true" />,
    adminOnly: true,
  },
  {
    title: 'Reportes',
    description: 'Ventas, productos y comisiones',
    to: '/reportes',
    icon: <BarChart3 className="h-5 w-5" aria-hidden="true" />,
    adminOnly: true,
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
    <PageTemplate>
      <PageHeader
        title={`Hola, ${user.name}`}
        subtitle={user.role === 'administrador' ? 'Administrador' : 'Empleado de mostrador'}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visibleOptions.map((option) => (
          <MenuTile
            key={option.title}
            title={option.title}
            description={option.description}
            to={option.to}
            icon={option.icon}
          />
        ))}
      </div>
    </PageTemplate>
  );
}