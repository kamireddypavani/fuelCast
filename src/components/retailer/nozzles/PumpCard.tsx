// src/components/retailer/nozzles/PumpCard.tsx
import React, { useState } from 'react';
import {
  Button,
  Card,
  Dropdown,
  Empty,
  Flex,
  Modal,
  Space,
  Tag,
  Typography,
} from 'antd';
import { ChevronDown, ChevronUp, Edit3, MoreVertical, Plus, Power } from 'lucide-react';
import { PumpVisualization } from './PumpVisualization';
import { NozzleTable } from './NozzleTable';
import type { ManagedNozzle, ManagedPump } from '../../../types/nozzleManagement';

const { Text } = Typography;

interface PumpCardProps {
  pump: ManagedPump;
  defaultCollapsed?: boolean;
  canCreate: boolean;
  canUpdate: boolean;
  onEditPump: (pump: ManagedPump) => void;
  onTogglePumpStatus: (pump: ManagedPump) => void;
  onAddNozzle: (pump: ManagedPump) => void;
  onViewNozzle: (nozzle: ManagedNozzle) => void;
  onEditNozzle: (nozzle: ManagedNozzle) => void;
  onToggleNozzleStatus: (nozzle: ManagedNozzle) => void;
}

export const PumpCard: React.FC<PumpCardProps> = ({
  pump,
  defaultCollapsed = false,
  canCreate,
  canUpdate,
  onEditPump,
  onTogglePumpStatus,
  onAddNozzle,
  onViewNozzle,
  onEditNozzle,
  onToggleNozzleStatus,
}) => {
  const [expanded, setExpanded] = useState(!defaultCollapsed);

  const confirmTogglePump = () => {
    if (pump.isActive && pump.hasActiveShiftAssignment) {
      Modal.warning({
        title: 'Active Shift In Progress',
        content: `Pump ${pump.pumpName} has nozzle(s) assigned to an active shift and cannot be deactivated right now.`,
      });
      return;
    }

    Modal.confirm({
      title: `${pump.isActive ? 'Deactivate' : 'Activate'} ${pump.pumpName}?`,
      content: pump.isActive
        ? 'Deactivating this pump makes its associated nozzles unavailable for new shifts while preserving all historical records.'
        : 'Activating this pump will re-enable it for nozzle operations.',
      okText: pump.isActive ? 'Deactivate Pump' : 'Activate Pump',
      okButtonProps: { danger: pump.isActive },
      onOk: () => onTogglePumpStatus(pump),
    });
  };

  const moreMenuItems = [
    ...(canUpdate
      ? [
          {
            key: 'toggle-status',
            icon: <Power size={13} />,
            danger: pump.isActive,
            label: pump.isActive ? 'Deactivate Pump' : 'Activate Pump',
            onClick: confirmTogglePump,
          },
        ]
      : []),
    {
      key: 'toggle-collapse',
      icon: expanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />,
      label: expanded ? 'Collapse Nozzles' : 'Expand Nozzles',
      onClick: () => setExpanded((prev) => !prev),
    },
  ];

  return (
    <Card
      size="small"
      style={{
        borderRadius: 10,
        opacity: pump.isActive ? 1 : 0.85,
        borderLeft: `3px solid ${pump.isActive ? 'var(--primary-color)' : '#94a3b8'}`,
      }}
      styles={{ body: { padding: 14 } }}
    >
      {/* Pump Header */}
      <Flex justify="space-between" align="center" wrap="wrap" gap={12}>
        <Flex align="center" gap={14} style={{ minWidth: 240 }}>
          <PumpVisualization
            pumpCode={pump.pumpCode}
            nozzles={pump.nozzles}
            isActive={pump.isActive}
          />

          <div>
            <Flex align="center" gap={8} wrap="wrap">
              <Text strong style={{ fontSize: 16 }}>
                {pump.pumpName}
              </Text>
              <Tag color="blue" style={{ margin: 0, fontWeight: 600 }}>
                {pump.pumpCode}
              </Tag>
              <Tag color={pump.isActive ? 'success' : 'default'} style={{ margin: 0 }}>
                {pump.isActive ? 'Active' : 'Inactive'}
              </Tag>
            </Flex>

            <Flex gap={10} wrap="wrap" style={{ marginTop: 4, fontSize: 12, color: 'var(--text-secondary)' }}>
              <span>
                <strong style={{ color: 'var(--text-primary)' }}>{pump.nozzles.length}</strong> Associated Nozzle
                {pump.nozzles.length === 1 ? '' : 's'}
              </span>
              {pump.manufacturer && (
                <span>
                  • {pump.manufacturer}
                  {pump.modelNumber ? ` (${pump.modelNumber})` : ''}
                </span>
              )}
              {pump.serialNumber && <span>• S/N: {pump.serialNumber}</span>}
            </Flex>
          </div>
        </Flex>

        <Space wrap size={6}>
          {canCreate && (
            <Button
              size="small"
              type="primary"
              ghost
              icon={<Plus size={13} />}
              disabled={!pump.isActive}
              onClick={() => onAddNozzle(pump)}
            >
              Add Nozzle
            </Button>
          )}
          {canUpdate && (
            <Button size="small" icon={<Edit3 size={13} />} onClick={() => onEditPump(pump)}>
              Edit Pump
            </Button>
          )}
          <Button
            size="small"
            type="text"
            icon={expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            onClick={() => setExpanded((prev) => !prev)}
            aria-label={expanded ? 'Collapse nozzles' : 'Expand nozzles'}
          />
          <Dropdown menu={{ items: moreMenuItems }} trigger={['click']}>
            <Button size="small" type="text" icon={<MoreVertical size={15} />} aria-label="More pump actions" />
          </Dropdown>
        </Space>
      </Flex>

      {/* Pump Nozzles Table */}
      {expanded && (
        <div style={{ marginTop: 12, borderTop: '1px solid var(--border-color)', paddingTop: 10 }}>
          {pump.nozzles.length === 0 ? (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description="No nozzles configured on this pump yet"
            >
              {canCreate && pump.isActive && (
                <Button size="small" type="primary" icon={<Plus size={13} />} onClick={() => onAddNozzle(pump)}>
                  Add Nozzle
                </Button>
              )}
            </Empty>
          ) : (
            <NozzleTable
              nozzles={pump.nozzles}
              canUpdate={canUpdate}
              onViewNozzle={onViewNozzle}
              onEditNozzle={onEditNozzle}
              onToggleNozzleStatus={onToggleNozzleStatus}
            />
          )}
        </div>
      )}
    </Card>
  );
};
