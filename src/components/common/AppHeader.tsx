import React from 'react';
import { Avatar, Dropdown, Space, Badge } from 'antd';
import { Menu as MenuIcon } from 'lucide-react';
import { BellIcon, Logout01Icon, User02Icon } from './hugeIcons';
import { useNavigate } from 'react-router-dom';
import { useAppSelector, useAppDispatch } from '../../redux/hooks';
import { logout } from '../../redux/slices/authSlice';
import { authService } from '../../services/authService';
import ThemeToggle from '../ThemeToggle';
import { HugeIcon } from './HugeIcon';
import styles from './AppHeader.module.css';

interface AppHeaderProps {
  isMobile?: boolean;
  onOpenMobileMenu?: () => void;
}

export const AppHeader: React.FC<AppHeaderProps> = ({ isMobile = false, onOpenMobileMenu }) => {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const currentUser = useAppSelector((state) => state.auth.user);
  const activeRole = currentUser?.role || 'DISTRIBUTOR';

  const handleLogout = async () => {
    await authService.logout();
    dispatch(logout());
    navigate('/login');
  };

  const getProfilePath = () => {
    if (activeRole === 'ADMIN') return '/admin/roles';
    if (activeRole === 'DEALER') return '/dealer/profile';
    if (activeRole === 'STAFF') return '/staff/readings';
    return '/distributor/profile';
  };

  const getAlertsPath = () => {
    if (activeRole === 'DEALER') return '/dealer/alerts';
    if (activeRole === 'ADMIN') return '/admin/notifications';
    if (activeRole === 'STAFF') return '/staff/handovers';
    return '/distributor/alerts';
  };

  const userMenuItems = [
    {
      key: 'user-header',
      label: (
        <div style={{ padding: '4px 0' }}>
          <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{currentUser?.name}</div>
          <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
            {currentUser?.title} • {currentUser?.tenantName}
          </div>
        </div>
      ),
      disabled: true,
    },
    { type: 'divider' as const },
    {
      key: 'profile',
      icon: <HugeIcon icon={User02Icon} size={15} />,
      label: 'Account Profile',
      onClick: () => navigate(getProfilePath()),
    },
    {
      key: 'alerts',
      icon: <HugeIcon icon={BellIcon} size={15} />,
      label: activeRole === 'STAFF' ? 'My Handovers' : 'Alerts & Messages',
      onClick: () => navigate(getAlertsPath()),
    },
    { type: 'divider' as const },
    {
      key: 'logout',
      icon: <HugeIcon icon={Logout01Icon} size={15} />,
      label: 'Sign Out',
      danger: true,
      onClick: handleLogout,
    },
  ];

  return (
    <header className={styles.header} style={{ justifyContent: isMobile ? 'space-between' : 'flex-end' }}>
      {isMobile && (
        <button
          type="button"
          className={styles.iconBtn}
          aria-label="Open Navigation Menu"
          onClick={onOpenMobileMenu}
        >
          <MenuIcon size={20} />
        </button>
      )}
      {/* Right-aligned Header Controls: Theme Toggle, Notifications, User Profile & Sign Out */}
      <div className={styles.rightSection}>
        {/* Dark / Light Mode Switcher */}
        <ThemeToggle />

        {/* Notifications Icon with Unread Badge */}
        <button
          type="button"
          className={styles.iconBtn}
          aria-label="Alerts"
          onClick={() => navigate(getAlertsPath())}
          title={activeRole === 'STAFF' ? 'Shift Handovers' : 'Notifications & Alerts'}
        >
          <Badge dot size="small" offset={[-2, 2]}>
            <HugeIcon icon={BellIcon} size={20} />
          </Badge>
        </button>

        {/* User Dropdown */}
        <Dropdown menu={{ items: userMenuItems }} trigger={['click']} placement="bottomRight">
          <Space className={styles.userProfile}>
            <Avatar
              style={{
                backgroundColor:
                  activeRole === 'ADMIN'
                    ? '#7c3aed'
                    : activeRole === 'DEALER'
                      ? '#059669'
                      : activeRole === 'STAFF'
                        ? '#0284c7'
                        : 'var(--primary-color)',
                fontWeight: 700,
              }}
            >
              {currentUser?.name?.[0] || 'U'}
            </Avatar>
            <div className={styles.userInfo}>
              <span className={styles.userName}>{currentUser?.name}</span>
              <span className={styles.userRole}>
                {currentUser?.role === 'ADMIN'
                  ? 'Platform Super Admin'
                  : currentUser?.role === 'DEALER'
                    ? 'Station Retailer'
                    : currentUser?.role === 'STAFF'
                      ? currentUser.isBunkManager
                        ? 'Bunk Manager'
                        : 'Station Staff'
                      : 'Regional Distributor'}
              </span>
            </div>
          </Space>
        </Dropdown>
      </div>
    </header>
  );
};

export default AppHeader;
