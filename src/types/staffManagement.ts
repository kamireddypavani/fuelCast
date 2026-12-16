// src/types/staffManagement.ts
import type { BackendFuelType, BackendShiftStatus, BackendShiftType } from './api';
import type { ManagedNozzle, ManagedPump } from './nozzleManagement';

export type StaffManagementTab = 'directory' | 'shifts' | 'roster';

export type DutyStatus =
  | 'On Duty'
  | 'Off Duty'
  | 'Scheduled'
  | 'Opening Verification Pending'
  | 'Handover Pending';

export type OperationalVerificationStatus =
  | 'Scheduled'
  | 'Opening Reading Pending'
  | 'Opening Verification Pending'
  | 'Opening Reading Verified'
  | 'In Progress'
  | 'Closing Reading Pending'
  | 'Handover Pending'
  | 'Completed'
  | 'Under Review';

export interface ShiftConfigurationItem {
  id: string;
  stationId: string;
  name: string;
  shiftType: BackendShiftType;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  isOvernight: boolean;
  isActive: boolean;
  preferredStaffCount: number;
}

export interface StaffActivityItem {
  id: string;
  timestamp: string;
  title: string;
  description: string;
  statusColor: 'green' | 'blue' | 'orange' | 'red' | 'gray';
}

export interface StaffDirectoryItem {
  id: string;
  userId: string;
  stationId: string;
  stationName: string;
  employeeCode: string;
  fullName: string;
  firstName: string;
  lastName?: string;
  countryCode: string;
  phoneNumber: string;
  formattedWhatsApp: string;
  preferredShiftType: BackendShiftType;
  preferredShiftId?: string;
  preferredShiftName: string;
  preferredShiftTimings: string;
  isActive: boolean;
  dutyStatus: DutyStatus;
  hasActiveShiftOrPendingHandover: boolean;
  currentPumpNames: string[];
  currentNozzleLabels: string[];
  todayShiftName?: string;
  todayShiftTimings?: string;
  openingVerificationStatus: string;
  currentShiftStatusLabel: string;
  handoverStatusLabel: string;
  activities: StaffActivityItem[];
}

export interface DutyAssignmentItem {
  id: string;
  stationId: string;
  shiftDate: string;
  shiftConfigId: string;
  shiftName: string;
  shiftType: BackendShiftType;
  shiftTimings: string;
  isOvernight: boolean;
  staffProfileId: string;
  staffName: string;
  staffInitials: string;
  staffActive: boolean;
  pumpId: string;
  pumpName: string;
  pumpCode: string;
  dispensingPointId?: string;
  nozzleCode?: string;
  nozzleName?: string;
  fuelType?: BackendFuelType;
  fuelLabel?: string;
  backendStatus: BackendShiftStatus;
  operationalStatus: OperationalVerificationStatus;
  hasConflict: boolean;
  conflictMessage?: string;
  notes?: string;
  scheduledStartAt: string;
  scheduledEndAt: string;
}

export interface ShiftTimelineSegment {
  id: string;
  shiftId: string;
  shiftName: string;
  shiftType: BackendShiftType;
  startMinute: number;
  endMinute: number;
  isOvernightPart: boolean;
  overnightLabel?: string;
  timeRangeLabel: string;
  isActive: boolean;
  laneIndex: number;
}

export interface StaffFormPayload {
  fullName: string;
  countryCode: string;
  phoneNumber: string;
  stationId: string;
  preferredShiftId: string;
  preferredShiftType: BackendShiftType;
}

export interface ShiftConfigFormPayload {
  name: string;
  shiftType: BackendShiftType;
  startTime: string;
  endTime: string;
  isActive: boolean;
}

export interface DutyAssignmentFormPayload {
  shiftDate: string;
  shiftConfigId: string;
  staffProfileId: string;
  pumpIds: string[];
  nozzleIds: string[];
  notes?: string;
}

export interface StaffDirectoryFilters {
  search: string;
  preferredShiftType: BackendShiftType | 'ALL';
  accountStatus: 'ALL' | 'ACTIVE' | 'INACTIVE';
  dutyStatus: DutyStatus | 'ALL';
}

export interface DutyRosterFilters {
  date: string;
  shiftConfigId: string;
  pumpId: string;
  viewMode: 'schedule' | 'list';
}

export interface StaffWorkspaceSnapshot {
  stationId: string;
  stationName: string;
  staff: StaffDirectoryItem[];
  shifts: ShiftConfigurationItem[];
  pumps: ManagedPump[];
  nozzles: ManagedNozzle[];
  assignments: DutyAssignmentItem[];
}
