// src/types/nozzleManagement.ts
import type { BackendFuelType } from './api';

export type VerificationBadgeStatus = 'Verified' | 'Pending Verification' | 'Discrepancy' | 'No Readings';

export interface PumpMetadata {
  id: string;
  stationId: string;
  pumpName: string;
  pumpCode: string;
  manufacturer?: string;
  modelNumber?: string;
  serialNumber?: string;
  installationDate?: string;
  isActive: boolean;
  isLocalOnly?: boolean;
}

export interface ManagedNozzle {
  id: string;
  stationId: string;
  pumpId: string;
  pumpName: string;
  pumpCode: string;
  tankId: string;
  tankName: string;
  tankActive: boolean;
  pointCode: string;
  name: string;
  fuelType: BackendFuelType;
  fuelLabel: string;
  initialTotalizerLiters: number;
  latestVerifiedReadingLiters?: number;
  latestMeterReadingLiters: number;
  latestReadingTimestamp?: string;
  latestReadingSource?: 'OCR Verified' | 'Manual / Initial';
  latestSubmittedByStaff?: string;
  latestReadingVerified: boolean;
  isActive: boolean;
  hasHistoricalReadings: boolean;
  hasActiveShiftAssignment: boolean;
  assignedStaffName?: string;
  currentShiftName?: string;
  currentShiftTimings?: string;
  assignmentDate?: string;
  dutyStatus?: string;
  verificationStatus: VerificationBadgeStatus;
  pendingDiscrepanciesCount: number;
  initialImageUrl?: string;
}

export interface ManagedPump extends PumpMetadata {
  nozzles: ManagedNozzle[];
  hasActiveShiftAssignment: boolean;
}

export interface NozzleMeterReadingDetail {
  id: string;
  shiftDate: string;
  shiftName: string;
  staffName: string;
  previousShiftClosingLiters?: number;
  openingReadingLiters?: number;
  closingReadingLiters?: number;
  latestAvailableReadingLiters: number;
  totalMeteredDispensingLiters?: number;
  openingDifferenceLiters?: number;
  readingSource: 'OCR Verified' | 'Manual / Initial';
  submittedAt?: string;
  openingImageUrl?: string;
  closingImageUrl?: string;
  openingOcrValue?: number;
  closingOcrValue?: number;
  isShiftFinalized: boolean;
  verificationStatus: VerificationBadgeStatus;
  flagReason?: string;
  testingQuantityLiters: number;
}

export interface NozzleTestingRecord {
  id: string;
  nozzleId: string;
  testedAt: string;
  staffName: string;
  shiftName: string;
  reason: string;
  authorizedLiters: number;
  beforeReadingLiters: number;
  afterReadingLiters: number;
  actualLiters: number;
  excessLiters: number;
  returnedToTankLiters: number;
  verificationStatus: 'Approved' | 'Discrepancy - Review Required' | 'Pending Verification';
  beforeImageUrl?: string;
  afterImageUrl?: string;
  isMockRecord?: boolean;
}

export interface NozzleFormPayload {
  pumpId: string;
  name: string;
  pointCode: string;
  fuelType: BackendFuelType;
  tankId: string;
  initialTotalizerLiters?: number;
  initialImageUrl?: string;
  isActive: boolean;
}

export interface PumpFormPayload {
  pumpName: string;
  pumpCode: string;
  manufacturer?: string;
  modelNumber?: string;
  serialNumber?: string;
  installationDate?: string;
  isActive: boolean;
  nozzles?: Omit<NozzleFormPayload, 'pumpId'>[];
}

export interface NozzleFilterState {
  search: string;
  fuelType: BackendFuelType | 'ALL';
  tankId: string;
  status: 'ALL' | 'ACTIVE' | 'INACTIVE';
}
