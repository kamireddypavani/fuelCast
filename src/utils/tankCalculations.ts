// src/utils/tankCalculations.ts
import type {
  DipComparisonRow,
  FuelEvaporationRecord,
  FuelTestingEvaporationSummaryRow,
  FuelTestingRecord,
  ReadingVerificationStatus,
} from '../types/retailerDashboard';
import type { BackendFuelType } from '../types/api';

export const DEFAULT_REORDER_CUTOFF_LITERS = 4000;
export const DEFAULT_DIP_TOLERANCE_LITERS = 35;

/**
 * Solves horizontal circular cylinder volume-to-height relation.
 * For angle theta in [0, pi], volume fraction V(theta) = (theta - sin(theta)*cos(theta)) / pi
 * and liquid height fraction h = (1 - cos(theta)) / 2.
 */
export function volumeFractionToCylinderHeightFraction(volumeFraction: number): number {
  const v = Math.min(1, Math.max(0, volumeFraction));
  if (v <= 0) return 0;
  if (v >= 1) return 1;

  const target = v * Math.PI;
  let low = 0;
  let high = Math.PI;

  for (let i = 0; i < 28; i += 1) {
    const mid = (low + high) / 2;
    const area = mid - Math.sin(mid) * Math.cos(mid);
    if (area < target) {
      low = mid;
    } else {
      high = mid;
    }
  }

  const theta = (low + high) / 2;
  return (1 - Math.cos(theta)) / 2;
}

export function calculateTankFillMetrics(
  currentStockLiters: number,
  capacityLiters: number,
  cutoffLiters: number = DEFAULT_REORDER_CUTOFF_LITERS
) {
  const safeCap = Math.max(1, capacityLiters);
  const safeCurrent = Math.min(safeCap, Math.max(0, currentStockLiters));
  const safeCutoff = Math.min(safeCap, Math.max(0, cutoffLiters));

  const volumeFraction = safeCurrent / safeCap;
  const cutoffVolumeFraction = safeCutoff / safeCap;

  const fillHeightFraction = volumeFractionToCylinderHeightFraction(volumeFraction);
  const cutoffHeightFraction = volumeFractionToCylinderHeightFraction(cutoffVolumeFraction);

  const filledPercentage = Math.round(volumeFraction * 1000) / 10;
  const aboveCutoffLiters = Math.max(0, Math.round((safeCurrent - safeCutoff) * 100) / 100);
  const remainingCapacityLiters = Math.max(0, Math.round((safeCap - safeCurrent) * 100) / 100);
  const isLowStock = safeCurrent <= safeCutoff;

  return {
    filledPercentage,
    aboveCutoffLiters,
    remainingCapacityLiters,
    isLowStock,
    fillHeightFraction,
    cutoffHeightFraction,
  };
}

export function evaluateDipComparison(params: {
  manualDipLiters: number | null;
  sensorDipLiters: number | null;
  sensorAvailable: boolean;
  sensorStale: boolean;
  toleranceLiters?: number;
}): { differenceLiters: number | null; status: ReadingVerificationStatus } {
  const {
    manualDipLiters,
    sensorDipLiters,
    sensorAvailable,
    sensorStale,
    toleranceLiters = DEFAULT_DIP_TOLERANCE_LITERS,
  } = params;

  if (!sensorAvailable || sensorDipLiters === null) {
    return { differenceLiters: null, status: 'Sensor Unavailable' };
  }
  if (sensorStale) {
    const diff = manualDipLiters !== null ? Math.round((manualDipLiters - sensorDipLiters) * 100) / 100 : null;
    return { differenceLiters: diff, status: 'Stale Reading' };
  }
  if (manualDipLiters === null) {
    return { differenceLiters: null, status: 'Review Required' };
  }

  // Only subtract calibrated litre volumes of compatible units
  const differenceLiters = Math.round((manualDipLiters - sensorDipLiters) * 100) / 100;
  const absDiff = Math.abs(differenceLiters);

  if (absDiff <= toleranceLiters) {
    return { differenceLiters, status: 'Verified' };
  }
  if (absDiff <= toleranceLiters * 2) {
    return { differenceLiters, status: 'Review Required' };
  }
  return { differenceLiters, status: 'Discrepancy' };
}

export function aggregateTestingAndEvaporation(
  testingRecords: FuelTestingRecord[],
  evaporationRecords: FuelEvaporationRecord[]
): FuelTestingEvaporationSummaryRow[] {
  const fuelMap = new Map<BackendFuelType, FuelTestingEvaporationSummaryRow>();

  const ensureRow = (fuelType: BackendFuelType, fuelLabel: string): FuelTestingEvaporationSummaryRow => {
    const existing = fuelMap.get(fuelType);
    if (existing) return existing;
    const created: FuelTestingEvaporationSummaryRow = {
      fuelType,
      fuelLabel,
      authorizedTestingLiters: 0,
      actualTestingLiters: 0,
      excessTestingLiters: 0,
      returnedLiters: 0,
      reportedEvaporationLiters: 0,
      verifiedEvaporationLiters: 0,
      pendingEvaporationLiters: 0,
      status: 'Normal',
    };
    fuelMap.set(fuelType, created);
    return created;
  };

  testingRecords.forEach((rec) => {
    const row = ensureRow(rec.fuelType, rec.fuelLabel);
    row.authorizedTestingLiters += rec.authorizedLiters;
    row.actualTestingLiters += rec.actualLiters;
    row.excessTestingLiters += rec.excessLiters;
    row.returnedLiters += rec.returnedToTankLiters;
  });

  evaporationRecords.forEach((evap) => {
    const row = ensureRow(evap.fuelType, evap.fuelLabel);
    row.reportedEvaporationLiters += evap.reportedEvaporationLiters;
    row.verifiedEvaporationLiters += evap.verifiedEvaporationLiters;
    row.pendingEvaporationLiters += evap.pendingVerificationLiters;
  });

  return Array.from(fuelMap.values()).map((row) => {
    const hasExcess = row.excessTestingLiters > 0;
    const hasPendingEvap = row.pendingEvaporationLiters > 0;
    return {
      ...row,
      authorizedTestingLiters: Math.round(row.authorizedTestingLiters * 100) / 100,
      actualTestingLiters: Math.round(row.actualTestingLiters * 100) / 100,
      excessTestingLiters: Math.round(row.excessTestingLiters * 100) / 100,
      returnedLiters: Math.round(row.returnedLiters * 100) / 100,
      reportedEvaporationLiters: Math.round(row.reportedEvaporationLiters * 100) / 100,
      verifiedEvaporationLiters: Math.round(row.verifiedEvaporationLiters * 100) / 100,
      pendingEvaporationLiters: Math.round(row.pendingEvaporationLiters * 100) / 100,
      status: hasExcess ? 'Discrepancy' : hasPendingEvap ? 'Pending Review' : 'Normal',
    };
  });
}

export function getDipStatusColor(status: DipComparisonRow['status']): string {
  switch (status) {
    case 'Verified':
      return 'success';
    case 'Review Required':
    case 'Stale Reading':
      return 'warning';
    case 'Discrepancy':
      return 'error';
    case 'Sensor Unavailable':
    default:
      return 'default';
  }
}
