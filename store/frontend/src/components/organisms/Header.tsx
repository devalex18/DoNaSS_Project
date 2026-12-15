import { useEffect, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  BarChart3,
  Clock,
  Home,
  KeyRound,
  LogOut,
  Menu,
  Package,
  Search,
  ShoppingBag,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/context/useAuth';

interface NavItem {
  to: string;
  label: string;
  icon: ReactNode;
  adminOnly?: boolean;
  isActive?: (pathname: string) => boolean;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Inicio', icon: <Home className="h-4 w-4" aria-hidden="true" /> },
  {
    to: '/venta-nueva',
    label: 'Nueva venta',
    icon: <ShoppingBag className="h-4 w-4" aria-hidden="true" />,
  },
  {
    to: '/apartados',
    label: 'Apartados',
    icon: <Clock className="h-4 w-4" aria-hidden="true" />,
  },
  {
    to: '/cambios',
    label: 'Cambios',
    icon: <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />,
  },
  {
    to: '/catalogo',
    label: 'Catálogo',
    icon: <Search className="h-4 w-4" aria-hidden="true" />,
  },
  {
    to: '/clientes',
    label: 'Clientes',
    icon: <Users className="h-4 w-4" aria-hidden="true" />,
  },
  {
    to: '/inventario',
    label: 'Inventario',
    icon: <Package className="h-4 w-4" aria-hidden="true" />,
    adminOnly: true,
    isActive: (pathname) =>
      pathname === '/inventario' ||
      pathname === '/producto-nuevo' ||
      /^\/inventario\/\d+\/editar$/.test(pathname),
  },
  {
    to: '/empleados',
    label: 'Empleados',
    icon: <UserCog className="h-4 w-4" aria-hidden="true" />,
    adminOnly: true,
  },
  {
    to: '/reportes',
    label: 'Reportes',
    icon: <BarChart3 className="h-4 w-4" aria-hidden="true" />,
    adminOnly: true,
  },
  {
    to: '/cambiar-contrasena',
    label: 'Mi cuenta',
    icon: <KeyRound className="h-4 w-4" aria-hidden="true" />,
  },
];

export function Header() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    if (!drawerOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [drawerOpen]);

  if (!user) {
    return null;
  }

  const isHome = location.pathname === '/';
  const isInventorySubpage =
    location.pathname === '/producto-nuevo' || /^\/inventario\/\d+\/editar$/.test(location.pathname);
  const backTo = isInventorySubpage ? '/inventario' : '/';
  const showBackArrow = !isHome && !user.mustChangePassword;

  const visibleNavItems = NAV_ITEMS.filter(
    (item) => !item.adminOnly || user.role === 'administrador'
  );

  const handleLogout = async () => {
    setDrawerOpen(false);
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <>
      <header className="bg-brand shadow-xs print:hidden">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-16 items-center gap-1">
            {!user.mustChangePassword && (
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Abrir menú de navegación"
                aria-expanded={drawerOpen}
                className="inline-flex cursor-pointer items-center justify-center rounded-lg p-1.5 text-ink transition-colors hover:bg-black/10"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
            )}

            {showBackArrow && (
              <Link
                to={backTo}
                aria-label="Volver"
                className="inline-flex items-center justify-center rounded-lg p-1.5 text-ink transition-colors hover:bg-black/10"
              >
                <ArrowLeft className="h-5 w-5" aria-hidden="true" />
              </Link>
            )}
          </div>

          <Link
            to={user.mustChangePassword ? '/cambiar-contrasena' : '/'}
            className="font-brand text-xl tracking-wider text-ink no-underline sm:text-2xl"
          >
            DON NACHO
          </Link>

          <div className="flex min-w-16 items-center justify-end gap-2">
            <span className="hidden rounded-full bg-black/10 px-2.5 py-0.5 text-xs font-semibold text-ink sm:inline">
              {user.role === 'administrador' ? 'Admin' : 'Empleado'}
            </span>

            <button
              type="button"
              onClick={handleLogout}
              aria-label="Cerrar sesión"
              title="Cerrar sesión"
              className="inline-flex cursor-pointer items-center justify-center rounded-lg p-1.5 text-ink transition-colors hover:bg-black/10"
            >
              <LogOut className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {!user.mustChangePassword && drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex print:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menú principal"
        >
          <div
            className="fixed inset-0 bg-black/40 transition-opacity"
            onClick={() => setDrawerOpen(false)}
          />

          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-border bg-surface-card shadow-xl">
            <div className="flex items-center justify-between bg-brand px-4 py-3.5">
              <div>
                <p className="font-brand text-lg tracking-wider text-ink">DON NACHO</p>
                <p className="text-xs font-medium text-ink/80">
                  {user.name} · {user.role === 'administrador' ? 'Admin' : 'Empleado'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Cerrar menú"
                className="inline-flex cursor-pointer items-center justify-center rounded-lg p-1.5 text-ink transition-colors hover:bg-black/10"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <nav aria-label="Navegación lateral" className="flex-1 space-y-1 overflow-y-auto p-3">
              {visibleNavItems.map((item) => {
                const active = item.isActive
                  ? item.isActive(location.pathname)
                  : location.pathname === item.to;

                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setDrawerOpen(false)}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium no-underline transition-colors ${
                      active
                        ? 'bg-ink text-white'
                        : 'text-ink hover:bg-brand-soft'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="border-t border-border p-3">
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-danger transition-colors hover:bg-danger-soft"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Cerrar sesión</span>
              </button>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
