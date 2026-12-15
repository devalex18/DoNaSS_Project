import { useState } from 'react';
import { ArrowLeft, LogOut, Menu, X } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/context/useAuth';

interface NavItem {
  to: string;
  label: string;
  adminOnly?: boolean;
  isActive?: (pathname: string) => boolean;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Inicio' },
  { to: '/venta-nueva', label: 'Nueva venta' },
  { to: '/apartados', label: 'Apartados' },
  { to: '/cambios', label: 'Cambios' },
  { to: '/catalogo', label: 'Catálogo' },
  { to: '/clientes', label: 'Clientes' },
  {
    to: '/inventario',
    label: 'Inventario',
    adminOnly: true,
    isActive: (pathname) =>
      pathname === '/inventario' ||
      pathname === '/producto-nuevo' ||
      /^\/inventario\/\d+\/editar$/.test(pathname),
  },
  { to: '/empleados', label: 'Empleados', adminOnly: true },
  { to: '/cambiar-contrasena', label: 'Mi cuenta' },
];

export function Header() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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
    setMobileMenuOpen(false);
    await logout();
    navigate('/login', { replace: true });
  };

  const navLinkClass = (item: NavItem, mobile = false) => {
    const active = item.isActive ? item.isActive(location.pathname) : location.pathname === item.to;
    if (mobile) {
      return `block rounded-lg px-3 py-2 text-sm font-medium no-underline transition-colors ${
        active ? 'bg-ink text-white' : 'text-ink hover:bg-black/10'
      }`;
    }
    return `rounded-lg px-2.5 py-1.5 text-sm font-medium no-underline transition-colors ${
      active ? 'bg-ink text-white' : 'text-ink hover:bg-black/10'
    }`;
  };

  return (
    <header className="bg-brand shadow-xs print:hidden">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
        <div className="flex min-w-10 items-center gap-2">
          {showBackArrow ? (
            <Link
              to={backTo}
              aria-label="Volver"
              className="inline-flex items-center justify-center rounded-lg p-1.5 text-ink transition-colors hover:bg-black/10"
            >
              <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            </Link>
          ) : (
            <span className="hidden text-xs font-semibold text-ink/80 sm:inline">
              {user.role === 'administrador' ? 'Admin' : 'Empleado'}
            </span>
          )}
        </div>

        <Link
          to={user.mustChangePassword ? '/cambiar-contrasena' : '/'}
          className="font-brand text-xl tracking-wider text-ink no-underline sm:text-2xl"
        >
          DON NACHO
        </Link>

        <div className="flex items-center gap-1.5">
          {!user.mustChangePassword && (
            <>
              <nav aria-label="Navegación principal" className="hidden items-center gap-1 md:flex">
                {visibleNavItems.map((item) => (
                  <Link key={item.to} to={item.to} className={navLinkClass(item)}>
                    {item.label}
                  </Link>
                ))}
              </nav>

              <button
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                aria-label={mobileMenuOpen ? 'Cerrar menú' : 'Abrir menú'}
                aria-expanded={mobileMenuOpen}
                className="inline-flex cursor-pointer items-center justify-center rounded-lg p-1.5 text-ink transition-colors hover:bg-black/10 md:hidden"
              >
                {mobileMenuOpen ? (
                  <X className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <Menu className="h-5 w-5" aria-hidden="true" />
                )}
              </button>
            </>
          )}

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

      {!user.mustChangePassword && mobileMenuOpen && (
        <nav
          aria-label="Menú móvil"
          className="border-t border-black/10 bg-brand-soft px-4 py-3 md:hidden"
        >
          <div className="grid grid-cols-2 gap-1.5">
            {visibleNavItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileMenuOpen(false)}
                className={navLinkClass(item, true)}
              >
                {item.label}
              </Link>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
}