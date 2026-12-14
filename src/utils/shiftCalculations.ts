// src/utils/shiftCalculations.ts
import dayjs from 'dayjs';
import type {
  BackendHandoverStatus,
  BackendShiftStatus,
  ShiftAssignmentResponse,
  ShiftConfigResponse,
} from '../types/api';
import type { ShiftOperationalStatus, StockStatus } from '../types/shift';

export function parseTimeToMinutes(timeStr?: string | null): number {
  if (!timeStr) return 0;
  const parts = timeStr.trim().split(':');
  const hours = Number.parseInt(parts[0] || '0', 10);
  const minutes = Number.parseInt(parts[1] || '0', 10);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return 0;
  return (hours % 24) * 60 + (minutes % 60);
}

export function formatTime12h(timeStr?: string | null): string {
  if (!timeStr) return '—';
  const parsed = dayjs(timeStr.length === 5 ? `${timeStr}:00` : timeStr, 'HH:mm:ss');
  return parsed.isValid() ? parsed.format('hh:mm A') : timeStr;
}

export function isOvernightShift(startTime: string, endTime: string): boolean {
  return parseTimeToMinutes(endTime) <= parseTimeToMinutes(startTime);
}

export function calculateShiftDurationMinutes(startTime: string, endTime: string): number {
  const start = parseTimeToMinutes(startTime);
  const end = parseTimeToMinutes(endTime);
  if (end > start) return end - start;
  return 1440 - start + end;
}

export function formatShiftDuration(minutes: number): string {
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (mins === 0) return `${hrs}h 00m`;
  return `${hrs}h ${String(mins).padStart(2, '0')}m`;
}

/**
 * Splits a daily shift template onto [0, 1440) segments for overlap checks.
 * Exact boundary touch (e.g. 14:00 == 14:00) is allowed and does not overlap.
 */
function getDailySegments(startTime: string, endTime: string): Array<[number, number]> {
  const start = parseTimeToMinutes(startTime);
  const end = parseTimeToMinutes(endTime);
  if (end > start) {
    return [[start, end]];
  }
  const segments: Array<[number, number]> = [[start, 1440]];
  if (end > 0) {
    segments.push([0, end]);
  }
  return segments;
}

function segmentsOverlap(a: [number, number], b: [number, number]): boolean {
  return Math.max(a[0], b[0]) < Math.min(a[1], b[1]);
}

export function doShiftTimesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  const segsA = getDailySegments(startA, endA);
  const segsB = getDailySegments(startB, endB);
  return segsA.some((sa) => segsB.some((sb) => segmentsOverlap(sa, sb)));
}

export function findOverlappingShifts(
  candidateStart: string,
  candidateEnd: string,
  existingConfigs: ShiftConfigResponse[],
  excludeConfigId?: string
): ShiftConfigResponse[] {
  return existingConfigs.filter((cfg) => {
    if (excludeConfigId && cfg.id === excludeConfigId) return false;
    const isActive = cfg.isActive ?? cfg.active ?? true;
    if (!isActive) return false;
    return doShiftTimesOverlap(candidateStart, candidateEnd, cfg.startTime, cfg.endTime);
  });
}

function getAbsoluteIntervalMs(shiftDate: string, startTime: string, endTime: string): [number, number] {
  const start = dayjs(`${shiftDate} ${startTime.slice(0, 5)}`, 'YYYY-MM-DD HH:mm');
  let end = dayjs(`${shiftDate} ${endTime.slice(0, 5)}`, 'YYYY-MM-DD HH:mm');
  if (!end.isAfter(start)) {
    end = end.add(1, 'day');
  }
  return [start.valueOf(), end.valueOf()];
}

