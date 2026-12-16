// src/components/retailer/dashboard/PumpOverview.tsx
import React from 'react';
import { Card, Col, Empty, Flex, Row, Tag, Typography } from 'antd';
import { Fuel } from 'lucide-react';
import { PumpCard } from './PumpCard';
import type { DashboardPumpModel } from '../../../types/retailerDashboard';

const { Text } = Typography;

interface PumpOverviewProps {
  pumps: DashboardPumpModel[];
  onSelectPump: (pump: DashboardPumpModel) => void;
}

export const PumpOverview: React.FC<PumpOverviewProps> = ({ pumps, onSelectPump }) => {
  return (
    <Card
      size="small"
      style={{ borderRadius: 10 }}
      title={
        <Flex align="center" gap={8}>
          <Fuel size={17} color="var(--primary-color)" />
          <span>Pump Overview</span>
          <Tag style={{ margin: 0 }}>{pumps.length} Pumps</Tag>
        </Flex>
      }
      extra={
        <Text type="secondary" style={{ fontSize: 12 }}>
          Click a pump to inspect nozzles, tanks, and meter readings
        </Text>
      }
    >
      {pumps.length === 0 ? (
        <Empty description="No dispensing pumps or nozzles configured for this station" />
      ) : (
        <Row gutter={[14, 14]}>
          {pumps.map((pump) => (
            <Col xs={24} md={12} xl={8} key={pump.id}>
              <PumpCard pump={pump} onSelectPump={onSelectPump} />
            </Col>
          ))}
        </Row>
      )}
    </Card>
  );
};
