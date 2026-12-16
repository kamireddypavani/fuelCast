// src/components/retailer/staff/DutyAssignmentCard.tsx
import React from 'react';
import { Avatar, Flex, Space, Tag, Tooltip, Typography } from 'antd';
import { AlertTriangle } from 'lucide-react';
import { getFuelAccentColor } from '../../../utils/fuelColors';
import { getShiftTypePalette } from '../../../utils/shiftTimeline';
import type { DutyAssignmentItem, OperationalVerificationStatus } from '../../../types/staffManagement';

const { Text } = Typography;

export interface GroupedStaffAssignment {
  staffProfileId: string;
  staffName: string;
  staffInitials: string;
  shiftType: string;
  operationalStatus: OperationalVerificationStatus;
  hasConflict: boolean;
  conflictMessage?: string;
  items: DutyAssignmentItem[];
}

interface DutyAssignmentCardProps {
  group: GroupedStaffAssignment;
  onSelect: (assignment: DutyAssignmentItem) => void;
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

export const DutyAssignmentCard: React.FC<DutyAssignmentCardProps> = ({ group, onSelect }) => {
  const palette = getShiftTypePalette(group.shiftType);

  return (
    <button
      type="button"
      onClick={() => onSelect(group.items[0])}
      style={{
        width: '100%',
        textAlign: 'left',
        padding: '8px 10px',
        borderRadius: 8,
        background: palette.bg,
        border: `1px solid ${group.hasConflict ? '#dc2626' : palette.border}`,
        cursor: 'pointer',
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
      }}
    >
      <Flex justify="space-between" align="center" gap={6}>
        <Flex align="center" gap={7} style={{ minWidth: 0 }}>
          <Avatar
            size={24}
            style={{
              backgroundColor: 'var(--primary-color)',
              fontSize: 10,
              fontWeight: 700,
              flexShrink: 0,
            }}
          >
            {group.staffInitials}
          </Avatar>
          <Text strong ellipsis style={{ fontSize: 13 }}>
            {group.staffName}
          </Text>
        </Flex>

        {group.hasConflict && (
          <Tooltip title={group.conflictMessage || 'Schedule conflict detected'}>
            <AlertTriangle size={14} color="#dc2626" style={{ flexShrink: 0 }} />
          </Tooltip>
        )}
      </Flex>

      <Space wrap size={[4, 4]}>
        {group.items.map((item) => (
          <Tag
            key={item.id}
            style={{
              margin: 0,
              fontSize: 11,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
            }}
          >
            {item.fuelType && (
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  backgroundColor: getFuelAccentColor(item.fuelType),
                  display: 'inline-block',
                }}
              />
            )}
            <span>{item.nozzleCode || item.nozzleName || 'Station-wide'}</span>
          </Tag>
        ))}
      </Space>

      <div>
        <Tag color={OP_STATUS_COLORS[group.operationalStatus]} style={{ margin: 0, fontSize: 11 }}>
          {group.operationalStatus}
        </Tag>
      </div>
    </button>
  );
};
