// src/components/retailer/dashboard/DashboardHeader.tsx
import React from 'react';
import { Button, DatePicker, Flex, Select, Space, Tag, Typography } from 'antd';
import dayjs from 'dayjs';
import { Droplet, RefreshCw } from 'lucide-react';
import type { StationResponse } from '../../../types/api';

const { Title, Text } = Typography;

interface DashboardHeaderProps {
  stations: StationResponse[];
  selectedStationId?: string;
  onStationChange: (stationId: string) => void;
  selectedDate: dayjs.Dayjs;
  onDateChange: (date: dayjs.Dayjs) => void;
  lastUpdatedAt: string;
  telemetryConnected: boolean;
  refreshing: boolean;
  onRefresh: () => void;
  onOpenRecordDip: () => void;
}

export const DashboardHeader: React.FC<DashboardHeaderProps> = ({
  stations,
  selectedStationId,
  onStationChange,
  selectedDate,
  onDateChange,
  lastUpdatedAt,
  telemetryConnected,
  refreshing,
  onRefresh,
  onOpenRecordDip,
}) => {
  const activeStation = stations.find((s) => s.id === selectedStationId) || stations[0];

  return (
    <div
      style={{
        background: 'var(--panel-bg)',
        border: '1px solid var(--border-color)',
        borderRadius: 10,
        padding: '14px 18px',
        boxShadow: 'var(--shadow-sm)',
      }}
    >
      <Flex justify="space-between" align="center" wrap="wrap" gap={12}>
        <div>
          <Flex align="center" gap={10} wrap="wrap">
            <Title level={4} style={{ margin: 0 }}>
              Station Fuel Operations
            </Title>
            {activeStation && (
              <Tag color="blue" style={{ margin: 0, fontWeight: 600 }}>
                {activeStation.name} ({activeStation.stationCode})
              </Tag>
            )}
            <Tag color={telemetryConnected ? 'green' : 'default'} style={{ margin: 0 }}>
              {telemetryConnected ? 'ATG Telemetry Connected' : 'Manual / Last Recorded Sync'}
            </Tag>
          </Flex>
          <Flex gap={12} wrap="wrap" align="center" style={{ marginTop: 4 }}>
            <Text type="secondary" style={{ fontSize: 13 }}>
              Monitor fuel inventory, storage levels and station operations.
            </Text>
            <Text type="secondary" style={{ fontSize: 12 }}>
              • Date: <strong style={{ color: 'var(--text-primary)' }}>{dayjs().format('DD MMM YYYY')}</strong>
            </Text>
            <Text type="secondary" style={{ fontSize: 12 }}>
              • Last Updated: <strong style={{ color: 'var(--text-primary)' }}>{lastUpdatedAt}</strong>
            </Text>
          </Flex>
        </div>

        <Space wrap size={8}>
          {stations.length > 1 && (
            <Select
              size="middle"
              style={{ minWidth: 200 }}
              value={selectedStationId}
              onChange={onStationChange}
              options={stations.map((s) => ({ value: s.id, label: `${s.name} (${s.stationCode})` }))}
            />
          )}
          <DatePicker
            value={selectedDate}
            onChange={(d) => d && onDateChange(d)}
            allowClear={false}
          />
          <Button icon={<Droplet size={14} />} onClick={onOpenRecordDip}>
            Record Dip
          </Button>
          <Button icon={<RefreshCw size={14} />} onClick={onRefresh} loading={refreshing}>
            Refresh
          </Button>
        </Space>
      </Flex>
    </div>
  );
};
