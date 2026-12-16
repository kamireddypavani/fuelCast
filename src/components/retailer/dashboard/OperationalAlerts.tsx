// src/components/retailer/dashboard/OperationalAlerts.tsx
import React from 'react';
import { Button, Card, Empty, Flex, Space, Tag, Typography } from 'antd';
import { AlertTriangle, Bell, CheckCircle2, Info, Truck } from 'lucide-react';
import type { OperationalDashboardAlert } from '../../../types/retailerDashboard';

const { Text } = Typography;

interface OperationalAlertsProps {
  alerts: OperationalDashboardAlert[];
  onInspectAlert: (alert: OperationalDashboardAlert) => void;
  onRaiseFuelRequestForTank: (tankId: string) => void;
}

const SEVERITY_TAG_COLOR: Record<OperationalDashboardAlert['severity'], string> = {
  CRITICAL: 'error',
  WARNING: 'warning',
  INFO: 'blue',
};

export const OperationalAlerts: React.FC<OperationalAlertsProps> = ({
  alerts,
  onInspectAlert,
  onRaiseFuelRequestForTank,
}) => {
  return (
    <Card
      size="small"
      style={{ borderRadius: 10 }}
      title={
        <Flex align="center" gap={8}>
          <Bell size={17} color={alerts.length > 0 ? '#dc2626' : '#16a34a'} />
          <span>Requires Your Attention</span>
          <Tag color={alerts.length > 0 ? 'error' : 'success'} style={{ margin: 0 }}>
            {alerts.length} Action{alerts.length === 1 ? '' : 's'}
          </Tag>
        </Flex>
      }
    >
      {alerts.length === 0 ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={
            <Space>
              <CheckCircle2 size={15} color="#16a34a" />
              <span>All tanks, dips, pumps, and testing logs are within normal operating thresholds.</span>
            </Space>
          }
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {alerts.map((alert) => {
            const borderColor =
              alert.severity === 'CRITICAL'
                ? 'rgba(220, 38, 38, 0.45)'
                : alert.severity === 'WARNING'
                  ? 'rgba(217, 119, 6, 0.4)'
                  : 'var(--border-color)';

            return (
              <div
                key={alert.id}
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 12,
                  padding: '10px 12px',
                  borderRadius: 8,
                  background: 'var(--bg-primary)',
                  border: `1px solid ${borderColor}`,
                }}
              >
                <Flex gap={10} align="flex-start" style={{ flex: 1, minWidth: 240 }}>
                  {alert.severity === 'INFO' ? (
                    <Info size={16} color="#2563eb" style={{ marginTop: 2, flexShrink: 0 }} />
                  ) : (
                    <AlertTriangle
                      size={16}
                      color={alert.severity === 'CRITICAL' ? '#dc2626' : '#d97706'}
                      style={{ marginTop: 2, flexShrink: 0 }}
                    />
                  )}
                  <div>
                    <Flex gap={8} align="center" wrap="wrap">
                      <Text strong>{alert.title}</Text>
                      <Tag color={SEVERITY_TAG_COLOR[alert.severity]} style={{ margin: 0, fontSize: 11 }}>
                        {alert.severity}
                      </Tag>
                      <Tag style={{ margin: 0, fontSize: 11 }}>{alert.entityLabel}</Tag>
                    </Flex>
                    <div style={{ fontSize: 12.5, fontWeight: 600, marginTop: 3 }}>{alert.quantityLabel}</div>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      {alert.description} • {alert.timestamp}
                    </Text>
                  </div>
                </Flex>

                <Space wrap size={6}>
                  {alert.category === 'LOW_STOCK_CUTOFF' && (
                    <Button
                      size="small"
                      type="primary"
                      danger
                      icon={<Truck size={12} />}
                      onClick={() => onRaiseFuelRequestForTank(alert.targetId)}
                    >
                      Raise Fuel Request
                    </Button>
                  )}
                  <Button size="small" onClick={() => onInspectAlert(alert)}>
                    View Details
                  </Button>
                </Space>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
};
