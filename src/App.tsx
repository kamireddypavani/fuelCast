import React, { useMemo, useEffect } from 'react';
import { createBrowserRouter, RouterProvider, Navigate } from 'react-router-dom';
import { ConfigProvider } from 'antd';
import { useAppDispatch, useAppSelector } from './redux/hooks';
import { loginAsUser, logout, setUserModules, userResponseToSession, type UserRole } from './redux/slices/authSlice';
import { getAccessToken } from './services/apiClient';
import { authService } from './services/authService';
import { canApproveCorrections } from './utils/permissions';
import { resolveThemeDefinition, createAntdThemeConfig, applyThemeToDocument } from './theme/themeManager';
import AppLayout from './layouts/AppLayout';
import LoginPage from './pages/login/login';

// Dealer Retail Station Pages
import { DealerStationPage } from './pages/dealer/DealerStationPage';
import { DealerOrdersPage } from './pages/dealer/DealerOrdersPage';
import { DealerAlertsPage } from './pages/dealer/DealerAlertsPage';
import { DealerProfilePage } from './pages/dealer/DealerProfilePage';
import { DealerAddStationPage } from './pages/dealer/DealerAddStationPage';
import { DealerComplaintsPage } from './pages/dealer/DealerComplaintsPage';
import { DealerAiForecastPage } from './pages/dealer/DealerAiForecastPage';
import { DealerNozzleManagementPage } from './pages/dealer/DealerNozzleManagementPage';
import { DealerStaffManagementPage } from './pages/dealer/DealerStaffManagementPage';
import { DealerShiftConfigurationPage } from './pages/dealer/DealerShiftConfigurationPage';
import { DealerHandoverMonitoringPage } from './pages/dealer/DealerHandoverMonitoringPage';
import { DealerReadingApprovalsPage } from './pages/dealer/DealerReadingApprovalsPage';
import { DealerDailySalesPage } from './pages/dealer/DealerDailySalesPage';
import { DealerInventoryPage } from './pages/dealer/DealerInventoryPage';

// Staff Portal Module Pages
import { StaffMeterReadingsPage } from './pages/staff/StaffMeterReadingsPage';
import { StaffShiftHandoverPage } from './pages/staff/StaffShiftHandoverPage';
import { StaffEditRequestsPage } from './pages/staff/StaffEditRequestsPage';

// Distributor Module Pages (S Series)
import NetworkDashboard from './pages/distributor/NetworkDashboard';
import NetworkMapDashboard from './pages/distributor/NetworkMapDashboard';
import PumpDetailPage from './pages/distributor/PumpDetailPage';
import OrderKanbanPage from './pages/distributor/OrderKanbanPage';
import AlertsCenterPage from './pages/distributor/AlertsCenterPage';
import CompanyProfilePage from './pages/distributor/CompanyProfilePage';
import RefillCalendarPage from './pages/distributor/RefillCalendarPage';
import DistributorClientsPage from './pages/distributor/DistributorClientsPage';
import { DistributorComplaintsPage } from './pages/distributor/DistributorComplaintsPage';

// Admin SaaS Module Pages (A Series)
import PlatformDashboard from './pages/admin/PlatformDashboard';
import AllPumpsRegistryPage from './pages/admin/AllPumpsRegistryPage';
import DistributorDirectoryPage from './pages/admin/DistributorDirectoryPage';
import DataConnectionsPage from './pages/admin/DataConnectionsPage';
import MasterSettingsPage from './pages/admin/MasterSettingsPage';
import NotificationsHubPage from './pages/admin/NotificationsHubPage';
import BillingLedgerPage from './pages/admin/BillingLedgerPage';
import AiAccuracyPage from './pages/admin/AiAccuracyPage';
import TeamRolesPage from './pages/admin/TeamRolesPage';
import UserDirectoryPage from './pages/admin/UserDirectoryPage';
import AuditSecurityPage from './pages/admin/AuditSecurityPage';

import './styles/global.css';

const RoleRedirect: React.FC = () => {
  const { isAuthenticated, user } = useAppSelector((state) => state.auth);
  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }
  if (user.role === 'ADMIN') {
    return <Navigate to="/admin/dashboard" replace />;
  }
  if (user.role === 'DEALER') {
    return <Navigate to="/dealer/dashboard" replace />;
  }
  if (user.role === 'STAFF') {
    return <Navigate to="/staff/readings" replace />;
  }
  return <Navigate to="/distributor/dashboard" replace />;
};

const RequireAuth: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, user } = useAppSelector((state) => state.auth);
  if (!isAuthenticated || !user || !getAccessToken()) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
};

