// src/components/retailer/nozzles/NozzleTable.tsx
import React from 'react';
import { Button, Popconfirm, Space, Table, Tag, Tooltip, Typography } from 'antd';
import { Edit3, Eye, Power } from 'lucide-react';
import { getFuelAccentColor } from '../../../utils/fuelColors';
import type { ManagedNozzle } from '../../../types/nozzleManagement';

const { Text } = Typography;

interface NozzleTableProps {
  nozzles: ManagedNozzle[];
  canUpdate: boolean;
  onViewNozzle: (nozzle: ManagedNozzle) => void;
  onEditNozzle: (nozzle: ManagedNozzle) => void;
  onToggleNozzleStatus: (nozzle: ManagedNozzle) => void;
}

export const NozzleTable: React.FC<NozzleTableProps> = ({
  nozzles,
  canUpdate,
  onViewNozzle,
  onEditNozzle,
  onToggleNozzleStatus,
}) => {
  return (
    <Table
      rowKey="id"
      size="small"
      pagination={false}
      scroll={{ x: 940 }}
      dataSource={nozzles}
      columns={[
        {
          title: 'Nozzle',
          key: 'nozzle',
          render: (_, r) => (
            <button
              type="button"
              onClick={() => onViewNozzle(r)}
              style={{
                background: 'none',
                border: 'none',
                padding: 0,
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              <Space size={6}>
                <Tag color="blue" style={{ margin: 0, fontWeight: 600 }}>
                  {r.pointCode}
                </Tag>
                <Text strong style={{ color: 'var(--primary-color)' }}>
                  {r.name}
                </Text>
              </Space>
            </button>
          ),
        },
        {
          title: 'Fuel Type',
          key: 'fuelType',
          render: (_, r) => (
            <Space size={6}>
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  backgroundColor: getFuelAccentColor(r.fuelType),
                  display: 'inline-block',
                }}
              />
              <Text>{r.fuelLabel}</Text>
            </Space>
          ),
        },
        {
          title: 'Linked Storage Tank',
          key: 'tank',
          render: (_, r) => (
            <Space size={6}>
              <Text>{r.tankName}</Text>
              {!r.tankActive && (
                <Tag color="warning" style={{ margin: 0, fontSize: 11 }}>
                  Tank Inactive
                </Tag>
              )}
            </Space>
          ),
        },
        {
          title: 'Latest Verified Reading',
          key: 'meter',
          render: (_, r) => (
            <div>
              {r.latestVerifiedReadingLiters != null ? (
                <Text strong>{r.latestVerifiedReadingLiters.toLocaleString('en-IN')} L</Text>
              ) : (
                <Text type="secondary">Not Recorded</Text>
              )}
              {r.pendingDiscrepanciesCount > 0 && (
                <div>
                  <Tag color="error" style={{ margin: 0, fontSize: 10 }}>
                    Discrepancy Flagged
                  </Tag>
                </div>
              )}
            </div>
          ),
        },
        {
          title: 'Assigned Staff',
          key: 'staff',
          render: (_, r) =>
            r.assignedStaffName ? (
              <Text strong style={{ fontSize: 13 }}>{r.assignedStaffName}</Text>
            ) : (
              <Text type="secondary">Unassigned</Text>
            ),
        },
        {
          title: 'Current Shift',
          key: 'shift',
          render: (_, r) =>
            r.currentShiftName ? (
              <div>
                <Tag color="blue" style={{ margin: 0 }}>{r.currentShiftName}</Tag>
                {r.currentShiftTimings && (
                  <div style={{ fontSize: 11, color: 'var(--text-secondary)', marginTop: 2 }}>
                    {r.currentShiftTimings}
                  </div>
                )}
              </div>
            ) : (
              <Text type="secondary">—</Text>
            ),
        },
        {
          title: 'Status',
          key: 'status',
          render: (_, r) => (
            <Tag color={r.isActive ? 'success' : 'default'} style={{ margin: 0 }}>
              {r.isActive ? 'Active' : 'Inactive'}
            </Tag>
          ),
        },
        {
          title: 'Actions',
          key: 'actions',
          render: (_, r) => (
            <Space size={4}>
              <Button size="small" type="text" icon={<Eye size={13} />} onClick={() => onViewNozzle(r)}>
                View
              </Button>
              {canUpdate && (
                <Button size="small" type="text" icon={<Edit3 size={13} />} onClick={() => onEditNozzle(r)}>
                  Edit
                </Button>
              )}
              {canUpdate && (
                <Tooltip
                  title={
                    r.isActive && r.hasActiveShiftAssignment
                      ? 'Cannot deactivate nozzle during an active shift'
                      : r.isActive
                        ? 'Deactivate nozzle'
                        : 'Activate nozzle'
                  }
                >
                  <Popconfirm
                    title={`${r.isActive ? 'Deactivate' : 'Activate'} nozzle ${r.pointCode}?`}
                    description={
                      r.isActive
                        ? 'Historical readings will be preserved; inactive nozzles cannot be assigned to new shifts.'
                        : 'Nozzle will become available for shift assignments.'
                    }
                    disabled={r.isActive && r.hasActiveShiftAssignment}
                    onConfirm={() => onToggleNozzleStatus(r)}
                  >
                    <Button
                      size="small"
                      type="text"
                      danger={r.isActive}
                      disabled={r.isActive && r.hasActiveShiftAssignment}
                      icon={<Power size={13} />}
                    />
                  </Popconfirm>
                </Tooltip>
              )}
            </Space>
          ),
        },
      ]}
    />
  );
};
