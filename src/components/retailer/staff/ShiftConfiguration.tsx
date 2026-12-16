// src/components/retailer/staff/ShiftConfiguration.tsx
import React, { useMemo } from 'react';
import { Card, Col, Empty, Flex, Row, Tag, Typography } from 'antd';
import { buildTimelineLanes, formatDurationHours } from '../../../utils/shiftTimeline';
import { ShiftCard } from './ShiftCard';
import { ShiftTimeline } from './ShiftTimeline';
import { ShiftOperationalRules } from './ShiftOperationalRules';
import type { DutyAssignmentItem, ShiftConfigurationItem } from '../../../types/staffManagement';

const { Title, Text } = Typography;

interface ShiftConfigurationProps {
  stationName: string;
  shifts: ShiftConfigurationItem[];
  assignments: DutyAssignmentItem[];
  canUpdate: boolean;
  onEditShift: (shift: ShiftConfigurationItem) => void;
  onToggleShiftActive: (shift: ShiftConfigurationItem, nextActive: boolean) => Promise<void>;
}

export const ShiftConfiguration: React.FC<ShiftConfigurationProps> = ({
  stationName,
  shifts,
  assignments,
  canUpdate,
  onEditShift,
  onToggleShiftActive,
}) => {
  const { coverageGaps } = useMemo(() => buildTimelineLanes(shifts), [shifts]);
  const uncoveredMinutes = coverageGaps.reduce((s, g) => s + (g.endMinute - g.startMinute), 0);
  const coveredMinutes = Math.max(0, 1440 - uncoveredMinutes);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Compact Shift Configuration Header */}
      <Flex justify="space-between" align="center" wrap="wrap" gap={10}>
        <div>
          <Flex align="center" gap={8} wrap="wrap">
            <Title level={5} style={{ margin: 0 }}>
              Shift Configuration
            </Title>
            {stationName && (
              <Tag color="blue" style={{ margin: 0 }}>
                {stationName}
              </Tag>
            )}
          </Flex>
          <Text type="secondary" style={{ fontSize: 12.5 }}>
            Define station working hours and organize shift coverage. Shift timings are common across all pumps and nozzles.
          </Text>
        </div>

        <Tag color={coveredMinutes >= 1440 ? 'success' : coveredMinutes > 0 ? 'processing' : 'default'} style={{ margin: 0 }}>
          Daily Coverage: {formatDurationHours(coveredMinutes)} / 24 Hours
        </Tag>
      </Flex>

      {shifts.length === 0 ? (
        <Card size="small" style={{ borderRadius: 10 }}>
          <Empty description="No shifts configured for this station yet. Click Add Shift to define station shift timings." />
        </Card>
      ) : (
        <Row gutter={[14, 14]}>
          {shifts.map((shift) => {
            const upcomingAssignmentsCount = assignments.filter(
              (a) => a.shiftConfigId === shift.id && a.backendStatus !== 'COMPLETED'
            ).length;
            return (
              <Col xs={24} sm={12} lg={8} xl={6} key={shift.id}>
                <ShiftCard
                  shift={shift}
                  upcomingAssignmentsCount={upcomingAssignmentsCount}
                  canUpdate={canUpdate}
                  onEdit={onEditShift}
                  onToggleActive={onToggleShiftActive}
                />
              </Col>
            );
          })}
        </Row>
      )}

      <ShiftTimeline shifts={shifts} onSelectShift={canUpdate ? onEditShift : undefined} />

      <ShiftOperationalRules />
    </div>
  );
};