const RoleRoute: React.FC<{
  role: UserRole;
  requireApprovalPermission?: boolean;
  children: React.ReactNode;
}> = ({ role, requireApprovalPermission = false, children }) => {
  const { isAuthenticated, user } = useAppSelector((state) => state.auth);
  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }
  if (user.role !== role) {
    if (user.role === 'ADMIN') return <Navigate to="/admin/dashboard" replace />;
    if (user.role === 'DEALER') return <Navigate to="/dealer/dashboard" replace />;
    if (user.role === 'STAFF') return <Navigate to="/staff/readings" replace />;
    return <Navigate to="/distributor/dashboard" replace />;
  }
  if (requireApprovalPermission && !canApproveCorrections(user)) {
    return <Navigate to="/staff/readings" replace />;
  }
  return <>{children}</>;
};

const router = createBrowserRouter([
  // 1. Stand-alone Login Page
  {
    path: '/login',
    element: <LoginPage />,
  },
  // 2. Main Portal Shell (Protected)
  {
    path: '/',
    element: (
      <RequireAuth>
        <AppLayout />
      </RequireAuth>
    ),
    children: [
      {
        index: true,
        element: <RoleRedirect />,
      },
      {
        path: 'dashboard',
        element: <RoleRedirect />,
      },

      // --- Dealer Retail Station Routes (Dealer Only) ---
      {
        path: 'dealer/dashboard',
        element: (
          <RoleRoute role="DEALER">
            <DealerStationPage />
          </RoleRoute>
        ),
      },
      {
        path: 'dealer/forecast',
        element: (
          <RoleRoute role="DEALER">
            <DealerAiForecastPage />
          </RoleRoute>
        ),
      },
      {
        path: 'dealer/stations/new',
        element: (
          <RoleRoute role="DEALER">
            <DealerAddStationPage />
          </RoleRoute>
        ),
      },
      {
        path: 'dealer/orders',
        element: (
          <RoleRoute role="DEALER">
            <DealerOrdersPage />
          </RoleRoute>
        ),
      },
      {
        path: 'dealer/complaints',
        element: (
          <RoleRoute role="DEALER">
            <DealerComplaintsPage />
          </RoleRoute>
        ),
      },
      {
        path: 'dealer/alerts',
        element: (
          <RoleRoute role="DEALER">
            <DealerAlertsPage />
          </RoleRoute>
        ),
      },
      {
        path: 'dealer/profile',
        element: (
          <RoleRoute role="DEALER">
            <DealerProfilePage />
          </RoleRoute>
        ),
      },
      {
        path: 'dealer/nozzles',
        element: (
          <RoleRoute role="DEALER">
            <DealerNozzleManagementPage />
          </RoleRoute>
        ),
      },
      {
        path: 'dealer/staff',
        element: (
          <RoleRoute role="DEALER">
            <DealerStaffManagementPage />
          </RoleRoute>
        ),
      },
      {
        path: 'dealer/shifts',
        element: (
          <RoleRoute role="DEALER">
            <DealerShiftConfigurationPage />
          </RoleRoute>
        ),
      },
      {
        path: 'dealer/handovers',
        element: (
          <RoleRoute role="DEALER">
            <DealerHandoverMonitoringPage />
          </RoleRoute>
        ),
      },
      {
        path: 'dealer/approvals',
        element: (
          <RoleRoute role="DEALER">
            <DealerReadingApprovalsPage />
          </RoleRoute>
        ),
      },
      {
        path: 'dealer/daily-sales',
        element: (
          <RoleRoute role="DEALER">
            <DealerDailySalesPage />
          </RoleRoute>
        ),
      },
      {
        path: 'dealer/inventory',
        element: (
          <RoleRoute role="DEALER">
            <DealerInventoryPage />
          </RoleRoute>
        ),
      },

      // --- Staff Portal Routes (Staff & Bunk Managers) ---
      {
        path: 'staff/readings',
        element: (
          <RoleRoute role="STAFF">
            <StaffMeterReadingsPage />
          </RoleRoute>
        ),
      },
      {
        path: 'staff/handovers',
        element: (
          <RoleRoute role="STAFF">
            <StaffShiftHandoverPage />
          </RoleRoute>
        ),
      },
      {
        path: 'staff/edit-requests',
        element: (
          <RoleRoute role="STAFF">
            <StaffEditRequestsPage />
          </RoleRoute>
        ),
      },
      {
        path: 'staff/handover-monitoring',
        element: (
          <RoleRoute role="STAFF" requireApprovalPermission>
            <DealerHandoverMonitoringPage />
          </RoleRoute>
        ),
      },
      {
        path: 'staff/approvals',
        element: (
          <RoleRoute role="STAFF" requireApprovalPermission>
            <DealerReadingApprovalsPage />
          </RoleRoute>
        ),
      },

      // --- Distributor Module Routes (Distributor Only) ---
      {
        path: 'distributor/dashboard',
        element: (
          <RoleRoute role="DISTRIBUTOR">
            <NetworkDashboard />
          </RoleRoute>
        ),
      },
      {
        path: 'distributor/clients',
        element: (
          <RoleRoute role="DISTRIBUTOR">
            <DistributorClientsPage />
          </RoleRoute>
        ),
      },
      {
        path: 'distributor/dashboard/map',
        element: (
          <RoleRoute role="DISTRIBUTOR">
            <NetworkMapDashboard />
          </RoleRoute>
        ),
      },
      {
        path: 'distributor/pumps/new',
        element: (
          <RoleRoute role="DISTRIBUTOR">
            <DealerAddStationPage />
          </RoleRoute>
        ),
      },
      {
        path: 'distributor/pumps/:id',
        element: (
          <RoleRoute role="DISTRIBUTOR">
            <PumpDetailPage />
          </RoleRoute>
        ),
      },
      {
        path: 'distributor/orders',
        element: (
          <RoleRoute role="DISTRIBUTOR">
            <OrderKanbanPage />
          </RoleRoute>
        ),
      },
      {
        path: 'distributor/alerts',
        element: (
          <RoleRoute role="DISTRIBUTOR">
            <AlertsCenterPage />
          </RoleRoute>
        ),
      },
      {
        path: 'distributor/profile',
        element: (
          <RoleRoute role="DISTRIBUTOR">
            <CompanyProfilePage />
          </RoleRoute>
        ),
      },
      {
        path: 'distributor/calendar',
        element: (
          <RoleRoute role="DISTRIBUTOR">
            <RefillCalendarPage />
          </RoleRoute>
        ),
      },
      {
        path: 'distributor/complaints',
        element: (
          <RoleRoute role="DISTRIBUTOR">
            <DistributorComplaintsPage />
          </RoleRoute>
        ),
      },

      // --- Admin SaaS Module Routes (Administrator Only) ---
      {
        path: 'admin/dashboard',
        element: (
          <RoleRoute role="ADMIN">
            <PlatformDashboard />
          </RoleRoute>
        ),
      },
      {
        path: 'admin/pumps',
        element: (
          <RoleRoute role="ADMIN">
            <AllPumpsRegistryPage />
          </RoleRoute>
        ),
      },
      {
        path: 'admin/distributors',
        element: (
          <RoleRoute role="ADMIN">
            <DistributorDirectoryPage />
          </RoleRoute>
        ),
      },
      {
        path: 'admin/connections',
        element: (
          <RoleRoute role="ADMIN">
            <DataConnectionsPage />
          </RoleRoute>
        ),
      },
      {
        path: 'admin/settings',
        element: (
          <RoleRoute role="ADMIN">
            <MasterSettingsPage />
          </RoleRoute>
        ),
      },
      {
        path: 'admin/notifications',
        element: (
          <RoleRoute role="ADMIN">
            <NotificationsHubPage />
          </RoleRoute>
        ),
      },
      {
        path: 'admin/billing',
        element: (
          <RoleRoute role="ADMIN">
            <BillingLedgerPage />
          </RoleRoute>
        ),
      },
      {
        path: 'admin/ai-accuracy',
        element: (
          <RoleRoute role="ADMIN">
            <AiAccuracyPage />
          </RoleRoute>
        ),
      },
      {
        path: 'admin/roles',
        element: (
          <RoleRoute role="ADMIN">
            <TeamRolesPage />
          </RoleRoute>
        ),
      },
      {
        path: 'admin/users',
        element: (
          <RoleRoute role="ADMIN">
            <UserDirectoryPage />
          </RoleRoute>
        ),
      },
      {
        path: 'admin/audit',
        element: (
          <RoleRoute role="ADMIN">
            <AuditSecurityPage />
          </RoleRoute>
        ),
      },
    ],
  },
  // 3. Fallback catch-all
  {
    path: '*',
    element: <RoleRedirect />,
  },
]);

export default function App() {
  const dispatch = useAppDispatch();
  const activeThemeId = useAppSelector((state) => state.theme.activeThemeId);
  const themeConfig = useMemo(() => {
    const def = resolveThemeDefinition(activeThemeId);
    return createAntdThemeConfig(def);
  }, [activeThemeId]);

  useEffect(() => {
    const def = resolveThemeDefinition(activeThemeId);
    applyThemeToDocument(def);
  }, [activeThemeId]);

  // Hydrate authenticated user from backend on startup if a JWT exists
  useEffect(() => {
    const token = getAccessToken();
    if (!token) return;
    authService
      .getCurrentUser()
      .then(async (userRes) => {
        const session = userResponseToSession(userRes);
        dispatch(loginAsUser(session));
        if (!session.modules || session.modules.length === 0) {
          try {
            const mods = await authService.getMyModules();
            dispatch(setUserModules(mods));
          } catch {
            // fallback safely to permissions present on session
          }
        }
      })
      .catch(() => {
        dispatch(logout());
      });
  }, [dispatch]);

  return (
    <ConfigProvider theme={themeConfig}>
      <RouterProvider router={router} />
    </ConfigProvider>
  );
}
