// src/utils/shiftTimeline.ts
import dayjs from 'dayjs';
import {
  calculateShiftDurationMinutes,
  formatTime12h,
  isOvernightShift,
  parseTimeToMinutes,
} from './shiftCalculations';
import type {
  DutyAssignmentItem,
  ShiftConfigurationItem,
  ShiftTimelineSegment,
} from '../types/staffManagement';

export function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'ST';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function formatDurationHours(minutes: number): string {
  const hours = minutes / 60;
  if (Number.isInteger(hours)) {
    return `${hours} ${hours === 1 ? 'Hour' : 'Hours'}`;
  }
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h}h ${m}m`;
}

export function parsePhoneParts(rawPhone?: string | null): { countryCode: string; phone: string } {
  if (!rawPhone) return { countryCode: '+91', phone: '' };
  const cleaned = rawPhone.trim();
  const match = cleaned.match(/^(\+\d{1,3})\s*(.+)$/);
  if (match) {
    return { countryCode: match[1], phone: match[2].replace(/\D/g, '') };
  }
  const digits = cleaned.replace(/\D/g, '');
  if (digits.length > 10 && digits.startsWith('91')) {
    return { countryCode: '+91', phone: digits.slice(2) };
  }
  return { countryCode: '+91', phone: digits };
}

export function formatWhatsAppNumber(countryCode: string, phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) {
    return `${countryCode} ${digits.slice(0, 5)} ${digits.slice(5)}`;
  }
  return `${countryCode} ${digits}`;
}

export function getShiftTypePalette(shiftType: string): {
  bg: string;
  border: string;
  text: string;
  tagColor: string;
} {
  switch (shiftType.toUpperCase()) {
    case 'MORNING':
      return {
        bg: 'rgba(22, 163, 74, 0.08)',
        border: 'rgba(22, 163, 74, 0.35)',
        text: '#15803d',
        tagColor: 'success',
      };
    case 'AFTERNOON':
    case 'EVENING':
      return {
        bg: 'rgba(37, 99, 235, 0.08)',
        border: 'rgba(37, 99, 235, 0.35)',
        text: '#1d4ed8',
        tagColor: 'processing',
      };
    case 'NIGHT':
      return {
        bg: 'rgba(124, 58, 237, 0.09)',
        border: 'rgba(124, 58, 237, 0.35)',
        text: '#6d28d9',
        tagColor: 'purple',
      };
    case 'CUSTOM':
    default:
      return {
        bg: 'rgba(217, 119, 6, 0.09)',
        border: 'rgba(217, 119, 6, 0.35)',
        text: '#b45309',
        tagColor: 'warning',
      };
  }
}

/**
 * Builds 24-hour timeline lanes (0..1440 min). Splits overnight shifts into
 * [start..1440] and [0..end] continuation blocks, and stacks overlapping shifts on separate lanes.
 */
export function buildTimelineLanes(shifts: ShiftConfigurationItem[]): {
  lanes: ShiftTimelineSegment[][];
  coverageGaps: Array<{ startMinute: number; endMinute: number }>;
} {
  const activeShifts = shifts.filter((s) => s.isActive);
  const rawSegments: Omit<ShiftTimelineSegment, 'laneIndex'>[] = [];

  activeShifts.forEach((shift) => {
    const startMin = parseTimeToMinutes(shift.startTime);
    const endMin = parseTimeToMinutes(shift.endTime);
    const overnight = isOvernightShift(shift.startTime, shift.endTime);
    const rangeLabel = `${formatTime12h(shift.startTime)} – ${formatTime12h(shift.endTime)}`;

    if (!overnight) {
      rawSegments.push({
        id: `${shift.id}-day`,
        shiftId: shift.id,
        shiftName: shift.name,
        shiftType: shift.shiftType,
        startMinute: startMin,
        endMinute: endMin,
        isOvernightPart: false,
        timeRangeLabel: rangeLabel,
        isActive: shift.isActive,
      });
    } else {
      rawSegments.push({
        id: `${shift.id}-eve`,
        shiftId: shift.id,
        shiftName: shift.name,
        shiftType: shift.shiftType,
        startMinute: startMin,
        endMinute: 1440,
        isOvernightPart: true,
        overnightLabel: 'Starts',
        timeRangeLabel: rangeLabel,
        isActive: shift.isActive,
      });
      if (endMin > 0) {
        rawSegments.push({
          id: `${shift.id}-am`,
          shiftId: shift.id,
          shiftName: shift.name,
          shiftType: shift.shiftType,
          startMinute: 0,
          endMinute: endMin,
          isOvernightPart: true,
          overnightLabel: 'Next Day Cont.',
          timeRangeLabel: rangeLabel,
          isActive: shift.isActive,
        });
      }
    }
  });

  rawSegments.sort((a, b) => a.startMinute - b.startMinute || a.endMinute - b.endMinute);

  const lanes: ShiftTimelineSegment[][] = [];
  rawSegments.forEach((seg) => {
    let placedIndex = lanes.findIndex((lane) =>
      lane.every((existing) => Math.max(existing.startMinute, seg.startMinute) >= Math.min(existing.endMinute, seg.endMinute))
    );
    if (placedIndex === -1) {
      placedIndex = lanes.length;
      lanes.push([]);
    }
    lanes[placedIndex].push({ ...seg, laneIndex: placedIndex });
  });

  // Compute uncovered gaps in [0, 1440)
  const mergedCoverage: Array<[number, number]> = [];
  rawSegments
    .map((s) => [s.startMinute, s.endMinute] as [number, number])
    .sort((a, b) => a[0] - b[0])
    .forEach(([s, e]) => {
      const last = mergedCoverage[mergedCoverage.length - 1];
      if (!last || s > last[1]) {
        mergedCoverage.push([s, e]);
      } else {
        last[1] = Math.max(last[1], e);
      }
    });

  const coverageGaps: Array<{ startMinute: number; endMinute: number }> = [];
  let cursor = 0;
  mergedCoverage.forEach(([s, e]) => {
    if (s > cursor) {
      coverageGaps.push({ startMinute: cursor, endMinute: s });
    }
    cursor = Math.max(cursor, e);
  });
  if (cursor < 1440) {
    coverageGaps.push({ startMinute: cursor, endMinute: 1440 });
  }

  return { lanes, coverageGaps };
}

function getCalendarRangeMs(shiftDate: string, startTime: string, endTime: string): [number, number] {
  const start = dayjs(`${shiftDate} ${startTime.slice(0, 5)}`, 'YYYY-MM-DD HH:mm');
  let end = dayjs(`${shiftDate} ${endTime.slice(0, 5)}`, 'YYYY-MM-DD HH:mm');
  if (!end.isAfter(start)) {
    end = end.add(1, 'day');
  }
  return [start.valueOf(), end.valueOf()];
}

export function checkDutyAssignmentConflicts(params: {
  shiftDate: string;
  shiftConfig: ShiftConfigurationItem;
  staffProfileId: string;
  nozzleIds: string[];
  existingAssignments: DutyAssignmentItem[];
  shiftConfigs: ShiftConfigurationItem[];
  excludeAssignmentId?: string;
}): {
  staffConflicts: DutyAssignmentItem[];
  nozzleConflicts: DutyAssignmentItem[];
} {
  const {
    shiftDate,
    shiftConfig,
    staffProfileId,
    nozzleIds,
    existingAssignments,
    shiftConfigs,
    excludeAssignmentId,
  } = params;

  const shiftMap = new Map(shiftConfigs.map((s) => [s.id, s]));
  const targetRange = getCalendarRangeMs(shiftDate, shiftConfig.startTime, shiftConfig.endTime);
  const nozzleSet = new Set(nozzleIds);

  const staffConflicts: DutyAssignmentItem[] = [];
  const nozzleConflicts: DutyAssignmentItem[] = [];

  existingAssignments.forEach((item) => {
    if (excludeAssignmentId && item.id === excludeAssignmentId) return;
    if (item.backendStatus === 'CANCELLED') return;

    const cfg = shiftMap.get(item.shiftConfigId);
    const itemStart = cfg?.startTime || dayjs(item.scheduledStartAt).format('HH:mm:ss');
    const itemEnd = cfg?.endTime || dayjs(item.scheduledEndAt).format('HH:mm:ss');
    const itemRange = getCalendarRangeMs(item.shiftDate, itemStart, itemEnd);

    const overlaps = Math.max(targetRange[0], itemRange[0]) < Math.min(targetRange[1], itemRange[1]);
    if (!overlaps) return;

    if (item.staffProfileId === staffProfileId) {
      const sameShiftDate = item.shiftConfigId === shiftConfig.id && item.shiftDate === shiftDate;
      if (!sameShiftDate) {
        staffConflicts.push(item);
      } else if (item.dispensingPointId && nozzleSet.has(item.dispensingPointId)) {
        staffConflicts.push(item);
      }
    }

    if (item.dispensingPointId && nozzleSet.has(item.dispensingPointId)) {
      nozzleConflicts.push(item);
    }
  });

  return { staffConflicts, nozzleConflicts };
}

export function buildShiftTimingLabel(startTime: string, endTime: string): string {
  const durationMins = calculateShiftDurationMinutes(startTime, endTime);
  return `${formatTime12h(startTime)} – ${formatTime12h(endTime)} · ${formatDurationHours(durationMins)}`;
}
