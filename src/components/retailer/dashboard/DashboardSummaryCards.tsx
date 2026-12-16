// src/components/retailer/dashboard/DashboardSummaryCards.tsx
import React from 'react';
import { Card, Col, Flex, Row, Statistic, Tag, Typography } from 'antd';
import { AlertTriangle, Database, Droplets, Fuel } from 'lucide-react';
import type { RetailerDashboardData } from '../../../types/retailerDashboard';

const { Text } = Typography;

interface DashboardSummaryCardsProps {
  totals: RetailerDashboardData['totals'];
}

export const DashboardSummaryCards: React.FC<DashboardSummaryCardsProps> = ({ totals }) => {
  return (
    <Row gutter={[14, 14]}>
      <Col xs={24} sm={12} lg={6}>
        <Card size="small" style={{ height: '100%', borderRadius: 10 }}>
          <Flex justify="space-between" align="flex-start">
            <Statistic
              title="Total Storage Tanks"
              value={totals.totalTanks}
              valueStyle={{ fontSize: 24, fontWeight: 700 }}
            />
            <Database size={18} color="var(--primary-color)" />
          </Flex>
          <Flex gap={6} wrap="wrap" style={{ marginTop: 8 }}>
            <Tag color="success" style={{ margin: 0 }}>{totals.normalTanks} Normal</Tag>
            <Tag color={totals.lowStockTanks > 0 ? 'error' : 'default'} style={{ margin: 0 }}>
              {totals.lowStockTanks} Low Stock
            </Tag>
          </Flex>
        </Card>
      </Col>

      <Col xs={24} sm={12} lg={6}>
        <Card size="small" style={{ height: '100%', borderRadius: 10 }}>
          <Flex justify="space-between" align="flex-start">
            <Statistic
              title="Total Pumps"
              value={totals.totalPumps}
              valueStyle={{ fontSize: 24, fontWeight: 700 }}
            />
            <Fuel size={18} color="#2563eb" />
          </Flex>
          <Flex gap={8} align="center" style={{ marginTop: 8 }}>
            <Text type="secondary" style={{ fontSize: 12 }}>
              <strong style={{ color: 'var(--text-primary)' }}>{totals.totalNozzles}</strong> Configured Nozzles
            </Text>
            <Tag color="blue" style={{ margin: 0 }}>{totals.activePumps} Active</Tag>
          </Flex>
        </Card>
      </Col>

      <Col xs={24} sm={12} lg={6}>
        <Card size="small" style={{ height: '100%', borderRadius: 10 }}>
          <Flex justify="space-between" align="flex-start">
            <Statistic
              title="Fuel Testing"
              value={totals.testingTotalLiters}
              suffix="L"
              valueStyle={{
                fontSize: 24,
                fontWeight: 700,
                color: totals.testingExcessLiters > 0 ? '#dc2626' : 'var(--text-primary)',
              }}
            />
            <AlertTriangle size={18} color={totals.testingExcessLiters > 0 ? '#dc2626' : '#64748b'} />
          </Flex>
          <Flex gap={8} wrap="wrap" style={{ marginTop: 8 }}>
            <Text type="secondary" style={{ fontSize: 12 }}>
              Authorized: <strong style={{ color: '#16a34a' }}>{totals.testingAuthorizedLiters} L</strong>
            </Text>
            <Text type="secondary" style={{ fontSize: 12 }}>|</Text>
            <Text type="secondary" style={{ fontSize: 12 }}>
              Excess: <strong style={{ color: totals.testingExcessLiters > 0 ? '#dc2626' : 'var(--text-primary)' }}>{totals.testingExcessLiters} L</strong>
            </Text>
          </Flex>
        </Card>
      </Col>

      <Col xs={24} sm={12} lg={6}>
        <Card size="small" style={{ height: '100%', borderRadius: 10 }}>
          <Flex justify="space-between" align="flex-start">
            <Statistic
              title="Evaporation Loss"
              value={totals.evaporationReportedLiters}
              suffix="L"
              valueStyle={{ fontSize: 24, fontWeight: 700 }}
            />
            <Droplets size={18} color="#d97706" />
          </Flex>
          <Flex gap={8} wrap="wrap" style={{ marginTop: 8 }}>
            <Text type="secondary" style={{ fontSize: 12 }}>
              Verified: <strong style={{ color: '#16a34a' }}>{totals.evaporationVerifiedLiters} L</strong>
            </Text>
            <Text type="secondary" style={{ fontSize: 12 }}>|</Text>
            <Text type="secondary" style={{ fontSize: 12 }}>
              Pending: <strong style={{ color: totals.evaporationPendingLiters > 0 ? '#d97706' : 'var(--text-primary)' }}>{totals.evaporationPendingLiters} L</strong>
            </Text>
          </Flex>
        </Card>
      </Col>
    </Row>
  );
};