export function findAssignmentConflicts(params: {
  shiftDate: string;
  shiftConfig: ShiftConfigResponse;
  staffProfileId: string;
  nozzleIds: string[];
  existingAssignments: ShiftAssignmentResponse[];
  shiftConfigs: ShiftConfigResponse[];
  excludeAssignmentId?: string;
}): { staffConflicts: ShiftAssignmentResponse[]; nozzleConflicts: ShiftAssignmentResponse[] } {
  const {
    shiftDate,
    shiftConfig,
    staffProfileId,
    nozzleIds,
    existingAssignments,
    shiftConfigs,
    excludeAssignmentId,
  } = params;

  const configMap = new Map<string, ShiftConfigResponse>();
  shiftConfigs.forEach((c) => configMap.set(c.id, c));

  const targetInterval = getAbsoluteIntervalMs(shiftDate, shiftConfig.startTime, shiftConfig.endTime);
  const nozzleSet = new Set(nozzleIds);

  const staffConflicts: ShiftAssignmentResponse[] = [];
  const nozzleConflicts: ShiftAssignmentResponse[] = [];

  existingAssignments.forEach((existing) => {
    if (excludeAssignmentId && existing.id === excludeAssignmentId) return;
    if (existing.status === 'CANCELLED') return;

    const existingCfg = configMap.get(existing.shiftConfigId);
    const existingStart = existingCfg?.startTime || dayjs(existing.scheduledStartAt).format('HH:mm:ss');
    const existingEnd = existingCfg?.endTime || dayjs(existing.scheduledEndAt).format('HH:mm:ss');
    const existingInterval = getAbsoluteIntervalMs(existing.shiftDate, existingStart, existingEnd);

    const overlaps =
      Math.max(targetInterval[0], existingInterval[0]) < Math.min(targetInterval[1], existingInterval[1]);
    if (!overlaps) return;

    if (existing.staffProfileId === staffProfileId) {
      // Allow same staff on the same shift & date ONLY if assigning a different nozzle
      const sameShiftAndDate =
        existing.shiftConfigId === shiftConfig.id && existing.shiftDate === shiftDate;
      if (!sameShiftAndDate) {
        staffConflicts.push(existing);
      } else if (
        existing.dispensingPointId &&
        nozzleSet.has(existing.dispensingPointId)
      ) {
        staffConflicts.push(existing);
      }
    }

    if (existing.dispensingPointId && nozzleSet.has(existing.dispensingPointId)) {
      nozzleConflicts.push(existing);
    }
  });

  return { staffConflicts, nozzleConflicts };
}

export function round2(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

export function calculateFuelSold(openingLiters: number, closingLiters: number): number {
  return round2(closingLiters - openingLiters);
}

export function validateClosingReading(
  openingLiters: number | null | undefined,
  closingLiters: number | null | undefined
): { valid: boolean; message?: string } {
  if (closingLiters === null || closingLiters === undefined || Number.isNaN(closingLiters)) {
    return { valid: false, message: 'Closing meter reading is required.' };
  }
  if (closingLiters < 0) {
    return { valid: false, message: 'Closing reading cannot be negative.' };
  }
  if (openingLiters !== null && openingLiters !== undefined && closingLiters < openingLiters) {
    return {
      valid: false,
      message: `Closing reading (${closingLiters.toLocaleString()} L) cannot be less than opening reading (${openingLiters.toLocaleString()} L).`,
    };
  }
  return { valid: true };
}

export function calculatePaymentSummary(
  nozzleEntries: Array<{ fuelSoldLiters: number; ratePerLiter: number }>,
  cashAmount: number,
  upiAmount: number,
  cardAmount: number
) {
  const expectedSalesAmount = round2(
    nozzleEntries.reduce((sum, item) => sum + Math.max(0, item.fuelSoldLiters) * Math.max(0, item.ratePerLiter), 0)
  );
  const totalCollected = round2(Math.max(0, cashAmount) + Math.max(0, upiAmount) + Math.max(0, cardAmount));
  const paymentDifference = round2(totalCollected - expectedSalesAmount);
  const discrepancyStatus: 'Balanced' | 'Shortage' | 'Excess' =
    Math.abs(paymentDifference) < 0.01 ? 'Balanced' : paymentDifference < 0 ? 'Shortage' : 'Excess';

  return {
    expectedSalesAmount,
    totalCollected,
    paymentDifference,
    discrepancyStatus,
  };
}

export function getTankStockStatus(
  currentLiters: number,
  minOperationalLiters: number,
  reorderThresholdLiters: number
): StockStatus {
  if (currentLiters <= minOperationalLiters) return 'Critical Stock';
  if (currentLiters <= reorderThresholdLiters) return 'Low Stock';
  return 'Normal';
}

export function mapShiftOperationalStatus(
  status: BackendShiftStatus | string,
  options?: { handoverPending?: boolean; discrepancyReported?: boolean }
): ShiftOperationalStatus {
  if (options?.discrepancyReported) return 'Discrepancy Reported';
  if (options?.handoverPending) return 'Handover Pending';
  switch ((status || '').toUpperCase()) {
    case 'ACTIVE':
      return 'In Progress';
    case 'COMPLETED':
      return 'Completed';
    case 'CANCELLED':
      return 'Completed';
    case 'SCHEDULED':
    default:
      return 'Scheduled';
  }
}

export function mapHandoverOperationalStatus(status: BackendHandoverStatus | string): ShiftOperationalStatus {
  switch ((status || '').toUpperCase()) {
    case 'DISCREPANCY':
      return 'Discrepancy Reported';
    case 'COMPLETED':
    case 'RESOLVED':
      return 'Completed';
    case 'PENDING':
    default:
      return 'Handover Pending';
  }
}

export function getOperationalStatusTagColor(status: ShiftOperationalStatus): string {
  switch (status) {
    case 'Scheduled':
      return 'default';
    case 'In Progress':
      return 'processing';
    case 'Handover Pending':
      return 'warning';
    case 'Completed':
      return 'success';
    case 'Discrepancy Reported':
      return 'error';
  }
}

export function formatCurrencyInr(amount: number): string {
  return `₹${amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}
