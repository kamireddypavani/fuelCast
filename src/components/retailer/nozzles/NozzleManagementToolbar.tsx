// src/components/retailer/nozzles/NozzleManagementToolbar.tsx
import React from 'react';
import { Button, Card, Flex, Input, Select, Space } from 'antd';
import { RotateCcw, Search } from 'lucide-react';
import { mapFuelTypeLabel } from '../../../services/mappers';
import type { BackendFuelType } from '../../../types/api';
import type { NozzleFilterState } from '../../../types/nozzleManagement';
import type { TankConfigExtension } from '../../../types/shift';

interface NozzleManagementToolbarProps {
  filters: NozzleFilterState;
  tanks: TankConfigExtension[];
  availableFuelTypes: BackendFuelType[];
  onChange: (next: NozzleFilterState) => void;
  onReset: () => void;
}

export const NozzleManagementToolbar: React.FC<NozzleManagementToolbarProps> = ({
  filters,
  tanks,
  availableFuelTypes,
  onChange,
  onReset,
}) => {
  const hasActiveFilters =
    Boolean(filters.search.trim()) ||
    filters.fuelType !== 'ALL' ||
    filters.tankId !== 'ALL' ||
    filters.status !== 'ALL';

  return (
    <Card size="small" style={{ borderRadius: 10 }}>
      <Flex wrap="wrap" gap={10} align="center" justify="space-between">
        <Space wrap size={10} style={{ flex: 1 }}>
          <Input
            allowClear
            prefix={<Search size={14} color="#64748b" />}
            placeholder="Search pump name, pump code, nozzle name or code..."
            value={filters.search}
            onChange={(e) => onChange({ ...filters, search: e.target.value })}
            style={{ width: 290, maxWidth: '100%' }}
          />

          <Select
            style={{ width: 165 }}
            value={filters.fuelType}
            onChange={(val) => onChange({ ...filters, fuelType: val })}
            options={[
              { value: 'ALL', label: 'All Fuel Types' },
              ...availableFuelTypes.map((ft) => ({
                value: ft,
                label: mapFuelTypeLabel(ft),
              })),
            ]}
          />

          <Select
            style={{ width: 200 }}
            value={filters.tankId}
            onChange={(val) => onChange({ ...filters, tankId: val })}
            options={[
              { value: 'ALL', label: 'All Storage Tanks' },
              ...tanks.map((t) => ({
                value: t.tankId,
                label: `${t.tankName} (${mapFuelTypeLabel(t.fuelType)})`,
              })),
            ]}
          />

          <Select
            style={{ width: 145 }}
            value={filters.status}
            onChange={(val) => onChange({ ...filters, status: val })}
            options={[
              { value: 'ALL', label: 'All Statuses' },
              { value: 'ACTIVE', label: 'Active' },
              { value: 'INACTIVE', label: 'Inactive' },
            ]}
          />
        </Space>

        {hasActiveFilters && (
          <Button icon={<RotateCcw size={13} />} onClick={onReset}>
            Reset Filters
          </Button>
        )}
      </Flex>
    </Card>
  );
};
