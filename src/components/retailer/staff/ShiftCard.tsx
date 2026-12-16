// src/components/retailer/staff/ShiftCard.tsx
import React from 'react';
import { Button, Card, Dropdown, Flex, Modal, Space, Tag, Typography } from 'antd';
import { Clock, Edit3, Moon, MoreHorizontal, Power, Sun, Sunrise } from 'lucide-react';
import { formatTime12h } from '../../../utils/shiftCalculations';
import { formatDurationHours, getShiftTypePalette } from '../../../utils/shiftTimeline';
import type { ShiftConfigurationItem } from '../../../types/staffManagement';

const { Text } = Typography;

interface ShiftCardProps {
  shift: ShiftConfigurationItem;
  upcomingAssignmentsCount: number;
  canUpdate: boolean;
  onEdit: (shift: ShiftConfigurationItem) => void;
  onToggleActive: (shift: ShiftConfigurationItem, nextActive: boolean) => Promise<void>;
}

function renderShiftIcon(shiftType: string) {
  switch (shiftType.toUpperCase()) {
    case 'MORNING':
      return <Sunrise size={16} color="#16a34a" />;
    case 'AFTERNOON':
    case 'EVENING':
      return <Sun size={16} color="#2563eb" />;
    case 'NIGHT':
      return <Moon size={16} color="#7c3aed" />;
    default:
      return <Clock size={16} color="#d97706" />;
  }
}

export const ShiftCard: React.FC<ShiftCardProps> = ({
  shift,
  upcomingAssignmentsCount,
  canUpdate,
  onEdit,
  onToggleActive,
}) => {
  const palette = getShiftTypePalette(shift.shiftType);

  const handleConfirmToggle = () => {
    const nextActive = !shift.isActive;
    Modal.confirm({
      title: `${nextActive ? 'Activate' : 'Deactivate'} "${shift.name}"?`,
      content: nextActive
        ? 'This shift will become available for staff preferences and daily duty assignments.'
        : `${shift.preferredStaffCount} staff member(s) prefer this shift and ${upcomingAssignmentsCount} scheduled/active assignment(s) currently reference it. Existing assignments and historical records will NOT be removed, but new assignments cannot select this shift.`,
      okText: nextActive ? 'Activate Shift' : 'Deactivate Shift',
      okButtonProps: { danger: !nextActive },
      onOk: () => onToggleActive(shift, nextActive),
    });
  };

  const menuItems = canUpdate
    ? [
        {
          key: 'toggle',
          icon: <Power size={13} />,
          danger: shift.isActive,
          label: shift.isActive ? 'Deactivate Shift' : 'Activate Shift',
          onClick: handleConfirmToggle,
        },
      ]
    : [];

  return (
    <Card
      size="small"
      style={{
        height: '100%',
        borderRadius: 10,
        opacity: shift.isActive ? 1 : 0.72,
        background: shift.isActive ? palette.bg : 'var(--panel-bg)',
        borderColor: shift.isActive ? palette.border : 'var(--border-color)',
      }}
      styles={{ body: { padding: 14 } }}
    >
      <Flex justify="space-between" align="flex-start" gap={8}>
        <Flex align="center" gap={8}>
          {renderShiftIcon(shift.shiftType)}
          <div>
            <Text strong style={{ fontSize: 15, display: 'block', lineHeight: 1.25 }}>
              {shift.name}
            </Text>
            <Text type="secondary" style={{ fontSize: 12 }}>
              {shift.shiftType.charAt(0) + shift.shiftType.slice(1).toLowerCase()} Shift
            </Text>
          </div>
        </Flex>

        <Space size={2}>
          {canUpdate && (
            <Button size="small" type="text" icon={<Edit3 size={13} />} onClick={() => onEdit(shift)} aria-label="Edit shift" />
          )}
          {canUpdate && (
            <Dropdown menu={{ items: menuItems }} trigger={['click']}>
              <Button size="small" type="text" icon={<MoreHorizontal size={15} />} aria-label="More shift actions" />
            </Dropdown>
          )}
        </Space>
      </Flex>

      <div style={{ marginTop: 12 }}>
        <Text strong style={{ fontSize: 15.5, display: 'block' }}>
          {formatTime12h(shift.startTime)} — {formatTime12h(shift.endTime)}
        </Text>
        <Text type="secondary" style={{ fontSize: 12.5, display: 'block', marginTop: 4 }}>
          {formatDurationHours(shift.durationMinutes)}
        </Text>
        <Flex justify="space-between" align="center" wrap="wrap" gap={8} style={{ marginTop: 8 }}>
          <Text type="secondary" style={{ fontSize: 12 }}>
            <strong style={{ color: 'var(--text-primary)' }}>{shift.preferredStaffCount}</strong> Staff Prefer This Shift
          </Text>
          <Space size={4}>
            {shift.isOvernight && (
              <Tag color="purple" style={{ margin: 0, fontSize: 11 }}>
                Next Day
              </Tag>
            )}
            <Tag color={shift.isActive ? 'success' : 'default'} style={{ margin: 0, fontSize: 11 }}>
              {shift.isActive ? 'Active' : 'Inactive'}
            </Tag>
          </Space>
        </Flex>
      </div>
    </Card>
  );
};
