// src/components/retailer/dashboard/TankDetailsDrawer.tsx
import React, { useState } from 'react';
import {
  Alert,
  Button,
  Descriptions,
  Divider,
  Drawer,
  Empty,
  InputNumber,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd';
import { Droplet, Settings, Truck } from 'lucide-react';
import { StorageTankVisualization } from './StorageTankVisualization';
import type { RefillOrderResponse } from '../../../types/api';
import type { DashboardPumpModel, DashboardTankModel } from '../../../types/retailerDashboard';

const { Text, Title } = Typography;

interface TankDetailsDrawerProps {
  tank: DashboardTankModel | null;
  pumps: DashboardPumpModel[];
  deliveries: RefillOrderResponse[];
  onClose: () => void;
  onRaiseFuelRequest: (tank: DashboardTankModel) => void;
  onLogDip: (tankId: string) => void;
  onUpdateCutoff: (tankId: string, cutoffLiters: number) => void;
}

export const TankDetailsDrawer: React.FC<TankDetailsDrawerProps> = ({
  tank,
  pumps,
  deliveries,
  onClose,
  onRaiseFuelRequest,
  onLogDip,
  onUpdateCutoff,
}) => {
  const [editingCutoff, setEditingCutoff] = useState<number | null>(null);

  if (!tank) return null;

  const associatedPumps = pumps
    .map((pump) => ({
      ...pump,
      tankNozzles: pump.nozzles.filter((n) => n.tankId === tank.id),
    }))
    .filter((pump) => pump.tankNozzles.length > 0);

  const tankDeliveries = deliveries.filter(
    (d) => d.tankId === tank.id || d.fuelType === tank.fuelType
  );

  return (
    <Drawer
      open={Boolean(tank)}
      onClose={() => {
        setEditingCutoff(null);
        onClose();
      }}
      title={`${tank.tankCode} — ${tank.tankName} (${tank.fuelLabel})`}
      width={660}
      extra={
        <Space>
          <Button size="small" icon={<Droplet size={13} />} onClick={() => onLogDip(tank.id)}>
            Record Dip
          </Button>
          <Button
            size="small"
            type="primary"
            danger={tank.status === 'Low Stock'}
            icon={<Truck size={13} />}
            onClick={() => onRaiseFuelRequest(tank)}
          >
            Raise Fuel Request
          </Button>
        </Space>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <StorageTankVisualization
          tankId={`${tank.id}-drawer`}
          tankLabel={tank.tankCode}
          fuelLabel={tank.fuelLabel}
          currentStockLiters={tank.currentStockLiters}
          capacityLiters={tank.capacityLiters}
          cutoffLiters={tank.cutoffLiters}
          height={186}
        />

        {tank.discrepancyNotes.length > 0 && (
          <Alert
            type={tank.status === 'Low Stock' ? 'error' : 'warning'}
            showIcon
            message="Tank Attention Notes"
            description={tank.discrepancyNotes.join(' ')}
          />
        )}

        <Descriptions bordered column={{ xs: 1, sm: 2 }} size="small">
          <Descriptions.Item label="Tank Status">
            <Tag color={tank.status === 'Low Stock' ? 'error' : 'success'}>{tank.status}</Tag>
          </Descriptions.Item>
          <Descriptions.Item label="Data Classification">
            <Tag color="blue">{tank.stockTypeLabel}</Tag>
          </Descriptions.Item>
          <Descriptions.Item label="Current Stock">
            <Text strong>{tank.currentStockLiters.toLocaleString('en-IN')} L ({tank.filledPercentage}%)</Text>
          </Descriptions.Item>
          <Descriptions.Item label="Total Capacity">
            {tank.capacityLiters.toLocaleString('en-IN')} L
          </Descriptions.Item>
          <Descriptions.Item label="Cutoff Level">
            <Space size={6}>
              {editingCutoff === null ? (
                <>
                  <Text strong>{tank.cutoffLiters.toLocaleString('en-IN')} L</Text>
                  <Button
                    size="small"
                    type="link"
                    icon={<Settings size={12} />}
                    onClick={() => setEditingCutoff(tank.cutoffLiters)}
                  >
                    Edit
                  </Button>
                </>
              ) : (
                <>
                  <InputNumber
                    size="small"
                    min={500}
                    max={tank.capacityLiters}
                    value={editingCutoff}
                    onChange={(v) => setEditingCutoff(v ?? tank.cutoffLiters)}
                    style={{ width: 100 }}
                  />
                  <Button
                    size="small"
                    type="primary"
                    onClick={() => {
                      onUpdateCutoff(tank.id, editingCutoff);
                      setEditingCutoff(null);
                    }}
                  >
                    Save
                  </Button>
                </>
              )}
            </Space>
          </Descriptions.Item>
          <Descriptions.Item label="Fuel Above Cutoff">
            {tank.aboveCutoffLiters.toLocaleString('en-IN')} L
          </Descriptions.Item>
          <Descriptions.Item label="Remaining Storage">
            {tank.remainingCapacityLiters.toLocaleString('en-IN')} L
          </Descriptions.Item>
          <Descriptions.Item label="Physical Min Level">
            {tank.minOperationalLiters.toLocaleString('en-IN')} L
          </Descriptions.Item>
          <Descriptions.Item label="Latest Manual Dip">
            {tank.manualDipLiters != null
              ? `${tank.manualDipLiters.toLocaleString('en-IN')} L (${tank.manualDipMm ?? '—'} mm) at ${tank.manualDipAt || '—'}`
              : 'Not recorded'}
          </Descriptions.Item>
          <Descriptions.Item label="Latest Sensor Dip">
            {tank.sensorAvailable && tank.sensorDipLiters != null
              ? `${tank.sensorDipLiters.toLocaleString('en-IN')} L (${tank.sensorDipMm ?? '—'} mm) at ${tank.sensorDipAt || '—'}`
              : 'Sensor Unavailable'}
          </Descriptions.Item>
        </Descriptions>

        <Divider style={{ margin: '4px 0' }} />

        <div>
          <Title level={5} style={{ marginBottom: 8 }}>Associated Pumps &amp; Nozzles</Title>
          {associatedPumps.length === 0 ? (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No nozzles mapped to this tank" />
          ) : (
            <Space direction="vertical" style={{ width: '100%' }} size={6}>
              {associatedPumps.map((pump) => (
                <div
                  key={pump.id}
                  style={{
                    padding: '8px 10px',
                    borderRadius: 6,
                    border: '1px solid var(--border-color)',
                    background: 'var(--bg-primary)',
                  }}
                >
                  <Text strong>{pump.pumpName}</Text>
                  <div style={{ marginTop: 4 }}>
                    <Space wrap size={[6, 6]}>
                      {pump.tankNozzles.map((n) => (
                        <Tag key={n.id} color={n.isActive ? 'blue' : 'default'}>
                          {n.pointCode} — {n.name}
                        </Tag>
                      ))}
                    </Space>
                  </div>
                </div>
              ))}
            </Space>
          )}
        </div>

        <div>
          <Title level={5} style={{ marginBottom: 8 }}>Reading History</Title>
          {tank.readingHistory.length === 0 ? (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No dip or sensor history available" />
          ) : (
            <Table
              rowKey="id"
              size="small"
              pagination={{ pageSize: 5 }}
              dataSource={tank.readingHistory}
              columns={[
                { title: 'Timestamp', dataIndex: 'timestamp' },
                {
                  title: 'Source',
                  dataIndex: 'source',
                  render: (s) => <Tag color={s === 'ATG Sensor' ? 'blue' : 'green'}>{s}</Tag>,
                },
                {
                  title: 'Volume (L)',
                  dataIndex: 'volumeLiters',
                  render: (v: number) => <Text strong>{v.toLocaleString('en-IN')} L</Text>,
                },
                {
                  title: 'Raw Dip (mm)',
                  dataIndex: 'rawDipMm',
                  render: (v?: number) => (v != null ? `${v} mm` : '—'),
                },
                { title: 'Recorded By', dataIndex: 'recordedBy' },
              ]}
            />
          )}
        </div>

        <div>
          <Title level={5} style={{ marginBottom: 8 }}>Recent Fuel Deliveries</Title>
          {tankDeliveries.length === 0 ? (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No recent refill deliveries for this fuel type" />
          ) : (
            <Table
              rowKey="id"
              size="small"
              pagination={false}
              dataSource={tankDeliveries}
              columns={[
                { title: 'Order', dataIndex: 'orderCode' },
                {
                  title: 'Quantity',
                  render: (_, r) => `${Number(r.deliveredQuantityLiters ?? r.requestedQuantityLiters).toLocaleString('en-IN')} L`,
                },
                { title: 'Status', dataIndex: 'status', render: (s) => <Tag>{s}</Tag> },
              ]}
            />
          )}
        </div>
      </div>
    </Drawer>
  );
};
