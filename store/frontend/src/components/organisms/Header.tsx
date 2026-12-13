import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../auth/context/useAuth';

export function Header() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  if (!user) {
    return null;
  }

  const isHome = location.pathname === '/';
  const isInventorySubpage =
    location.pathname === '/producto-nuevo' || /^\/inventario\/\d+\/editar$/.test(location.pathname);
  const backTo = isInventorySubpage ? '/inventario' : '/';
  const showBackArrow = !isHome && !user.mustChangePassword;

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const isInventoryActive =
    location.pathname === '/inventario' || isInventorySubpage;

  const navLinkClass = (path: string, activeOverride?: boolean) => {
    const isActive = activeOverride ?? location.pathname === path;
    return `rounded-md px-2.5 py-1 text-sm font-medium transition-colors ${
      isActive ? 'bg-ink text-white' : 'text-ink hover:bg-black/10'
    }`;
  };

  return (
    <header className="bg-brand shadow-xs print:hidden">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
        <div className="flex min-w-10 items-center">
          {showBackArrow ? (
            <Link
              to={backTo}
              aria-label="Volver"
              className="inline-flex items-center justify-center rounded-md p-1.5 text-ink transition-colors hover:bg-black/10"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-5 w-5"
              >
                <path d="M19 12H5" />
                <path d="m12 19-7-7 7-7" />
              </svg>
            </Link>
          ) : (
            <span className="hidden text-xs font-medium text-ink/80 sm:inline">
              {user.role === 'administrador' ? 'Admin' : 'Empleado'}
            </span>
          )}
        </div>

        <Link
          to={user.mustChangePassword ? '/cambiar-contrasena' : '/'}
          className="font-julius text-xl tracking-wider text-ink no-underline sm:text-2xl"
        >
          DON NACHO
        </Link>

        <div className="flex items-center gap-2">
          {!user.mustChangePassword && (
            <>
              <nav className="hidden items-center gap-1 md:flex">
                <Link to="/" className={navLinkClass('/')}>
                  Inicio
                </Link>
                <Link to="/venta-nueva" className={navLinkClass('/venta-nueva')}>
                  Nueva venta
                </Link>
                <Link to="/apartados" className={navLinkClass('/apartados')}>
                  Apartados
                </Link>
                <Link to="/cambios" className={navLinkClass('/cambios')}>
                  Cambios
                </Link>
                <Link to="/catalogo" className={navLinkClass('/catalogo')}>
                  Catálogo
                </Link>
                <Link to="/clientes" className={navLinkClass('/clientes')}>
                  Clientes
                </Link>
                {user.role === 'administrador' && (
                  <>
                    <Link
                      to="/inventario"
                      className={navLinkClass('/inventario', isInventoryActive)}
                    >
                      Inventario
                    </Link>
                    <Link to="/empleados" className={navLinkClass('/empleados')}>
                      Empleados
                    </Link>
                  </>
                )}
                <Link to="/cambiar-contrasena" className={navLinkClass('/cambiar-contrasena')}>
                  Mi cuenta
                </Link>
              </nav>

              <Link
                to="/cambiar-contrasena"
                className="rounded-md px-2 py-1 text-xs font-medium text-ink hover:bg-black/10 md:hidden"
              >
                Mi cuenta
              </Link>
            </>
          )}

          <button
            type="button"
            onClick={handleLogout}
            aria-label="Cerrar sesión"
            title="Cerrar sesión"
            className="inline-flex cursor-pointer items-center justify-center rounded-md p-1.5 text-ink transition-colors hover:bg-black/10"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-5 w-5"
            >
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
          </button>
        </div>
      </div>
    </header>
  );
}
