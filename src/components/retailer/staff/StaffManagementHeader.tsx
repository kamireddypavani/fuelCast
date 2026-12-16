// src/components/retailer/staff/StaffManagementHeader.tsx
import React from 'react';
import { Button, Flex, Select, Space, Typography } from 'antd';
import { Building2, CalendarPlus, Clock, UserPlus } from 'lucide-react';
import type { StationResponse } from '../../../types/api';
import type { StaffManagementTab } from '../../../types/staffManagement';

const { Title, Text } = Typography;

interface StaffManagementHeaderProps {
  activeTab: StaffManagementTab;
  stations: StationResponse[];
  selectedStationId?: string;
  canCreate: boolean;
  onStationChange: (stationId: string) => void;
  onPrimaryAction: () => void;
}

export const StaffManagementHeader: React.FC<StaffManagementHeaderProps> = ({
  activeTab,
  stations,
  selectedStationId,
  canCreate,
  onStationChange,
  onPrimaryAction,
}) => {
  const activeStation = stations.find((s) => s.id === selectedStationId) || stations[0];

  const primaryActionMeta = {
    directory: { label: 'Onboard Staff', icon: <UserPlus size={15} /> },
    shifts: { label: 'Add Shift', icon: <Clock size={15} /> },
    roster: { label: 'Assign Staff', icon: <CalendarPlus size={15} /> },
  }[activeTab];

  return (
    <Flex justify="space-between" align="center" wrap="wrap" gap={12}>
      <div>
        <Title level={4} style={{ margin: 0 }}>
          Staff Management
        </Title>
        <Flex gap={10} wrap="wrap" align="center" style={{ marginTop: 2 }}>
          <Text type="secondary" style={{ fontSize: 13 }}>
            Manage station staff, configure shifts, and organize daily operations.
          </Text>
          {activeStation && (
            <Text type="secondary" style={{ fontSize: 12 }}>
              • {activeStation.city}, {activeStation.state}
            </Text>
          )}
        </Flex>
      </div>

      <Space wrap size={10}>
        <Select
          style={{ minWidth: 230 }}
          value={selectedStationId}
          onChange={onStationChange}
          placeholder="Select station"
          suffixIcon={<Building2 size={14} />}
          options={stations.map((s) => ({
            value: s.id,
            label: `${s.name} (${s.stationCode})`,
          }))}
        />

        {canCreate && (
          <Button
            type="primary"
            icon={primaryActionMeta.icon}
            onClick={onPrimaryAction}
            disabled={!selectedStationId}
          >
            {primaryActionMeta.label}
          </Button>
        )}
      </Space>
    </Flex>
  );
};
