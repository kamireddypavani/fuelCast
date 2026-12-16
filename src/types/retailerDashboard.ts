// src/types/retailerDashboard.ts
import type { BackendFuelType, RefillOrderResponse } from './api';

export type TankStockStatus = 'Normal' | 'Low Stock';
export type ReadingVerificationStatus =
  | 'Verified'
  | 'Review Required'
  | 'Discrepancy'
  | 'Sensor Unavailable'
  | 'Stale Reading';

export type AlertSeverityLevel = 'CRITICAL' | 'WARNING' | 'INFO';
export type OperationalAlertCategory =
  | 'LOW_STOCK_CUTOFF'
  | 'EXCESS_TESTING'
  | 'DIP_MISMATCH'
  | 'UNVERIFIED_EVAPORATION'
  | 'METER_DISCREPANCY'
  | 'MISSING_DIP'
  | 'SENSOR_UNAVAILABLE';

export interface DashboardTankModel {
  id: string;
  tankCode: string;
  tankName: string;
  fuelType: BackendFuelType;
  fuelLabel: string;
  capacityLiters: number;
  currentStockLiters: number;
  cutoffLiters: number;
  minOperationalLiters: number;
  filledPercentage: number;
  aboveCutoffLiters: number;
  remainingCapacityLiters: number;
  status: TankStockStatus;
  readingSource: 'ATG Sensor' | 'Manual Dip' | 'Estimated Stock';
  stockTypeLabel: 'Verified Physical' | 'Sensor Telemetry' | 'Estimated Stock';
  lastUpdatedAt: string;
  manualDipLiters?: number;
  manualDipMm?: number;
  manualDipAt?: string;
  manualDipStaff?: string;
  sensorDipLiters?: number;
  sensorDipMm?: number;
  sensorDipAt?: string;
  sensorAvailable: boolean;
  sensorStale: boolean;
  probeCode?: string;
  temperatureCelsius?: number;
  waterLevelMm?: number;
  discrepancyNotes: string[];
  readingHistory: TankReadingHistoryItem[];
}

export interface TankReadingHistoryItem {
  id: string;
  timestamp: string;
  source: 'ATG Sensor' | 'Manual Dip';
  volumeLiters: number;
  rawDipMm?: number;
  recordedBy: string;
  status: 'Verified' | 'Review Required' | 'Recorded';
}

export interface DipComparisonRow {
  tankId: string;
  tankCode: string;
  tankName: string;
  fuelType: BackendFuelType;
  fuelLabel: string;
  manualDipLiters: number | null;
  manualDipMm?: number;
  manualTimestamp?: string;
  manualStaffName?: string;
  sensorDipLiters: number | null;
  sensorDipMm?: number;
  sensorTimestamp?: string;
  sensorAvailable: boolean;
  sensorStale: boolean;
  differenceLiters: number | null;
  toleranceLiters: number;
  status: ReadingVerificationStatus;
  sourceNote: string;
}

export interface FuelTestingRecord {
  id: string;
  date: string;
  fuelType: BackendFuelType;
  fuelLabel: string;
  pumpId: string;
  pumpName: string;
  nozzleCode: string;
  nozzleName: string;
  shiftName: string;
  staffName: string;
  beforeReadingLiters: number;
  afterReadingLiters: number;
  authorizedLiters: number;
  actualLiters: number;
  excessLiters: number;
  returnedToTankLiters: number;
  beforeOcrImageUrl?: string;
  afterOcrImageUrl?: string;
  staffExplanation: string;
  reviewStatus: 'Approved' | 'Pending Review' | 'Flagged Excess';
  recordedAt: string;
  isMockRecord?: boolean;
}

export interface FuelEvaporationRecord {
  fuelType: BackendFuelType;
  fuelLabel: string;
  reportedEvaporationLiters: number;
  verifiedEvaporationLiters: number;
  pendingVerificationLiters: number;
  unexplainedLossLiters: number;
  status: 'Verified' | 'Pending Verification' | 'Attention Required';
  isMockRecord?: boolean;
}

export interface FuelTestingEvaporationSummaryRow {
  fuelType: BackendFuelType;
  fuelLabel: string;
  authorizedTestingLiters: number;
  actualTestingLiters: number;
  excessTestingLiters: number;
  returnedLiters: number;
  reportedEvaporationLiters: number;
  verifiedEvaporationLiters: number;
  pendingEvaporationLiters: number;
  status: 'Normal' | 'Pending Review' | 'Discrepancy';
}

export interface DashboardPumpNozzle {
  id: string;
  pointCode: string;
  name: string;
  tankId: string;
  tankName: string;
  fuelType: BackendFuelType;
  fuelLabel: string;
  openingReadingLiters?: number;
  closingReadingLiters?: number;
  isActive: boolean;
  hasDiscrepancy: boolean;
  discrepancyNote?: string;
  liveNozzleStateSupported: boolean;
  liveNozzleOpen?: boolean;
}

export interface DashboardPumpModel {
  id: string;
  pumpCode: string;
  pumpName: string;
  nozzles: DashboardPumpNozzle[];
  nozzleCount: number;
  supportedFuels: { fuelType: BackendFuelType; label: string }[];
  assignedStaffName?: string;
  currentShiftName?: string;
  verificationStatus: 'Readings Verified' | 'Pending Verification' | 'Discrepancy Flagged' | 'No Readings Yet';
  pendingDiscrepanciesCount: number;
  isActive: boolean;
}

export interface OperationalDashboardAlert {
  id: string;
  category: OperationalAlertCategory;
  severity: AlertSeverityLevel;
  title: string;
  entityLabel: string;
  quantityLabel: string;
  description: string;
  timestamp: string;
  targetType: 'tank' | 'pump' | 'testing';
  targetId: string;
}

export interface RetailerDashboardData {
  stationId: string;
  stationName: string;
  stationCode: string;
  city: string;
  state: string;
  depotName: string;
  deliveryLeadDays: number;
  telemetryConnected: boolean;
  lastUpdatedAt: string;
  selectedDate: string;
  tanks: DashboardTankModel[];
  dipComparisons: DipComparisonRow[];
  testingRecords: FuelTestingRecord[];
  evaporationRecords: FuelEvaporationRecord[];
  testingSummaryRows: FuelTestingEvaporationSummaryRow[];
  pumps: DashboardPumpModel[];
  recentDeliveries: RefillOrderResponse[];
  alerts: OperationalDashboardAlert[];
  totals: {
    totalTanks: number;
    normalTanks: number;
    lowStockTanks: number;
    totalPumps: number;
    activePumps: number;
    totalNozzles: number;
    testingTotalLiters: number;
    testingAuthorizedLiters: number;
    testingExcessLiters: number;
    testingReturnedLiters: number;
    evaporationReportedLiters: number;
    evaporationVerifiedLiters: number;
    evaporationPendingLiters: number;
  };
}
