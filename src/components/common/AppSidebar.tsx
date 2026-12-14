import React, { useEffect, useState } from 'react';
import { Drawer, Layout, Menu, Tooltip, type MenuProps } from 'antd';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  AddCircleIcon,
  AlertCircleIcon,
  Analytics01Icon,
  ArrowLeftRightIcon,
  BellIcon,
  Building02Icon,
  Calendar01Icon,
  Camera01Icon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  CreditCardIcon,
  DashboardSquare01Icon,
  Edit02Icon,
  Fuel01Icon,
  FuelStationIcon,
  KanbanIcon,
  Location01Icon,
  Message01Icon,
  RadioIcon,
  Settings01Icon,
  Shield01Icon,
  SparklesIcon,
  TruckDeliveryIcon,
  UserCheck01Icon,
  UserGroupIcon,
} from './hugeIcons';
import { ChevronLeft } from 'lucide-react';
import { useAppSelector } from '../../redux/hooks';
import { FuelCastLogo } from '../FuelCastLogo';
import { HugeIcon } from './HugeIcon';
import { canApproveCorrections, hasModule } from '../../utils/permissions';
import styles from './AppSidebar.module.css';

const { Sider } = Layout;

interface AppSidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  isMobile?: boolean;
  mobileOpen?: boolean;
  onMobileClose?: () => void;
}

interface SidebarNavItem {
  key: string;
  icon: React.ReactNode;
  label: string;
  moduleKey?: string;
  visible?: boolean;
  children?: SidebarNavItem[];
}

type AntMenuItem = Required<MenuProps>['items'][number];

const SHIFT_CHILD_ROUTES = new Set([
  '/dealer/nozzles',
  '/dealer/staff',
  '/dealer/shifts',
  '/dealer/handovers',
  '/dealer/approvals',
  '/dealer/daily-sales',
  '/dealer/inventory',
]);

