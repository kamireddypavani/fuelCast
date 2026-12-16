// src/components/retailer/staff/StaffDirectory.tsx
import React, { useMemo, useState } from 'react';
import {
  Avatar,
  Badge,
  Button,
  Card,
  Dropdown,
  Empty,
  Flex,
  Modal,
  Space,
  Table,
  Tag,
  Typography,
} from 'antd';
import { Edit3, Eye, MessageCircle, MoreHorizontal, Power } from 'lucide-react';
import { getInitials, getShiftTypePalette } from '../../../utils/shiftTimeline';
import { StaffDirectoryToolbar } from './StaffDirectoryToolbar';
import type { DutyStatus, StaffDirectoryFilters, StaffDirectoryItem } from '../../../types/staffManagement';

const { Text } = Typography;

interface StaffDirectoryProps {
  staff: StaffDirectoryItem[];
  canUpdate: boolean;
  onViewProfile: (staff: StaffDirectoryItem) => void;
  onEditStaff: (staff: StaffDirectoryItem) => void;
  onToggleStatus: (staff: StaffDirectoryItem, nextActive: boolean) => Promise<void>;
}

const INITIAL_FILTERS: StaffDirectoryFilters = {
  search: '',
  preferredShiftType: 'ALL',
  accountStatus: 'ALL',
  dutyStatus: 'ALL',
};

const DUTY_BADGE_STATUS: Record<DutyStatus, 'success' | 'default' | 'processing' | 'warning'> = {
  'On Duty': 'success',
  'Off Duty': 'default',
  Scheduled: 'processing',
  'Opening Verification Pending': 'warning',
  'Handover Pending': 'warning',
};

