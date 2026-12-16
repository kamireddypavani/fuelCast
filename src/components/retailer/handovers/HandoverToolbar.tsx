// src/components/retailer/handovers/HandoverToolbar.tsx
import React from 'react';
import { Button, Card, DatePicker, Flex, Input, Segmented, Select, Space, Switch, Typography } from 'antd';
import dayjs from 'dayjs';
import { RotateCcw, Search } from 'lucide-react';
import type { ManagedNozzle } from '../../../types/nozzleManagement';
import type { HandoverFilterState } from '../../../types/handoverMonitoring';
import type { ShiftOperationalStatus } from '../../../types/shift';

const { Text } = Typography;

interface HandoverToolbarProps {
  filters: HandoverFilterState;
  shiftNames: string[];
  nozzles: ManagedNozzle[];
  counts: {
    all: number;
    pending: number;
    discrepancy: number;
    completed: number;
  };
  onChange: (next: HandoverFilterState) => void;
  onReset: () => void;
}

export const HandoverToolbar: React.FC<HandoverToolbarProps> = ({
  filters,
  shiftNames,
  nozzles,
  counts,
  onChange,
  onReset,
}) => {
  const hasActiveFilters =
    filters.date !== null ||
    filters.shiftName !== 'ALL' ||
    filters.staffQuery.trim().length > 0 ||
    filters.nozzleId !== 'ALL' ||
    filters.status !== 'ALL' ||
    filters.overnightOnly;

  return (
    <Card
      size="small"
      style={{ borderRadius: 10, borderColor: 'var(--border-color)' }}
      styles={{ body: { padding: '12px 14px' } }}
    >
      <Flex vertical gap={10}>
        <Flex wrap justify="space-between" align="center" gap={10}>
          <Segmented
            value={filters.status}
            onChange={(val) => onChange({ ...filters, status: val as ShiftOperationalStatus | 'ALL' })}
            options={[
              { label: `All (${counts.all})`, value: 'ALL' },
              { label: `Pending (${counts.pending})`, value: 'Handover Pending' },
              { label: `Discrepancy (${counts.discrepancy})`, value: 'Discrepancy Reported' },
              { label: `Completed (${counts.completed})`, value: 'Completed' },
            ]}
          />

          <Space size={8} align="center">
            <Switch
              size="small"
              checked={filters.overnightOnly}
              onChange={(checked) => onChange({ ...filters, overnightOnly: checked })}
            />
            <Text style={{ fontSize: 13 }}>Overnight shifts only</Text>
            {hasActiveFilters && (
              <Button size="small" icon={<RotateCcw size={13} />} onClick={onReset}>
                Reset
              </Button>
            )}
          </Space>
        </Flex>

        <Flex wrap gap={10} align="center">
          <Input
            allowClear
            prefix={<Search size={14} color="var(--text-secondary)" />}
            placeholder="Search outgoing or incoming staff..."
            value={filters.staffQuery}
            onChange={(e) => onChange({ ...filters, staffQuery: e.target.value })}
            style={{ width: 240 }}
          />
          <DatePicker
            placeholder="Business Date"
            value={filters.date ? dayjs(filters.date, 'YYYY-MM-DD') : null}
            onChange={(val) =>
              onChange({ ...filters, date: val ? val.format('YYYY-MM-DD') : null })
            }
            allowClear
            style={{ width: 155 }}
          />
          <Select
            style={{ width: 170 }}
            value={filters.shiftName}
            onChange={(val) => onChange({ ...filters, shiftName: val })}
            options={[
              { value: 'ALL', label: 'All Shifts' },
              ...shiftNames.map((name) => ({ value: name, label: name })),
            ]}
          />
          <Select
            style={{ width: 210 }}
            value={filters.nozzleId}
            onChange={(val) => onChange({ ...filters, nozzleId: val })}
            options={[
              { value: 'ALL', label: 'All Nozzles' },
              ...nozzles.map((n) => ({
                value: n.id,
                label: `${n.pointCode} — ${n.pumpName} (${n.fuelLabel})`,
              })),
            ]}
          />
        </Flex>
      </Flex>
    </Card>
  );
};
