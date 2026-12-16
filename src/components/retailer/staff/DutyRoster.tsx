// src/components/retailer/staff/DutyRoster.tsx
import React, { useMemo, useState } from 'react';
import { Card, Typography } from 'antd';
import { DutyRosterToolbar } from './DutyRosterToolbar';
import { DutyScheduleGrid } from './DutyScheduleGrid';
import { DutyAssignmentTable } from './DutyAssignmentTable';
import type { ManagedPump } from '../../../types/nozzleManagement';
import type {
  DutyAssignmentItem,
  DutyRosterFilters,
  ShiftConfigurationItem,
} from '../../../types/staffManagement';

const { Title, Text } = Typography;

interface DutyRosterProps {
  rosterDate: string;
  shifts: ShiftConfigurationItem[];
  pumps: ManagedPump[];
  assignments: DutyAssignmentItem[];
  canAssign: boolean;
  onDateChange: (nextDate: string) => void;
  onSelectAssignment: (assignment: DutyAssignmentItem) => void;
  onAddSlot: (pumpId: string, shiftConfigId: string) => void;
  onCancelAssignment: (assignment: DutyAssignmentItem) => void;
}

export const DutyRoster: React.FC<DutyRosterProps> = ({
  rosterDate,
  shifts,
  pumps,
  assignments,
  canAssign,
  onDateChange,
  onSelectAssignment,
  onAddSlot,
  onCancelAssignment,
}) => {
  const [shiftConfigId, setShiftConfigId] = useState<string>('ALL');
  const [pumpId, setPumpId] = useState<string>('ALL');
  const [viewMode, setViewMode] = useState<'schedule' | 'list'>('schedule');

  const filters: DutyRosterFilters = {
    date: rosterDate,
    shiftConfigId,
    pumpId,
    viewMode,
  };

  const visibleShifts = useMemo(
    () =>
      shifts.filter((s) => {
        if (shiftConfigId !== 'ALL') return s.id === shiftConfigId;
        return s.isActive || assignments.some((a) => a.shiftConfigId === s.id);
      }),
    [shifts, shiftConfigId, assignments]
  );

  const visiblePumps = useMemo(
    () =>
      pumps.filter((p) => {
        if (pumpId !== 'ALL') return p.id === pumpId;
        return p.isActive || assignments.some((a) => a.pumpId === p.id);
      }),
    [pumps, pumpId, assignments]
  );

  const filteredAssignments = useMemo(
    () =>
      assignments.filter((a) => {
        if (shiftConfigId !== 'ALL' && a.shiftConfigId !== shiftConfigId) return false;
        if (pumpId !== 'ALL' && a.pumpId !== pumpId) return false;
        return true;
      }),
    [assignments, shiftConfigId, pumpId]
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div>
        <Title level={5} style={{ margin: 0 }}>
          Duty Roster
        </Title>
        <Text type="secondary" style={{ fontSize: 12.5 }}>
          Plan daily staff responsibilities across pumps and nozzles.
        </Text>
      </div>

      <Card size="small" style={{ borderRadius: 10 }}>
        <DutyRosterToolbar
          filters={filters}
          shifts={shifts}
          pumps={pumps}
          onDateChange={onDateChange}
          onFilterChange={(next) => {
            setShiftConfigId(next.shiftConfigId);
            setPumpId(next.pumpId);
            setViewMode(next.viewMode);
          }}
        />

        {viewMode === 'schedule' ? (
          <DutyScheduleGrid
            pumps={visiblePumps}
            shifts={visibleShifts}
            assignments={filteredAssignments}
            canAssign={canAssign}
            onSelectAssignment={onSelectAssignment}
            onAddSlot={onAddSlot}
          />
        ) : (
          <DutyAssignmentTable
            assignments={filteredAssignments}
            canUpdate={canAssign}
            onEdit={onSelectAssignment}
            onCancelAssignment={onCancelAssignment}
          />
        )}
      </Card>
    </div>
  );
};
