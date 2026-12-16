// src/components/retailer/staff/DutyRosterToolbar.tsx
import React from 'react';
import { Button, DatePicker, Flex, Segmented, Select, Space } from 'antd';
import dayjs from 'dayjs';
import { CalendarDays, ChevronLeft, ChevronRight, List } from 'lucide-react';
import type { ManagedPump } from '../../../types/nozzleManagement';
import type { DutyRosterFilters, ShiftConfigurationItem } from '../../../types/staffManagement';

interface DutyRosterToolbarProps {
  filters: DutyRosterFilters;
  shifts: ShiftConfigurationItem[];
  pumps: ManagedPump[];
  onDateChange: (nextDate: string) => void;
  onFilterChange: (next: DutyRosterFilters) => void;
}

export const DutyRosterToolbar: React.FC<DutyRosterToolbarProps> = ({
  filters,
  shifts,
  pumps,
  onDateChange,
  onFilterChange,
}) => {
  const currentDate = dayjs(filters.date, 'YYYY-MM-DD');

  return (
    <Flex wrap="wrap" gap={10} justify="space-between" align="center" style={{ marginBottom: 14 }}>
      <Space wrap size={8}>
        <Space.Compact>
          <Button
            icon={<ChevronLeft size={14} />}
            onClick={() => onDateChange(currentDate.subtract(1, 'day').format('YYYY-MM-DD'))}
            aria-label="Previous day"
          />
          <DatePicker
            value={currentDate}
            onChange={(d) => d && onDateChange(d.format('YYYY-MM-DD'))}
            allowClear={false}
          />
          <Button
            icon={<ChevronRight size={14} />}
            onClick={() => onDateChange(currentDate.add(1, 'day').format('YYYY-MM-DD'))}
            aria-label="Next day"
          />
        </Space.Compact>

        <Button onClick={() => onDateChange(dayjs().format('YYYY-MM-DD'))}>
          Today
        </Button>

        <Select
          style={{ width: 170 }}
          value={filters.shiftConfigId}
          onChange={(val) => onFilterChange({ ...filters, shiftConfigId: val })}
          options={[
            { value: 'ALL', label: 'All Shifts' },
            ...shifts.map((s) => ({ value: s.id, label: s.name })),
          ]}
        />

        <Select
          style={{ width: 175 }}
          value={filters.pumpId}
          onChange={(val) => onFilterChange({ ...filters, pumpId: val })}
          options={[
            { value: 'ALL', label: 'All Pumps' },
            ...pumps.map((p) => ({ value: p.id, label: `${p.pumpName} (${p.pumpCode})` })),
          ]}
        />
      </Space>

      <Segmented
        value={filters.viewMode}
        onChange={(val) => onFilterChange({ ...filters, viewMode: val as 'schedule' | 'list' })}
        options={[
          {
            value: 'schedule',
            label: (
              <Space size={5}>
                <CalendarDays size={13} />
                <span>Schedule View</span>
              </Space>
            ),
          },
          {
            value: 'list',
            label: (
              <Space size={5}>
                <List size={13} />
                <span>List View</span>
              </Space>
            ),
          },
        ]}
      />
    </Flex>
  );
};
