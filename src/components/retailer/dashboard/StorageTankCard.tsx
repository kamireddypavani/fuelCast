// src/components/retailer/dashboard/StorageTankCard.tsx
import React from 'react';
import { Alert, Button, Card, Flex, Tag, Typography } from 'antd';
import { AlertTriangle, Clock, Truck } from 'lucide-react';
import { StorageTankVisualization } from './StorageTankVisualization';
import type { DashboardTankModel } from '../../../types/retailerDashboard';

const { Text } = Typography;

interface StorageTankCardProps {
  tank: DashboardTankModel;
  onInspectTank: (tank: DashboardTankModel) => void;
  onRaiseFuelRequest: (tank: DashboardTankModel) => void;
}

export const StorageTankCard: React.FC<StorageTankCardProps> = ({
  tank,
  onInspectTank,
  onRaiseFuelRequest,
}) => {
  const isLow = tank.status === 'Low Stock';

  return (
    <Card
      size="small"
      hoverable
      onClick={() => onInspectTank(tank)}
      style={{
        height: '100%',
        borderRadius: 10,
        borderColor: isLow ? 'rgba(220, 38, 38, 0.45)' : 'var(--border-color)',
      }}
      styles={{ body: { padding: 14, display: 'flex', flexDirection: 'column', gap: 10, height: '100%' } }}
    >
      {/* Top Identity Row */}
      <Flex justify="space-between" align="flex-start" gap={8}>
        <div>
          <Flex align="center" gap={6} wrap="wrap">
            <Text strong style={{ fontSize: 15 }}>
              {tank.tankCode} — {tank.fuelLabel}
            </Text>
          </Flex>
          <Text type="secondary" style={{ fontSize: 12 }}>
            {tank.tankName}
          </Text>
        </div>
        <Tag color={isLow ? 'error' : 'success'} style={{ margin: 0, fontWeight: 600 }}>
          {tank.status}
        </Tag>
      </Flex>

      {/* Industrial Horizontal Cylinder Visualization */}
      <StorageTankVisualization
        tankId={tank.id}
        tankLabel={tank.tankCode}
        fuelLabel={tank.fuelLabel}
        currentStockLiters={tank.currentStockLiters}
        capacityLiters={tank.capacityLiters}
        cutoffLiters={tank.cutoffLiters}
      />

      {/* Key Metrics Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '6px 12px',
          padding: '8px 10px',
          borderRadius: 8,
          background: 'var(--bg-primary)',
          border: '1px solid var(--border-color)',
          fontSize: 12,
        }}
      >
        <div>
          <Text type="secondary" style={{ fontSize: 11 }}>Current Stock</Text>
          <div style={{ fontWeight: 700, color: isLow ? '#dc2626' : '#16a34a' }}>
            {tank.currentStockLiters.toLocaleString('en-IN')} L
          </div>
        </div>
        <div>
          <Text type="secondary" style={{ fontSize: 11 }}>Total Capacity</Text>
          <div style={{ fontWeight: 600 }}>{tank.capacityLiters.toLocaleString('en-IN')} L</div>
        </div>
        <div>
          <Text type="secondary" style={{ fontSize: 11 }}>Cutoff Level</Text>
          <div style={{ fontWeight: 600 }}>{tank.cutoffLiters.toLocaleString('en-IN')} L</div>
        </div>
        <div>
          <Text type="secondary" style={{ fontSize: 11 }}>Above Cutoff</Text>
          <div style={{ fontWeight: 600 }}>{tank.aboveCutoffLiters.toLocaleString('en-IN')} L</div>
        </div>
        <div>
          <Text type="secondary" style={{ fontSize: 11 }}>Available Space</Text>
          <div style={{ fontWeight: 600 }}>{tank.remainingCapacityLiters.toLocaleString('en-IN')} L</div>
        </div>
        <div>
          <Text type="secondary" style={{ fontSize: 11 }}>Reading Source</Text>
          <div>
            <Tag color={tank.readingSource === 'ATG Sensor' ? 'blue' : tank.readingSource === 'Manual Dip' ? 'green' : 'default'} style={{ margin: 0, fontSize: 11 }}>
              {tank.readingSource}
            </Tag>
          </div>
        </div>
      </div>

      {/* Footer Timestamp & Low-Stock Warning / Request Action */}
      <Flex justify="space-between" align="center" style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
        <Flex align="center" gap={4}>
          <Clock size={12} />
          <span>{tank.lastUpdatedAt}</span>
        </Flex>
        <span>{tank.stockTypeLabel}</span>
      </Flex>

      {isLow && (
        <div
          onClick={(e) => e.stopPropagation()}
          style={{ marginTop: 'auto' }}
        >
          <Alert
            type="error"
            showIcon
            icon={<AlertTriangle size={14} />}
            message={`Below ${tank.cutoffLiters.toLocaleString('en-IN')} L cutoff`}
            action={
              <Button
                size="small"
                type="primary"
                danger
                icon={<Truck size={12} />}
                onClick={() => onRaiseFuelRequest(tank)}
              >
                Raise Fuel Request
              </Button>
            }
            style={{ padding: '6px 10px' }}
          />
        </div>
      )}
    </Card>
  );
};