export const AppSidebar: React.FC<AppSidebarProps> = ({
  collapsed,
  onToggleCollapse,
  isMobile = false,
  mobileOpen = false,
  onMobileClose,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const currentUser = useAppSelector((state) => state.auth.user);
  const role = currentUser?.role || 'DISTRIBUTOR';
  const hasBackendModules = (currentUser?.modules?.length || 0) > 0;
  const allowApprovals = canApproveCorrections(currentUser);
  const [openKeys, setOpenKeys] = useState<string[]>(() =>
    SHIFT_CHILD_ROUTES.has(location.pathname) ? ['shift-operations'] : []
  );

  const filterByModules = (items: SidebarNavItem[]): AntMenuItem[] =>
    items.reduce<AntMenuItem[]>((acc, item) => {
      if (item.visible === false) return acc;
      if (item.children) {
        const filteredChildren = filterByModules(item.children);
        if (filteredChildren.length === 0) return acc;
        acc.push({
          key: item.key,
          icon: item.icon,
          label: item.label,
          children: filteredChildren,
        });
        return acc;
      }
      if (hasBackendModules && item.moduleKey && !hasModule(currentUser, item.moduleKey)) {
        return acc;
      }
      acc.push({ key: item.key, icon: item.icon, label: item.label });
      return acc;
    }, []);

  // 1. Dealer / Retailer Navigation Items (with Shift Operations grouped under a collapsible category)
  const dealerMenuItems = filterByModules([
    { key: '/dealer/dashboard', icon: <HugeIcon icon={DashboardSquare01Icon} />, label: 'Dashboard', moduleKey: 'DASHBOARD' },
    {
      key: 'shift-operations',
      icon: <HugeIcon icon={Clock01Icon} />,
      label: 'Shift Operations',
      children: [
        { key: '/dealer/nozzles', icon: <HugeIcon icon={FuelStationIcon} />, label: 'Nozzle Management', moduleKey: 'STATION_PROFILE' },
        { key: '/dealer/staff', icon: <HugeIcon icon={UserGroupIcon} />, label: 'Staff Management', moduleKey: 'STAFF_MANAGEMENT' },
        { key: '/dealer/shifts', icon: <HugeIcon icon={Clock01Icon} />, label: 'Shift Configuration', moduleKey: 'STAFF_MANAGEMENT' },
        { key: '/dealer/handovers', icon: <HugeIcon icon={ArrowLeftRightIcon} />, label: 'Shift Handovers', moduleKey: 'SHIFTS_READINGS' },
        { key: '/dealer/approvals', icon: <HugeIcon icon={CheckmarkCircle02Icon} />, label: 'Reading Approvals', moduleKey: 'SHIFTS_READINGS', visible: allowApprovals },
        { key: '/dealer/daily-sales', icon: <HugeIcon icon={Analytics01Icon} />, label: 'Daily Sales', moduleKey: 'SHIFTS_READINGS' },
        { key: '/dealer/inventory', icon: <HugeIcon icon={Fuel01Icon} />, label: 'Inventory & Reorder', moduleKey: 'SHIFTS_READINGS' },
      ],
    },
    { key: '/dealer/forecast', icon: <HugeIcon icon={SparklesIcon} />, label: 'AI Fuel Forecast', moduleKey: 'AI_FUEL_FORECAST' },
    { key: '/dealer/orders', icon: <HugeIcon icon={KanbanIcon} />, label: 'Refill Deliveries', moduleKey: 'REFILL_DELIVERIES' },
    { key: '/dealer/stations/new', icon: <HugeIcon icon={AddCircleIcon} />, label: 'Add Pump Station', moduleKey: 'STATION_NETWORK' },
    { key: '/dealer/complaints', icon: <HugeIcon icon={AlertCircleIcon} />, label: 'Delivery Disputes', moduleKey: 'DELIVERY_DISPUTES' },
    { key: '/dealer/alerts', icon: <HugeIcon icon={BellIcon} />, label: 'Station Alerts', moduleKey: 'STATION_ALERTS' },
    { key: '/dealer/profile', icon: <HugeIcon icon={Building02Icon} />, label: 'Station Profile & Depot', moduleKey: 'STATION_PROFILE' },
  ]);

  // 2. Staff / Bunk Manager Navigation Items
  const staffMenuItems = filterByModules([
    { key: '/staff/readings', icon: <HugeIcon icon={Camera01Icon} />, label: 'OCR Meter Readings', moduleKey: 'SHIFTS_READINGS' },
    { key: '/staff/handovers', icon: <HugeIcon icon={ArrowLeftRightIcon} />, label: 'Shift Handovers', moduleKey: 'SHIFTS_READINGS' },
    { key: '/staff/edit-requests', icon: <HugeIcon icon={Edit02Icon} />, label: 'Reading Edit Requests', moduleKey: 'SHIFTS_READINGS' },
    { key: '/staff/handover-monitoring', icon: <HugeIcon icon={Shield01Icon} />, label: 'Handover Monitoring', visible: allowApprovals },
    { key: '/staff/approvals', icon: <HugeIcon icon={CheckmarkCircle02Icon} />, label: 'Reading Approvals', visible: allowApprovals },
  ]);

  // 3. Distributor Regional Network Navigation Items
  const distributorMenuItems = filterByModules([
    { key: '/distributor/dashboard', icon: <HugeIcon icon={DashboardSquare01Icon} />, label: 'Dashboard', moduleKey: 'DASHBOARD' },
    { key: '/distributor/dashboard/map', icon: <HugeIcon icon={Location01Icon} />, label: 'Network Map', moduleKey: 'NETWORK_MAP' },
    { key: '/distributor/pumps/pump-1', icon: <HugeIcon icon={Fuel01Icon} />, label: 'Station Tanks', moduleKey: 'STATION_TANKS' },
    { key: '/distributor/orders', icon: <HugeIcon icon={KanbanIcon} />, label: 'Refill Pipeline', moduleKey: 'REFILL_PIPELINE' },
    { key: '/distributor/profile', icon: <HugeIcon icon={TruckDeliveryIcon} />, label: 'Tanker Fleet', moduleKey: 'TANKER_FLEET' },
    { key: '/distributor/clients', icon: <HugeIcon icon={UserGroupIcon} />, label: 'Retailer Management', moduleKey: 'RETAILER_MANAGEMENT' },
    { key: '/distributor/complaints', icon: <HugeIcon icon={AlertCircleIcon} />, label: 'Retailer Assistance', moduleKey: 'RETAILER_ASSISTANCE' },
    { key: '/distributor/calendar', icon: <HugeIcon icon={Calendar01Icon} />, label: 'Refill Schedule', moduleKey: 'REFILL_SCHEDULE' },
  ]);

  // 4. Admin Global SaaS Navigation Items
  const adminMenuItems = filterByModules([
    { key: '/admin/dashboard', icon: <HugeIcon icon={Shield01Icon} />, label: 'Platform Overview', moduleKey: 'DASHBOARD' },
    { key: '/admin/pumps', icon: <HugeIcon icon={Fuel01Icon} />, label: 'All Pumps Registry', moduleKey: 'ALL_PUMPS_REGISTRY' },
    { key: '/admin/distributors', icon: <HugeIcon icon={Building02Icon} />, label: 'Distributor Directory', moduleKey: 'DISTRIBUTOR_DIRECTORY' },
    { key: '/admin/connections', icon: <HugeIcon icon={RadioIcon} />, label: 'Data Connections', moduleKey: 'DATA_CONNECTIONS' },
    { key: '/admin/settings', icon: <HugeIcon icon={Settings01Icon} />, label: 'Master Settings', moduleKey: 'MASTER_SETTINGS' },
    { key: '/admin/notifications', icon: <HugeIcon icon={Message01Icon} />, label: 'WhatsApp Hub', moduleKey: 'WHATSAPP_HUB' },
    { key: '/admin/billing', icon: <HugeIcon icon={CreditCardIcon} />, label: 'Billing & Ledger', moduleKey: 'BILLING_LEDGER' },
    { key: '/admin/ai-accuracy', icon: <HugeIcon icon={Analytics01Icon} />, label: 'AI Forecast Accuracy', moduleKey: 'AI_FORECAST_ACCURACY' },
    { key: '/admin/roles', icon: <HugeIcon icon={UserCheck01Icon} />, label: 'Team & Roles', moduleKey: 'ROLES_RBAC' },
    { key: '/admin/users', icon: <HugeIcon icon={UserGroupIcon} />, label: 'User Directory', moduleKey: 'USERS' },
    { key: '/admin/audit', icon: <HugeIcon icon={Clock01Icon} />, label: 'Audit & Compliance', moduleKey: 'AUDIT_COMPLIANCE' },
  ]);

  const menuItems =
    role === 'ADMIN'
      ? adminMenuItems
      : role === 'DEALER'
        ? dealerMenuItems
        : role === 'STAFF'
          ? staffMenuItems
          : distributorMenuItems;

  const roleMeta = {
    ADMIN: {
      badge: 'Platform Administrator',
      name: currentUser?.tenantName || 'FuelCast Global SaaS',
      className: styles.personaAdmin,
      letter: 'A',
      icon: <HugeIcon icon={Shield01Icon} size={16} />,
    },
    DISTRIBUTOR: {
      badge: 'Regional Distributor',
      name: currentUser?.tenantName || 'Krishna Petroleum',
      className: styles.personaDistributor,
      letter: 'D',
      icon: <HugeIcon icon={Building02Icon} size={16} />,
    },
    DEALER: {
      badge: 'Station Retailer',
      name: currentUser?.stationName || 'Sharma Fuels',
      className: styles.personaDealer,
      letter: 'R',
      icon: <HugeIcon icon={FuelStationIcon} size={16} />,
    },
    STAFF: {
      badge: currentUser?.isBunkManager ? 'Bunk Manager' : 'Station Staff',
      name: currentUser?.name || 'Station Attendant',
      className: styles.personaDealer,
      letter: currentUser?.isBunkManager ? 'M' : 'S',
      icon: <HugeIcon icon={Camera01Icon} size={16} />,
    },
  }[role];

  useEffect(() => {
    if (!collapsed && SHIFT_CHILD_ROUTES.has(location.pathname)) {
      void Promise.resolve().then(() => {
        setOpenKeys((prev) => (prev.includes('shift-operations') ? prev : [...prev, 'shift-operations']));
      });
    }
  }, [collapsed, location.pathname]);

  const sidebarBody = (forceExpanded: boolean) => (
    <>
      {/* Brand Header with FuelCast Logo on Left and Collapse Toggle on Right */}
      <div className={`${styles.logoContainer} ${!forceExpanded && collapsed ? styles.collapsedLogo : ''}`}>
        {forceExpanded || !collapsed ? (
          <>
            <div className={styles.logoWrapper}>
              <FuelCastLogo size="sm" iconOnly={false} showTagline={false} />
            </div>
            {!isMobile && (
              <button
                type="button"
                onClick={onToggleCollapse}
                className={styles.topCollapseBtn}
                title="Collapse Sidebar"
                aria-label="Collapse Sidebar"
              >
                <ChevronLeft size={16} />
              </button>
            )}
          </>
        ) : (
          <Tooltip title="Expand Sidebar" placement="right">
            <button
              type="button"
              onClick={onToggleCollapse}
              className={styles.collapsedExpandBtn}
              aria-label="Expand Sidebar"
            >
              <FuelCastLogo size="sm" iconOnly={true} showTagline={false} />
            </button>
          </Tooltip>
        )}
      </div>

      {/* Role / Persona Banner */}
      {forceExpanded || !collapsed ? (
        <div className={styles.personaContainer}>
          <div className={styles.personaCard}>
            <div className={`${styles.personaIcon} ${roleMeta.className}`}>
              {roleMeta.icon}
            </div>
            <div className={styles.personaMeta}>
              <span className={styles.personaRoleBadge}>{roleMeta.badge}</span>
              <span className={styles.personaName} title={roleMeta.name}>
                {roleMeta.name}
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className={styles.collapsedPersonaPill}>
          <Tooltip title={`${roleMeta.badge} • ${roleMeta.name}`} placement="right">
            <div className={`${styles.collapsedPersonaDot} ${roleMeta.className}`}>
              {roleMeta.letter}
            </div>
          </Tooltip>
        </div>
      )}

      {/* Navigation Menu (Strictly scoped to the logged-in user's role) */}
      <div className={styles.menuScrollArea}>
        <Menu
          mode="inline"
          selectedKeys={[location.pathname]}
          openKeys={!forceExpanded && collapsed ? [] : openKeys}
          onOpenChange={(keys) => setOpenKeys(keys)}
          onClick={({ key }) => {
            if (key.startsWith('/')) {
              navigate(key);
              if (isMobile && onMobileClose) onMobileClose();
            }
          }}
          items={menuItems}
          className={styles.menu}
        />
      </div>
    </>
  );

  if (isMobile) {
    return (
      <Drawer
        placement="left"
        open={mobileOpen}
        onClose={onMobileClose}
        width={260}
        styles={{ body: { padding: 0, background: 'var(--bg-secondary)', display: 'flex', flexDirection: 'column' } }}
        closable={false}
      >
        {sidebarBody(true)}
      </Drawer>
    );
  }

  return (
    <Sider
      collapsible
      collapsed={collapsed}
      trigger={null}
      width={256}
      collapsedWidth={68}
      className={styles.sider}
    >
      {sidebarBody(false)}
    </Sider>
  );
};

export default AppSidebar;
