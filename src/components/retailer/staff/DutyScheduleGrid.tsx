// src/components/retailer/staff/DutyScheduleGrid.tsx
import React from 'react';
import { Empty, Flex, Tag, Typography } from 'antd';
import { Moon, Plus } from 'lucide-react';
import { formatTime12h } from '../../../utils/shiftCalculations';
import { DutyAssignmentCard, type GroupedStaffAssignment } from './DutyAssignmentCard';
import type { ManagedPump } from '../../../types/nozzleManagement';
import type { DutyAssignmentItem, ShiftConfigurationItem } from '../../../types/staffManagement';

const { Text } = Typography;

interface DutyScheduleGridProps {
  pumps: ManagedPump[];
  shifts: ShiftConfigurationItem[];
  assignments: DutyAssignmentItem[];
  canAssign: boolean;
  onSelectAssignment: (assignment: DutyAssignmentItem) => void;
  onAddSlot: (pumpId: string, shiftConfigId: string) => void;
}

export const DutyScheduleGrid: React.FC<DutyScheduleGridProps> = ({
  pumps,
  shifts,
  assignments,
  canAssign,
  onSelectAssignment,
  onAddSlot,
}) => {
  if (shifts.length === 0) {
    return <Empty description="Configure at least one shift under Shift Configuration to schedule duties." />;
  }

  if (pumps.length === 0) {
    return <Empty description="No pumps configured for this station yet." />;
  }

  return (
    <div
      style={{
        overflowX: 'auto',
        border: '1px solid var(--border-color)',
        borderRadius: 10,
        background: 'var(--panel-bg)',
      }}
    >
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: `210px repeat(${shifts.length}, minmax(220px, 1fr))`,
          minWidth: 210 + shifts.length * 220,
        }}
      >
        {/* Sticky Header Row */}
        <div
          style={{
            position: 'sticky',
            left: 0,
            zIndex: 3,
            background: 'var(--bg-primary)',
            padding: '10px 14px',
            borderBottom: '1px solid var(--border-color)',
            borderRight: '1px solid var(--border-color)',
            fontWeight: 700,
            fontSize: 13,
          }}
        >
          Pump / Nozzles
        </div>

        {shifts.map((shift) => (
          <div
            key={shift.id}
            style={{
              padding: '10px 14px',
              background: 'var(--bg-primary)',
              borderBottom: '1px solid var(--border-color)',
              borderRight: '1px solid var(--border-color)',
            }}
          >
            <Flex align="center" gap={6} wrap="wrap">
              <Text strong style={{ fontSize: 13.5 }}>
                {shift.name}
              </Text>
              {shift.isOvernight && (
                <Tag color="purple" icon={<Moon size={10} style={{ marginRight: 3, verticalAlign: 'middle' }} />} style={{ margin: 0, fontSize: 10 }}>
                  Overnight
                </Tag>
              )}
              {!shift.isActive && (
                <Tag style={{ margin: 0, fontSize: 10 }}>Inactive</Tag>
              )}
            </Flex>
            <Text type="secondary" style={{ fontSize: 11.5 }}>
              {formatTime12h(shift.startTime)} – {formatTime12h(shift.endTime)}
            </Text>
          </div>
        ))}

        {/* Pump Rows */}
        {pumps.map((pump) => (
          <React.Fragment key={pump.id}>
            {/* Sticky Left Pump Cell */}
            <div
              style={{
                position: 'sticky',
                left: 0,
                zIndex: 2,
                background: 'var(--panel-bg)',
                padding: '12px 14px',
                borderBottom: '1px solid var(--border-color)',
                borderRight: '1px solid var(--border-color)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                gap: 4,
              }}
            >
              <Flex align="center" gap={6} wrap="wrap">
                <Text strong style={{ fontSize: 14 }}>
                  {pump.pumpName}
                </Text>
                <Tag color="blue" style={{ margin: 0, fontSize: 11 }}>
                  {pump.pumpCode}
                </Tag>
              </Flex>
              <Text type="secondary" style={{ fontSize: 12 }}>
                {pump.nozzles.length} Nozzle{pump.nozzles.length === 1 ? '' : 's'}
                {!pump.isActive ? ' • Inactive' : ''}
              </Text>
            </div>

            {/* Shift Cells for This Pump */}
            {shifts.map((shift) => {
              const cellAssignments = assignments.filter(
                (a) => a.pumpId === pump.id && a.shiftConfigId === shift.id
              );

              // Group cell assignments by staff member so multi-nozzle duty shows cleanly per staff
              const staffGroupsMap = new Map<string, GroupedStaffAssignment>();
              cellAssignments.forEach((a) => {
                const existing = staffGroupsMap.get(a.staffProfileId);
                if (existing) {
                  existing.items.push(a);
                  if (a.hasConflict) {
                    existing.hasConflict = true;
                    existing.conflictMessage = a.conflictMessage;
                  }
                } else {
                  staffGroupsMap.set(a.staffProfileId, {
                    staffProfileId: a.staffProfileId,
                    staffName: a.staffName,
                    staffInitials: a.staffInitials,
                    shiftType: a.shiftType,
                    operationalStatus: a.operationalStatus,
                    hasConflict: a.hasConflict,
                    conflictMessage: a.conflictMessage,
                    items: [a],
                  });
                }
              });

              const groupedList = Array.from(staffGroupsMap.values());
              const assignedNozzleIds = new Set(
                cellAssignments.map((a) => a.dispensingPointId).filter(Boolean)
              );
              const hasUnassignedActiveNozzles = pump.nozzles.some(
                (n) => n.isActive && !assignedNozzleIds.has(n.id)
              );

              return (
                <div
                  key={`${pump.id}-${shift.id}`}
                  style={{
                    padding: 10,
                    borderBottom: '1px solid var(--border-color)',
                    borderRight: '1px solid var(--border-color)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                    minHeight: 88,
                  }}
                >
                  {groupedList.map((grp) => (
                    <DutyAssignmentCard
                      key={`${pump.id}-${shift.id}-${grp.staffProfileId}`}
                      group={grp}
                      onSelect={onSelectAssignment}
                    />
                  ))}

                  {groupedList.length === 0 && (
                    <button
                      type="button"
                      disabled={!canAssign || !pump.isActive || !shift.isActive}
                      onClick={() => onAddSlot(pump.id, shift.id)}
                      style={{
                        flex: 1,
                        minHeight: 62,
                        borderRadius: 8,
                        border: '1px dashed var(--border-color)',
                        background: 'transparent',
                        color: 'var(--text-secondary)',
                        cursor: canAssign && pump.isActive && shift.isActive ? 'pointer' : 'not-allowed',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                        fontSize: 12,
                      }}
                    >
                      <Plus size={13} />
                      <span>{pump.isActive && shift.isActive ? 'Unassigned · Assign' : 'Unavailable'}</span>
                    </button>
                  )}

                  {groupedList.length > 0 && hasUnassignedActiveNozzles && canAssign && pump.isActive && shift.isActive && (
                    <button
                      type="button"
                      onClick={() => onAddSlot(pump.id, shift.id)}
                      style={{
                        padding: '4px 8px',
                        borderRadius: 6,
                        border: '1px dashed var(--border-color)',
                        background: 'transparent',
                        color: 'var(--primary-color)',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 4,
                        fontSize: 11.5,
                      }}
                    >
                      <Plus size={12} />
                      <span>Assign Remaining Nozzle</span>
                    </button>
                  )}
                </div>
              );
            })}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
};
