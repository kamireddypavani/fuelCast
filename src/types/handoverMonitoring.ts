// src/types/handoverMonitoring.ts
import type { BackendFuelType, BackendHandoverStatus } from './api';
import type { ShiftOperationalStatus } from './shift';

export type HandoverDataSource = 'LIVE_BACKEND' | 'STATION_SCHEDULE';

export interface HandoverNozzleBreakdown {
  handoverItemId: string;
  dispensingPointId: string;
  nozzleCode: string;
  nozzleName: string;
  pumpId: string;
  pumpName: string;
  pumpCode: string;
  fuelType: BackendFuelType;
  fuelLabel: string;
  outgoingOpeningLiters?: number;
  outgoingClosingLiters?: number;
  outgoingOcrValue?: number;
  outgoingImageUrl?: string;
  outgoingSubmittedAt?: string;
  outgoingConfirmed: boolean;
  incomingOpeningLiters?: number;
  incomingOcrValue?: number;
  incomingImageUrl?: string;
  incomingSubmittedAt?: string;
  incomingConfirmed: boolean;
  fuelSoldLiters?: number;
  meterDiscrepancyLiters?: number;
  testingAuthorizedLiters?: number;
  testingActualLiters?: number;
  testingExcessLiters?: number;
  unitPriceInr?: number;
}

export interface GroupedShiftHandover {
  id: string;
  backendHandoverIds: string[];
  stationId: string;
  stationName: string;
  businessDate: string;
  outgoingShiftAssignmentId: string;
  outgoingShiftName: string;
  outgoingShiftTimings: string;
  incomingShiftAssignmentId: string;
  incomingShiftName: string;
  incomingShiftTimings: string;
  overnightHandover: boolean;
  outgoingStaffProfileId: string;
  outgoingStaffName: string;
  outgoingStaffInitials: string;
  outgoingEmployeeCode: string;
  incomingStaffProfileId: string;
  incomingStaffName: string;
  incomingStaffInitials: string;
  incomingEmployeeCode: string;
  pumpSummaryLabel: string;
  nozzles: HandoverNozzleBreakdown[];
  totalFuelSoldLiters: number;
  totalTestingAuthorizedLiters: number;
  totalTestingActualLiters: number;
  totalTestingExcessLiters: number;
  totalMeterDiscrepancyLiters: number;
  cashAmount?: number;
  upiAmount?: number;
  cardAmount?: number;
  totalCollected?: number;
  expectedSalesAmount?: number;
  paymentDifference?: number;
  outgoingRemarks?: string;
  incomingRemarks?: string;
  discrepancyReason?: string;
  discrepancyRaisedAt?: string;
  resolutionNotes?: string;
  resolvedByName?: string;
  resolvedAt?: string;
  completedAt?: string;
  backendStatus: BackendHandoverStatus;
  operationalStatus: ShiftOperationalStatus;
  dataSource: HandoverDataSource;
  createdAt: string;
}

export interface HandoverFilterState {
  date: string | null;
  shiftName: string;
  staffQuery: string;
  nozzleId: string;
  status: ShiftOperationalStatus | 'ALL';
  overnightOnly: boolean;
}
