// src/components/retailer/dashboard/StorageTankOverview.tsx
import React from 'react';
import { Card, Col, Empty, Flex, Row, Tag, Typography } from 'antd';
import { Database } from 'lucide-react';
import { StorageTankCard } from './StorageTankCard';
import type { DashboardTankModel } from '../../../types/retailerDashboard';

const { Text } = Typography;

interface StorageTankOverviewProps {
  tanks: DashboardTankModel[];
  onInspectTank: (tank: DashboardTankModel) => void;
  onRaiseFuelRequest: (tank: DashboardTankModel) => void;
}

export const StorageTankOverview: React.FC<StorageTankOverviewProps> = ({
  tanks,
  onInspectTank,
  onRaiseFuelRequest,
}) => {
  return (
    <Card
      size="small"
      style={{ borderRadius: 10 }}
      title={
        <Flex align="center" gap={8}>
          <Database size={17} color="var(--primary-color)" />
          <span>Storage Tank Inventory Overview</span>
          <Tag style={{ margin: 0 }}>{tanks.length} Configured</Tag>
        </Flex>
      }
      extra={
        <Flex gap={8} wrap="wrap" align="center">
          <Tag color="success" style={{ margin: 0 }}>Green: Available Above Cutoff</Tag>
          <Tag color="error" style={{ margin: 0 }}>Red: Cutoff Zone</Tag>
          <Text type="secondary" style={{ fontSize: 12 }}>Click a tank for full history</Text>
        </Flex>
      }
    >
      {tanks.length === 0 ? (
        <Empty description="No storage tanks configured for this station" />
      ) : (
        <Row gutter={[14, 14]}>
          {tanks.map((tank) => (
            <Col xs={24} md={12} xl={8} key={tank.id}>
              <StorageTankCard
                tank={tank}
                onInspectTank={onInspectTank}
                onRaiseFuelRequest={onRaiseFuelRequest}
              />
            </Col>
          ))}
        </Row>
      )}
    </Card>
  );
};
