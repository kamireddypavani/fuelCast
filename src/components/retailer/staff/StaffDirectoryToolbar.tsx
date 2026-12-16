// src/components/retailer/staff/StaffDirectoryToolbar.tsx
import React from 'react';
import { Button, Flex, Input, Select, Space } from 'antd';
import { RotateCcw, Search } from 'lucide-react';
import type { DutyStatus, StaffDirectoryFilters } from '../../../types/staffManagement';

interface StaffDirectoryToolbarProps {
  filters: StaffDirectoryFilters;
  onChange: (next: StaffDirectoryFilters) => void;
  onClear: () => void;
}

const DUTY_STATUS_OPTIONS: { value: DutyStatus | 'ALL'; label: string }[] = [
  { value: 'ALL', label: 'All Duty Statuses' },
  { value: 'On Duty', label: 'On Duty' },
  { value: 'Off Duty', label: 'Off Duty' },
  { value: 'Scheduled', label: 'Scheduled' },
  { value: 'Opening Verification Pending', label: 'Opening Verification Pending' },
  { value: 'Handover Pending', label: 'Handover Pending' },
];

export const StaffDirectoryToolbar: React.FC<StaffDirectoryToolbarProps> = ({
  filters,
  onChange,
  onClear,
}) => {
  const hasFilters =
    Boolean(filters.search.trim()) ||
    filters.preferredShiftType !== 'ALL' ||
    filters.accountStatus !== 'ALL' ||
    filters.dutyStatus !== 'ALL';

  return (
    <Flex wrap="wrap" gap={10} justify="space-between" align="center" style={{ marginBottom: 14 }}>
      <Space wrap size={10}>
        <Input
          allowClear
          prefix={<Search size={14} color="#64748b" />}
          placeholder="Search staff name or WhatsApp..."
          value={filters.search}
          onChange={(e) => onChange({ ...filters, search: e.target.value })}
          style={{ width: 250, maxWidth: '100%' }}
        />

        <Select
          style={{ width: 160 }}
          value={filters.preferredShiftType}
          onChange={(val) => onChange({ ...filters, preferredShiftType: val })}
          options={[
            { value: 'ALL', label: 'All Shifts' },
            { value: 'MORNING', label: 'Morning Shift' },
            { value: 'AFTERNOON', label: 'Afternoon Shift' },
            { value: 'NIGHT', label: 'Night Shift' },
            { value: 'CUSTOM', label: 'Custom Shift' },
          ]}
        />

        <Select
          style={{ width: 145 }}
          value={filters.accountStatus}
          onChange={(val) => onChange({ ...filters, accountStatus: val })}
          options={[
            { value: 'ALL', label: 'All Accounts' },
            { value: 'ACTIVE', label: 'Active' },
            { value: 'INACTIVE', label: 'Inactive' },
          ]}
        />

        <Select
          style={{ width: 210 }}
          value={filters.dutyStatus}
          onChange={(val) => onChange({ ...filters, dutyStatus: val })}
          options={DUTY_STATUS_OPTIONS}
        />
      </Space>

      {hasFilters && (
        <Button icon={<RotateCcw size={13} />} onClick={onClear}>
          Clear Filters
        </Button>
      )}
    </Flex>
  );
};
