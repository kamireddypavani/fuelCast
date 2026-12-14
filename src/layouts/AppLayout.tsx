import React, { useState } from 'react';
import { Grid, Layout } from 'antd';
import { Outlet } from 'react-router-dom';
import AppSidebar from '../components/common/AppSidebar';
import AppHeader from '../components/common/AppHeader';
import styles from './AppLayout.module.css';

const { Content } = Layout;
const { useBreakpoint } = Grid;

const AppLayout: React.FC = () => {
  const screens = useBreakpoint();
  const isMobile = screens.md === false;
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const sidebarWidth = isMobile ? 0 : collapsed ? 68 : 256;

  return (
    <Layout className={styles.layout}>
      {/* 1. Left Fixed Sidebar (Drawer on mobile) */}
      <AppSidebar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed(!collapsed)}
        isMobile={isMobile}
        mobileOpen={mobileOpen}
        onMobileClose={() => setMobileOpen(false)}
      />

      {/* 2. Right Main Layout */}
      <Layout className={styles.mainLayout} style={{ marginLeft: sidebarWidth }}>
        {/* Top Header */}
        <AppHeader isMobile={isMobile} onOpenMobileMenu={() => setMobileOpen(true)} />

        {/* Dynamic Page Content */}
        <Content className={styles.content}>
          <div className={styles.contentInner}>
            <Outlet />
          </div>
        </Content>
      </Layout>
    </Layout>
  );
};

export default AppLayout;
