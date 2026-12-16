// src/components/retailer/dashboard/PumpDetailsDrawer.tsx
import React from 'react';
import { Alert, Descriptions, Divider, Drawer, Empty, Table, Tag, Typography } from 'antd';
import type { DashboardPumpModel, FuelTestingRecord } from '../../../types/retailerDashboard';

const { Text, Title } = Typography;

interface PumpDetailsDrawerProps {
  pump: DashboardPumpModel | null;
  testingRecords: FuelTestingRecord[];
  onClose: () => void;
}

export const PumpDetailsDrawer: React.FC<PumpDetailsDrawerProps> = ({
  pump,
  testingRecords,
  onClose,
}) => {
  if (!pump) return null;

  const pumpTesting = testingRecords.filter((t) => t.pumpId === pump.id);

  return (
    <Drawer
      open={Boolean(pump)}
      onClose={onClose}
      title={`${pump.pumpName} (${pump.pumpCode})`}
      width={660}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {pump.pendingDiscrepanciesCount > 0 && (
          <Alert
            type="error"
            showIcon
            message={`${pump.pendingDiscrepanciesCount} nozzle reading discrepancy requires review`}
          />
        )}

        <Descriptions bordered column={{ xs: 1, sm: 2 }} size="small">
          <Descriptions.Item label="Pump ID">{pump.pumpCode}</Descriptions.Item>
          <Descriptions.Item label="Configured Nozzles">{pump.nozzleCount}</Descriptions.Item>
          <Descriptions.Item label="Assigned Staff">{pump.assignedStaffName || 'Unassigned'}</Descriptions.Item>
          <Descriptions.Item label="Current Shift">{pump.currentShiftName || 'No Active Shift'}</Descriptions.Item>
          <Descriptions.Item label="Verification Status" span={2}>
            <Tag
              color={
                pump.verificationStatus === 'Discrepancy Flagged'
                  ? 'error'
                  : pump.verificationStatus === 'Readings Verified'
                    ? 'success'
                    : 'warning'
              }
            >
              {pump.verificationStatus}
            </Tag>
          </Descriptions.Item>
        </Descriptions>

        <Divider style={{ margin: '4px 0' }} />

        <div>
          <Title level={5} style={{ marginBottom: 8 }}>Associated Nozzles &amp; Meter Readings</Title>
          <Table
            rowKey="id"
            size="small"
            pagination={false}
            scroll={{ x: 560 }}
            dataSource={pump.nozzles}
            columns={[
              {
                title: 'Nozzle',
                key: 'nozzle',
                render: (_, n) => (
                  <div>
                    <Tag color="blue" style={{ margin: 0 }}>{n.pointCode}</Tag>
                    <div style={{ fontSize: 12, fontWeight: 600, marginTop: 2 }}>{n.name}</div>
                  </div>
                ),
              },
              { title: 'Tank', dataIndex: 'tankName' },
              { title: 'Fuel', dataIndex: 'fuelLabel' },
              {
                title: 'Opening (L)',
                dataIndex: 'openingReadingLiters',
                render: (v?: number) => (v != null ? `${v.toLocaleString('en-IN')} L` : '—'),
              },
              {
                title: 'Closing (L)',
                dataIndex: 'closingReadingLiters',
                render: (v?: number) => (v != null ? `${v.toLocaleString('en-IN')} L` : 'Pending'),
              },
              {
                title: 'Status',
                key: 'status',
                render: (_, n) => (
                  <div>
                    <Tag color={n.hasDiscrepancy ? 'error' : n.isActive ? 'success' : 'default'} style={{ margin: 0 }}>
                      {n.hasDiscrepancy ? 'Discrepancy' : n.isActive ? 'Configured' : 'Inactive'}
                    </Tag>
                    {n.discrepancyNote && (
                      <div style={{ fontSize: 11, color: '#dc2626' }}>{n.discrepancyNote}</div>
                    )}
                  </div>
                ),
              },
            ]}
          />
        </div>

        <div>
          <Title level={5} style={{ marginBottom: 8 }}>Testing Records</Title>
          {pumpTesting.length === 0 ? (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No testing records linked to this pump today" />
          ) : (
            <Table
              rowKey="id"
              size="small"
              pagination={false}
              dataSource={pumpTesting}
              columns={[
                { title: 'Nozzle', dataIndex: 'nozzleCode' },
                { title: 'Fuel', dataIndex: 'fuelLabel' },
                { title: 'Staff', dataIndex: 'staffName' },
                { title: 'Authorized', dataIndex: 'authorizedLiters', render: (v: number) => `${v} L` },
                { title: 'Actual', dataIndex: 'actualLiters', render: (v: number) => <Text strong>{v} L</Text> },
                {
                  title: 'Excess',
                  dataIndex: 'excessLiters',
                  render: (v: number) => (
                    <Tag color={v > 0 ? 'error' : 'success'} style={{ margin: 0 }}>
                      {v} L
                    </Tag>
                  ),
                },
              ]}
            />
          )}
        </div>
      </div>
    </Drawer>
  );
};
