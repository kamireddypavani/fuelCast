// src/components/retailer/dashboard/DipReadingComparison.tsx
import React from 'react';
import { Card, Empty, Flex, Table, Tag, Tooltip, Typography } from 'antd';
import { Droplet } from 'lucide-react';
import { getDipStatusColor } from '../../../utils/tankCalculations';
import type { DipComparisonRow } from '../../../types/retailerDashboard';

const { Text } = Typography;

interface DipReadingComparisonProps {
  rows: DipComparisonRow[];
  onInspectTank: (tankId: string) => void;
}

export const DipReadingComparison: React.FC<DipReadingComparisonProps> = ({
  rows,
  onInspectTank,
}) => {
  return (
    <Card
      size="small"
      style={{ height: '100%', borderRadius: 10 }}
      title={
        <Flex align="center" gap={8}>
          <Droplet size={17} color="#2563eb" />
          <span>Dip Reading Comparison</span>
        </Flex>
      }
      extra={<Text type="secondary" style={{ fontSize: 12 }}>Tolerance: ±35 L</Text>}
    >
      {rows.length === 0 ? (
        <Empty description="No tanks available for dip comparison" />
      ) : (
        <Table
          rowKey="tankId"
          size="small"
          pagination={false}
          scroll={{ x: 640 }}
          dataSource={rows}
          onRow={(record) => ({
            onClick: () => onInspectTank(record.tankId),
            style: { cursor: 'pointer' },
          })}
          columns={[
            {
              title: 'Tank',
              key: 'tank',
              render: (_, r) => (
                <div>
                  <Text strong>{r.tankCode}</Text>
                  <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{r.tankName}</div>
                </div>
              ),
            },
            {
              title: 'Fuel Type',
              dataIndex: 'fuelLabel',
              render: (label: string) => <Tag style={{ margin: 0 }}>{label}</Tag>,
            },
            {
              title: 'Manual Dip',
              key: 'manual',
              render: (_, r) =>
                r.manualDipLiters !== null ? (
                  <div>
                    <Text strong>{r.manualDipLiters.toLocaleString('en-IN')} L</Text>
                    <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                      {r.manualDipMm != null ? `${r.manualDipMm} mm` : ''}
                      {r.manualStaffName ? ` • ${r.manualStaffName}` : ''}
                    </div>
                  </div>
                ) : (
                  <Text type="secondary" style={{ fontSize: 12 }}>Not Recorded</Text>
                ),
            },
            {
              title: 'Sensor Dip',
              key: 'sensor',
              render: (_, r) => {
                if (!r.sensorAvailable || r.sensorDipLiters === null) {
                  return <Tag color="default" style={{ margin: 0 }}>Sensor Unavailable</Tag>;
                }
                return (
                  <div>
                    <Text strong style={{ color: '#2563eb' }}>
                      {r.sensorDipLiters.toLocaleString('en-IN')} L
                    </Text>
                    <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                      {r.sensorDipMm != null ? `${r.sensorDipMm} mm` : ''}
                      {r.sensorStale ? ' • Stale' : ''}
                    </div>
                  </div>
                );
              },
            },
            {
              title: 'Difference',
              key: 'diff',
              render: (_, r) => {
                if (r.differenceLiters === null) {
                  return (
                    <Tooltip title="Volume difference requires both calibrated manual and sensor readings in litres.">
                      <Text type="secondary">—</Text>
                    </Tooltip>
                  );
                }
                const absDiff = Math.abs(r.differenceLiters);
                const color =
                  absDiff <= r.toleranceLiters
                    ? '#16a34a'
                    : absDiff <= r.toleranceLiters * 2
                      ? '#d97706'
                      : '#dc2626';
                return (
                  <Text strong style={{ color }}>
                    {r.differenceLiters > 0 ? `+${r.differenceLiters.toLocaleString('en-IN')}` : r.differenceLiters.toLocaleString('en-IN')} L
                  </Text>
                );
              },
            },
            {
              title: 'Last Updated',
              key: 'updated',
              render: (_, r) => (
                <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                  <div>M: {r.manualTimestamp || '—'}</div>
                  <div>S: {r.sensorAvailable ? r.sensorTimestamp || '—' : 'N/A'}</div>
                </div>
              ),
            },
            {
              title: 'Status',
              dataIndex: 'status',
              render: (status: DipComparisonRow['status']) => (
                <Tag color={getDipStatusColor(status)} style={{ margin: 0 }}>
                  {status}
                </Tag>
              ),
            },
          ]}
        />
      )}
    </Card>
  );
};
