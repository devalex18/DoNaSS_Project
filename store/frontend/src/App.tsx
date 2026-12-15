import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './auth/context/AuthContext';
import { ChangePasswordScreen } from './auth/components/ChangePasswordScreen';
import { HomeMenuScreen } from './auth/components/HomeMenuScreen';
import { LoginScreen } from './auth/components/LoginScreen';
import { Header } from './components/organisms/Header';
import { ProtectedRoute } from './components/organisms/ProtectedRoute';
import { CustomersScreen } from './customers/components/CustomersScreen';
import { CatalogSearchScreen } from './products/components/CatalogSearchScreen';
import { FullCatalogScreen } from './products/components/FullCatalogScreen';
import { ProductFormScreen } from './products/components/ProductFormScreen';
import { NewSaleScreen } from './sales/components/NewSaleScreen';
import { LayawaysScreen } from './sales/components/LayawaysScreen';
import { TicketScreen } from './sales/components/TicketScreen';
import { ExchangesScreen } from './exchanges/components/ExchangesScreen';
import { EmployeesScreen } from './users/components/EmployeesScreen';
import { ReportsScreen } from './reports/components/ReportsScreen';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="min-h-screen bg-surface text-ink">
          <Header />
          <main>
            <Routes>
              <Route path="/login" element={<LoginScreen />} />
              <Route
                path="/cambiar-contrasena"
                element={
                  <ProtectedRoute allowMustChangePassword>
                    <ChangePasswordScreen />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <HomeMenuScreen />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/catalogo"
                element={
                  <ProtectedRoute>
                    <CatalogSearchScreen />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/clientes"
                element={
                  <ProtectedRoute>
                    <CustomersScreen />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/empleados"
                element={
                  <ProtectedRoute allowedRoles={['administrador']}>
                    <EmployeesScreen />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/reportes"
                element={
                  <ProtectedRoute allowedRoles={['administrador']}>
                    <ReportsScreen />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/inventario"
                element={
                  <ProtectedRoute allowedRoles={['administrador']}>
                    <FullCatalogScreen />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/producto-nuevo"
                element={
                  <ProtectedRoute allowedRoles={['administrador']}>
                    <ProductFormScreen />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/inventario/:id/editar"
                element={
                  <ProtectedRoute allowedRoles={['administrador']}>
                    <ProductFormScreen />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/venta-nueva"
                element={
                  <ProtectedRoute>
                    <NewSaleScreen />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/apartados"
                element={
                  <ProtectedRoute>
                    <LayawaysScreen />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/cambios"
                element={
                  <ProtectedRoute>
                    <ExchangesScreen />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/ticket/:id"
                element={
                  <ProtectedRoute>
                    <TicketScreen />
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
