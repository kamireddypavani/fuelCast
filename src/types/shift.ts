// src/types/shift.ts
import type { BackendFuelType } from './api';

export type ShiftOperationalStatus =
  | 'Scheduled'
  | 'In Progress'
  | 'Handover Pending'
  | 'Completed'
  | 'Discrepancy Reported';

export type StockStatus = 'Normal' | 'Low Stock' | 'Critical Stock';

export interface FuelPriceConfig {
  fuelType: BackendFuelType;
  label: string;
  pricePerLiter: number;
  updatedAt?: string;
}

export interface TankConfigExtension {
  tankId: string;
  stationId: string;
  tankName: string;
  fuelType: BackendFuelType;
  capacityLiters: number;
  currentVolumeLiters: number;
  minOperationalLiters: number;
  reorderThresholdLiters: number;
  isActive: boolean;
  isLocalOnly?: boolean;
  updatedAt?: string;
}

export interface NozzleReadingEntry {
  dispensingPointId: string;
  pointCode: string;
  pointName: string;
  fuelType: BackendFuelType;
  openingLiters: number;
  closingLiters: number;
  fuelSoldLiters: number;
  ratePerLiter: number;
  expectedAmount: number;
}

export interface ShiftPaymentCollection {
  id: string;
  shiftAssignmentId: string;
  stationId: string;
  businessDate: string;
  shiftName: string;
  staffProfileId?: string;
  staffName: string;
  cashAmount: number;
  upiAmount: number;
  cardAmount: number;
  totalCollected: number;
  expectedSalesAmount: number;
  paymentDifference: number;
  remarks?: string;
  nozzleBreakdown: NozzleReadingEntry[];
  submittedAt: string;
  persistedToBackend: boolean;
}

export interface HandoverExtendedRecord {
  handoverId: string;
  stationId: string;
  outgoingOpeningTotalLiters?: number;
  outgoingClosingTotalLiters?: number;
  totalFuelSoldLiters?: number;
  cashAmount?: number;
  upiAmount?: number;
  cardAmount?: number;
  totalCollected?: number;
  expectedSalesAmount?: number;
  paymentDiscrepancy?: number;
  outgoingRemarks?: string;
  incomingRemarks?: string;
  verifiedByIncoming?: boolean;
  discrepancyReportedByIncoming?: boolean;
  discrepancyDetails?: string;
  updatedAt: string;
}