export const StaffDirectory: React.FC<StaffDirectoryProps> = ({
  staff,
  canUpdate,
  onViewProfile,
  onEditStaff,
  onToggleStatus,
}) => {
  const [filters, setFilters] = useState<StaffDirectoryFilters>(INITIAL_FILTERS);

  const filteredStaff = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    return staff.filter((item) => {
      if (q) {
        const matchesName = item.fullName.toLowerCase().includes(q);
        const matchesPhone = item.formattedWhatsApp.toLowerCase().includes(q) || item.phoneNumber.includes(q);
        if (!matchesName && !matchesPhone) return false;
      }
      if (filters.preferredShiftType !== 'ALL' && item.preferredShiftType !== filters.preferredShiftType) {
        return false;
      }
      if (filters.accountStatus === 'ACTIVE' && !item.isActive) return false;
      if (filters.accountStatus === 'INACTIVE' && item.isActive) return false;
      if (filters.dutyStatus !== 'ALL' && item.dutyStatus !== filters.dutyStatus) return false;
      return true;
    });
  }, [staff, filters]);

  const confirmStatusChange = (record: StaffDirectoryItem) => {
    const nextActive = !record.isActive;
    if (!nextActive && record.hasActiveShiftOrPendingHandover) {
      Modal.warning({
        title: 'Cannot Deactivate Staff Member',
        content: `${record.fullName} currently has an ongoing shift or incomplete handover. Complete or close their shift before deactivating.`,
      });
      return;
    }

    Modal.confirm({
      title: `${nextActive ? 'Activate' : 'Deactivate'} ${record.fullName}?`,
      content: nextActive
        ? 'This staff member will be able to receive new duty assignments and start shifts.'
        : 'Inactive staff cannot be assigned to new shifts, start shifts, or submit readings. Historical records remain preserved.',
      okText: nextActive ? 'Activate Staff' : 'Deactivate Staff',
      okButtonProps: { danger: !nextActive },
      onOk: () => onToggleStatus(record, nextActive),
    });
  };

  return (
    <Card size="small" style={{ borderRadius: 10 }}>
      <StaffDirectoryToolbar
        filters={filters}
        onChange={setFilters}
        onClear={() => setFilters(INITIAL_FILTERS)}
      />

      {filteredStaff.length === 0 ? (
        <Empty
          description={
            staff.length === 0
              ? 'No staff members onboarded at this station yet'
              : 'No staff members match the selected filters'
          }
        />
      ) : (
        <Table
          rowKey="id"
          dataSource={filteredStaff}
          scroll={{ x: 980 }}
          pagination={{ pageSize: 10, hideOnSinglePage: true }}
          columns={[
            {
              title: 'Staff Member',
              key: 'member',
              render: (_, r) => (
                <button
                  type="button"
                  onClick={() => onViewProfile(r)}
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    cursor: 'pointer',
                    textAlign: 'left',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                  }}
                >
                  <Avatar
                    size={34}
                    style={{
                      backgroundColor: r.isActive ? 'var(--primary-color)' : '#64748b',
                      fontWeight: 600,
                      fontSize: 12,
                      flexShrink: 0,
                    }}
                  >
                    {getInitials(r.fullName)}
                  </Avatar>
                  <div>
                    <Text strong style={{ fontSize: 14, display: 'block', lineHeight: 1.25 }}>
                      {r.fullName}
                    </Text>
                    {r.employeeCode && (
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        {r.employeeCode}
                      </Text>
                    )}
                  </div>
                </button>
              ),
            },
            {
              title: 'WhatsApp Number',
              key: 'whatsapp',
              render: (_, r) => (
                <Flex align="center" gap={6}>
                  <MessageCircle size={14} color="#16a34a" />
                  <Text style={{ fontSize: 13 }}>{r.formattedWhatsApp}</Text>
                </Flex>
              ),
            },
            {
              title: 'Preferred Shift',
              key: 'preferredShift',
              render: (_, r) => {
                const palette = getShiftTypePalette(r.preferredShiftType);
                return (
                  <div>
                    <Tag color={palette.tagColor} style={{ margin: 0, fontWeight: 600 }}>
                      {r.preferredShiftName}
                    </Tag>
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 3 }}>
                      {r.preferredShiftTimings}
                    </div>
                  </div>
                );
              },
            },
            {
              title: 'Current Assignment',
              key: 'assignment',
              render: (_, r) =>
                r.currentNozzleLabels.length === 0 ? (
                  <Text type="secondary" style={{ fontSize: 13 }}>
                    Unassigned
                  </Text>
                ) : (
                  <div>
                    <Text strong style={{ fontSize: 13, display: 'block' }}>
                      {r.currentPumpNames.join(', ') || 'Assigned Pump'}
                    </Text>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      {r.currentNozzleLabels.length <= 2
                        ? r.currentNozzleLabels.join(', ')
                        : `${r.currentNozzleLabels.length} Nozzles`}
                    </Text>
                  </div>
                ),
            },
            {
              title: 'Duty Status',
              key: 'dutyStatus',
              render: (_, r) => (
                <Badge status={DUTY_BADGE_STATUS[r.dutyStatus]} text={r.dutyStatus} />
              ),
            },
            {
              title: 'Account Status',
              key: 'accountStatus',
              render: (_, r) => (
                <Tag color={r.isActive ? 'success' : 'default'} style={{ margin: 0 }}>
                  {r.isActive ? 'Active' : 'Inactive'}
                </Tag>
              ),
            },
            {
              title: 'Actions',
              key: 'actions',
              width: 80,
              align: 'right',
              render: (_, r) => {
                const menuItems = [
                  {
                    key: 'view',
                    icon: <Eye size={14} />,
                    label: 'View Details',
                    onClick: () => onViewProfile(r),
                  },
                  ...(canUpdate
                    ? [
                        {
                          key: 'edit',
                          icon: <Edit3 size={14} />,
                          label: 'Edit Staff',
                          onClick: () => onEditStaff(r),
                        },
                        {
                          key: 'toggle',
                          icon: <Power size={14} />,
                          danger: r.isActive,
                          label: r.isActive ? 'Deactivate' : 'Activate',
                          onClick: () => confirmStatusChange(r),
                        },
                      ]
                    : []),
                ];
                return (
                  <Space>
                    <Dropdown menu={{ items: menuItems }} trigger={['click']} placement="bottomRight">
                      <Button size="small" type="text" icon={<MoreHorizontal size={16} />} aria-label="Staff actions" />
                    </Dropdown>
                  </Space>
                );
              },
            },
          ]}
        />
      )}
    </Card>
  );
};
