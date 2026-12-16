// src/components/retailer/staff/DutyAssignmentTable.tsx
import React from 'react';
import { Avatar, Button, Empty, Flex, Popconfirm, Space, Table, Tag, Typography } from 'antd';
import { AlertTriangle, Edit3, XCircle } from 'lucide-react';
import { getFuelAccentColor } from '../../../utils/fuelColors';
import type { DutyAssignmentItem, OperationalVerificationStatus } from '../../../types/staffManagement';

const { Text } = Typography;

interface DutyAssignmentTableProps {
  assignments: DutyAssignmentItem[];
  canUpdate: boolean;
  onEdit: (assignment: DutyAssignmentItem) => void;
  onCancelAssignment: (assignment: DutyAssignmentItem) => void;
}

const OP_STATUS_COLORS: Record<OperationalVerificationStatus, string> = {
  Scheduled: 'default',
  'Opening Reading Pending': 'warning',
  'Opening Verification Pending': 'warning',
  'Opening Reading Verified': 'blue',
  'In Progress': 'processing',
  'Closing Reading Pending': 'warning',
  'Handover Pending': 'warning',
  Completed: 'success',
  'Under Review': 'error',
};

export const DutyAssignmentTable: React.FC<DutyAssignmentTableProps> = ({
  assignments,
  canUpdate,
  onEdit,
  onCancelAssignment,
}) => {
  if (assignments.length === 0) {
    return <Empty description="No duty assignments scheduled for this date and filter" />;
  }

  return (
    <Table
      rowKey="id"
      dataSource={assignments}
      scroll={{ x: 980 }}
      pagination={{ pageSize: 10, hideOnSinglePage: true }}
      columns={[
        {
          title: 'Staff Member',
          key: 'staff',
          render: (_, r) => (
            <Flex align="center" gap={8}>
              <Avatar size={28} style={{ backgroundColor: 'var(--primary-color)', fontSize: 11, fontWeight: 600 }}>
                {r.staffInitials}
              </Avatar>
              <Text strong>{r.staffName}</Text>
              {r.hasConflict && <AlertTriangle size={14} color="#dc2626" />}
            </Flex>
          ),
        },
        {
          title: 'Assignment Date',
          dataIndex: 'shiftDate',
        },
        {
          title: 'Assigned Shift',
          key: 'shift',
          render: (_, r) => (
            <Space size={4}>
              <Text strong>{r.shiftName}</Text>
              {r.isOvernight && (
                <Tag color="purple" style={{ margin: 0, fontSize: 11 }}>
                  Overnight
                </Tag>
              )}
            </Space>
          ),
        },
        {
          title: 'Shift Timings',
          dataIndex: 'shiftTimings',
        },
        {
          title: 'Pump',
          key: 'pump',
          render: (_, r) => (
            <span>
              <Tag color="blue" style={{ margin: 0, marginRight: 6 }}>{r.pumpCode}</Tag>
              {r.pumpName}
            </span>
          ),
        },
        {
          title: 'Assigned Nozzles',
          key: 'nozzle',
          render: (_, r) =>
            r.nozzleCode ? (
              <Tag
                style={{
                  margin: 0,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                }}
              >
                {r.fuelType && (
                  <span
                    style={{
                      width: 7,
                      height: 7,
                      borderRadius: '50%',
                      backgroundColor: getFuelAccentColor(r.fuelType),
                    }}
                  />
                )}
                <span>
                  {r.nozzleCode} — {r.fuelLabel}
                </span>
              </Tag>
            ) : (
              <Text type="secondary">Station-wide</Text>
            ),
        },
        {
          title: 'Duty Status',
          dataIndex: 'operationalStatus',
          render: (st: OperationalVerificationStatus) => (
            <Tag color={OP_STATUS_COLORS[st]} style={{ margin: 0 }}>
              {st}
            </Tag>
          ),
        },
        {
          title: 'Actions',
          key: 'actions',
          render: (_, r) => {
            const locked = r.backendStatus === 'COMPLETED' || r.backendStatus === 'ACTIVE';
            if (!canUpdate) return null;
            return (
              <Space size={4}>
                <Button size="small" type="text" icon={<Edit3 size={13} />} disabled={locked} onClick={() => onEdit(r)}>
                  Edit
                </Button>
                <Popconfirm
                  title="Remove this scheduled duty assignment?"
                  disabled={locked}
                  onConfirm={() => onCancelAssignment(r)}
                >
                  <Button size="small" type="text" danger icon={<XCircle size={13} />} disabled={locked} />
                </Popconfirm>
              </Space>
            );
          },
        },
      ]}
    />
  );
};
