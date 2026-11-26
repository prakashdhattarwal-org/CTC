import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from '@/src/components/ErrorBoundary';
import { AuthProvider } from '@/src/context/AuthContext';
import { DataProvider } from '@/src/context/DataContext';
import { DashboardLayout } from '@/src/layouts/DashboardLayout';
import { ProtectedRoute } from '@/src/routes/ProtectedRoute';
import { LoginPage } from '@/src/pages/LoginPage';
import { DashboardPage } from '@/src/pages/DashboardPage';
import { AddEntryPage } from '@/src/pages/AddEntryPage';
import { VehicleRecordsPage } from '@/src/pages/VehicleRecordsPage';
import { VehicleManagementPage } from '@/src/pages/VehicleManagementPage';
import { ReportsPage } from '@/src/pages/ReportsPage';
import { MasterDataPage } from '@/src/pages/MasterDataPage';
import { UserManagementPage } from '@/src/pages/UserManagementPage';
import { ActivityLogsPage } from '@/src/pages/ActivityLogsPage';
import { SettingsPage } from '@/src/pages/SettingsPage';
import { ReceiptPage } from '@/src/pages/ReceiptPage';

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <DataProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<LoginPage />} />

              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <DashboardLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<DashboardPage />} />
                <Route path="entries/new" element={<AddEntryPage />} />
                <Route path="entries/edit/:id" element={<AddEntryPage />} />
                <Route path="records" element={<VehicleRecordsPage />} />
                <Route path="vehicles" element={<VehicleManagementPage />} />
                <Route path="reports" element={<ReportsPage />} />
                <Route path="master-data" element={<MasterDataPage />} />
                <Route
                  path="users"
                  element={
                    <ProtectedRoute requireAdmin>
                      <UserManagementPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="activity-logs"
                  element={
                    <ProtectedRoute requireAdmin>
                      <ActivityLogsPage />
                    </ProtectedRoute>
                  }
                />
                <Route path="settings" element={<SettingsPage />} />
                <Route path="receipt/:id" element={<ReceiptPage />} />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </DataProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
