// src/services/retailerService.ts
import { apiClient, unwrap } from './apiClient';
import type {
  ApiResponse,
  BackendCorrectionStatus,
  BackendDemandScenario,
  BackendDisputeCategory,
  BackendDisputeStatus,
  BackendFuelType,
  BackendHandoverStatus,
  BackendOrderUrgency,
  BackendShiftStatus,
  BackendShiftType,
  CorrectionRequestResponse,
  DailySalesSummaryResponse,
  DispensingPointResponse,
  DisputeDashboardResponse,
  DisputeTicketResponse,
  FuelEvaporationRecordResponse,
  FuelPumpResponse,
  FuelTankResponse,
  FuelTestingRecordResponse,
  MeterReadingResponse,
  OperationalAlertResponse,
  RefillOrderResponse,
  RetailerDashboardResponse,
  RetailerForecastResponse,
  ShiftAssignmentResponse,
  ShiftConfigResponse,
  ShiftHandoverResponse,
  ShiftPaymentCollectionResponse,
  StaffProfileResponse,
  StationFuelPriceResponse,
  StationResponse,
  TankSensorReadingResponse,
} from '../types/api';

export interface CreateStationPayload {
  retailerId: string;
  name: string;
  stationCode: string;
  address?: string;
  city?: string;
  state?: string;
  latitude?: number;
  longitude?: number;
  depotName?: string;
  deliveryLeadDays?: number;
  officialEmail?: string;
  pesoLicenseNumber?: string;
  syncMode?: string;
  telemetryActive?: boolean;
  tanks?: {
    tankName: string;
    fuelType: BackendFuelType;
    currentVolumeLiters: number;
    capacityLiters: number;
    minSafeBufferLiters: number;
    avgDailySalesLiters: number;
    probeCode?: string;
    nozzleCount?: number;
    nozzlePrefix?: string;
  }[];
}

export interface CreateRefillPayload {
  stationId: string;
  tankId?: string;
  fuelType: BackendFuelType;
  requestedQuantityLiters: number;
  urgency?: BackendOrderUrgency;
  scheduledDate?: string;
  notes?: string;
}

export interface DispensingPointPayload {
  pumpId?: string;
  tankId: string;
  pointCode: string;
  name: string;
  dispensingUnitName?: string;
  initialTotalizerLiters?: number;
  initialImageUrl?: string;
  isActive?: boolean;
}

export interface FuelPumpPayload {
  pumpCode: string;
  pumpName: string;
  manufacturer?: string;
  modelNumber?: string;
  serialNumber?: string;
  installationDate?: string;
  isActive?: boolean;
}

export interface TankConfigUpdatePayload {
  tankName?: string;
  minSafeBufferLiters?: number;
  reorderThresholdLiters?: number;
  isActive?: boolean;
}

export interface FuelPriceUpdatePayload {
  fuelType: BackendFuelType;
  label?: string;
  pricePerLiter: number;
}

export interface OnboardStaffPayload {
  stationId: string;
  firstName: string;
  lastName?: string;
  email: string;
  phoneNumber?: string;
  employeeCode?: string;
  designation?: string;
  preferredShiftId?: string;
  preferredShiftType?: BackendShiftType;
  emergencyContact?: string;
  joiningDate?: string;
  bunkManager?: boolean;
  grantCorrectionApproval?: boolean;
  initialPassword?: string;
  sendActivationEmail?: boolean;
}

export interface UpdateStaffPayload {
  stationId?: string;
  firstName?: string;
  lastName?: string;
  phoneNumber?: string;
  designation?: string;
  preferredShiftId?: string;
  preferredShiftType?: BackendShiftType;
  emergencyContact?: string;
  isBunkManager?: boolean;
  grantCorrectionApproval?: boolean;
  isActive?: boolean;
}

export interface ShiftConfigPayload {
  name: string;
  shiftType: BackendShiftType;
  startTime: string;
  endTime: string;
}

export interface CreateShiftAssignmentPayload {
  stationId: string;
  shiftConfigId: string;
  staffProfileId: string;
  dispensingPointId?: string;
  shiftDate: string;
  notes?: string;
}

export interface CreateDisputePayload {
  stationId: string;
  refillOrderId?: string;
  category: BackendDisputeCategory;
  severity?: BackendOrderUrgency;
  description: string;
  retailerRequestedAction?: string;
}

export const retailerService = {
  getDashboard(retailerId?: string) {
    return unwrap<RetailerDashboardResponse>(
      apiClient.get<ApiResponse<RetailerDashboardResponse>>('/retailer/dashboard', {
        params: retailerId ? { retailerId } : undefined,
      })
    );
  },

  getStations(retailerId?: string) {
    return unwrap<StationResponse[]>(
      apiClient.get<ApiResponse<StationResponse[]>>('/retailer/stations', {
        params: retailerId ? { retailerId } : undefined,
      })
    );
  },

  createStation(payload: CreateStationPayload, retailerId?: string) {
    return unwrap<StationResponse>(
      apiClient.post<ApiResponse<StationResponse>>('/retailer/stations', payload, {
        params: retailerId ? { retailerId } : undefined,
      })
    );
  },

  getStationProfile(stationId: string) {
    return unwrap<StationResponse>(
      apiClient.get<ApiResponse<StationResponse>>(`/retailer/stations/${stationId}/profile`)
    );
  },

  updateStationProfile(stationId: string, payload: Partial<StationResponse>) {
    return unwrap<StationResponse>(
      apiClient.put<ApiResponse<StationResponse>>(`/retailer/stations/${stationId}/profile`, payload)
    );
  },

  recordDipReading(tankId: string, currentVolumeLiters: number, avgDailySalesLiters?: number) {
    return unwrap<FuelTankResponse>(
      apiClient.patch<ApiResponse<FuelTankResponse>>(`/retailer/tanks/${tankId}/dip`, {
        currentVolumeLiters,
        avgDailySalesLiters,
      })
    );
  },

  recordSensorReading(tankId: string, measuredVolumeLiters: number, temperatureCelsius = 28.5, waterLevelMm = 0.0) {
    return unwrap<TankSensorReadingResponse>(
      apiClient.post<ApiResponse<TankSensorReadingResponse>>(`/retailer/tanks/${tankId}/sensor-reading`, {
        measuredVolumeLiters,
        temperatureCelsius,
        waterLevelMm,
        sensorSource: 'ATG_SENSOR',
      })
    );
  },

  getSensorHistory(stationId: string, tankId: string) {
    return unwrap<TankSensorReadingResponse[]>(
      apiClient.get<ApiResponse<TankSensorReadingResponse[]>>(
        `/retailer/stations/${stationId}/tanks/${tankId}/sensor-history`
      )
    );
  },

  getStationReadings(stationId: string) {
    return unwrap<MeterReadingResponse[]>(
      apiClient.get<ApiResponse<MeterReadingResponse[]>>(`/retailer/stations/${stationId}/readings`)
    );
  },

  getStationForecast(stationId: string, scenario?: BackendDemandScenario) {
    return unwrap<RetailerForecastResponse>(
      apiClient.get<ApiResponse<RetailerForecastResponse>>(`/retailer/stations/${stationId}/forecast`, {
        params: scenario ? { scenario } : undefined,
      })
    );
  },

  getMyRefillOrders(retailerId?: string) {
    return unwrap<RefillOrderResponse[]>(
      apiClient.get<ApiResponse<RefillOrderResponse[]>>('/retailer/refills', {
        params: retailerId ? { retailerId } : undefined,
      })
    );
  },

  requestRefill(payload: CreateRefillPayload, retailerId?: string) {
    return unwrap<RefillOrderResponse>(
      apiClient.post<ApiResponse<RefillOrderResponse>>('/retailer/refills', payload, {
        params: retailerId ? { retailerId } : undefined,
      })
    );
  },

  updateRefillRequest(orderId: string, payload: CreateRefillPayload, retailerId?: string) {
    return unwrap<RefillOrderResponse>(
      apiClient.put<ApiResponse<RefillOrderResponse>>(`/retailer/refills/${orderId}`, payload, {
        params: retailerId ? { retailerId } : undefined,
      })
    );
  },

  confirmDelivery(
    orderId: string,
    payload: { deliveredQuantityLiters: number; challanNumber?: string; challanUrl?: string; notes?: string },
    retailerId?: string
  ) {
    return unwrap<RefillOrderResponse>(
      apiClient.post<ApiResponse<RefillOrderResponse>>(`/retailer/refills/${orderId}/confirm-delivery`, payload, {
        params: retailerId ? { retailerId } : undefined,
      })
    );
  },

  getMyDisputes(params?: {
    retailerId?: string;
    category?: BackendDisputeCategory;
    status?: BackendDisputeStatus;
    search?: string;
  }) {
    return unwrap<DisputeDashboardResponse>(
      apiClient.get<ApiResponse<DisputeDashboardResponse>>('/retailer/disputes', { params })
    );
  },

  raiseDispute(payload: CreateDisputePayload, retailerId?: string) {
    return unwrap<DisputeTicketResponse>(
      apiClient.post<ApiResponse<DisputeTicketResponse>>('/retailer/disputes', payload, {
        params: retailerId ? { retailerId } : undefined,
      })
    );
  },

  getStationAlerts(resolved?: boolean, retailerId?: string) {
    return unwrap<OperationalAlertResponse[]>(
      apiClient.get<ApiResponse<OperationalAlertResponse[]>>('/retailer/alerts', {
        params: {
          ...(resolved !== undefined ? { resolved } : {}),
          ...(retailerId ? { retailerId } : {}),
        },
      })
    );
  },

  resolveStationAlert(alertId: string, retailerId?: string) {
    return unwrap<OperationalAlertResponse>(
      apiClient.patch<ApiResponse<OperationalAlertResponse>>(`/retailer/alerts/${alertId}/resolve`, null, {
        params: retailerId ? { retailerId } : undefined,
      })
    );
  },

  // --- 1. Nozzle / Dispensing Point Management ---
  getDispensingPoints(stationId: string) {
    return unwrap<DispensingPointResponse[]>(
      apiClient.get<ApiResponse<DispensingPointResponse[]>>(`/retailer/stations/${stationId}/dispensing-points`)
    );
  },

  createDispensingPoint(stationId: string, payload: DispensingPointPayload) {
    return unwrap<DispensingPointResponse>(
      apiClient.post<ApiResponse<DispensingPointResponse>>(`/retailer/stations/${stationId}/dispensing-points`, payload)
    );
  },

  updateDispensingPoint(stationId: string, pointId: string, payload: Partial<DispensingPointPayload>) {
    return unwrap<DispensingPointResponse>(
      apiClient.put<ApiResponse<DispensingPointResponse>>(
        `/retailer/stations/${stationId}/dispensing-points/${pointId}`,
        payload
      )
    );
  },

  updateDispensingPointStatus(stationId: string, pointId: string, isActive: boolean) {
    return unwrap<DispensingPointResponse>(
      apiClient.patch<ApiResponse<DispensingPointResponse>>(
        `/retailer/stations/${stationId}/dispensing-points/${pointId}/status`,
        { isActive }
      )
    );
  },

  configureTankNozzles(stationId: string, tankId: string, nozzleCount: number, prefix?: string) {
    return unwrap<FuelTankResponse>(
      apiClient.post<ApiResponse<FuelTankResponse>>(
        `/retailer/stations/${stationId}/tanks/${tankId}/configure-nozzles`,
        { nozzleCount, prefix }
      )
    );
  },

  // --- 2. Staff Management ---
  getStaffList(params?: { retailerId?: string; stationId?: string; isActive?: boolean; search?: string }) {
    return unwrap<StaffProfileResponse[]>(
      apiClient.get<ApiResponse<StaffProfileResponse[]>>('/retailer/staff', { params })
    );
  },

  onboardStaff(payload: OnboardStaffPayload, retailerId?: string) {
    return unwrap<StaffProfileResponse>(
      apiClient.post<ApiResponse<StaffProfileResponse>>('/retailer/staff', payload, {
        params: retailerId ? { retailerId } : undefined,
      })
    );
  },

  updateStaff(staffId: string, payload: UpdateStaffPayload, retailerId?: string) {
    return unwrap<StaffProfileResponse>(
      apiClient.put<ApiResponse<StaffProfileResponse>>(`/retailer/staff/${staffId}`, payload, {
        params: retailerId ? { retailerId } : undefined,
      })
    );
  },

  updateStaffStatus(staffId: string, isActive: boolean, retailerId?: string) {
    return unwrap<StaffProfileResponse>(
      apiClient.patch<ApiResponse<StaffProfileResponse>>(
        `/retailer/staff/${staffId}/status`,
        { isActive },
        { params: retailerId ? { retailerId } : undefined }
      )
    );
  },

  // --- 3. Shift Config & Assignments ---
  getShiftConfigs(stationId: string) {
    return unwrap<ShiftConfigResponse[]>(
      apiClient.get<ApiResponse<ShiftConfigResponse[]>>(`/retailer/stations/${stationId}/shifts/configs`)
    );
  },

  createShiftConfig(stationId: string, payload: ShiftConfigPayload) {
    return unwrap<ShiftConfigResponse>(
      apiClient.post<ApiResponse<ShiftConfigResponse>>(`/retailer/stations/${stationId}/shifts/configs`, payload)
    );
  },

  updateShiftConfig(stationId: string, configId: string, payload: Partial<ShiftConfigPayload>) {
    return unwrap<ShiftConfigResponse>(
      apiClient.put<ApiResponse<ShiftConfigResponse>>(
        `/retailer/stations/${stationId}/shifts/configs/${configId}`,
        payload
      )
    );
  },

  getShiftAssignments(stationId: string, shiftDate?: string) {
    return unwrap<ShiftAssignmentResponse[]>(
      apiClient.get<ApiResponse<ShiftAssignmentResponse[]>>(`/retailer/stations/${stationId}/shifts/assignments`, {
        params: shiftDate ? { shiftDate } : undefined,
      })
    );
  },

  createShiftAssignment(payload: CreateShiftAssignmentPayload) {
    return unwrap<ShiftAssignmentResponse>(
      apiClient.post<ApiResponse<ShiftAssignmentResponse>>('/retailer/shifts/assignments', payload)
    );
  },

  updateShiftStatus(assignmentId: string, status: BackendShiftStatus) {
    return unwrap<ShiftAssignmentResponse>(
      apiClient.patch<ApiResponse<ShiftAssignmentResponse>>(`/retailer/shifts/assignments/${assignmentId}/status`, null, {
        params: { status },
      })
    );
  },

  // --- 6 & 8. Shift Handovers & Correction Approvals ---
  getStationHandovers(
    stationId: string,
    params?: {
      status?: BackendHandoverStatus;
      date?: string;
      dispensingPointId?: string;
      overnightOnly?: boolean;
    }
  ) {
    return unwrap<ShiftHandoverResponse[]>(
      apiClient.get<ApiResponse<ShiftHandoverResponse[]>>(`/retailer/stations/${stationId}/handovers`, { params })
    );
  },

  resolveHandoverDiscrepancy(handoverId: string, resolutionNotes?: string) {
    return unwrap<ShiftHandoverResponse>(
      apiClient.post<ApiResponse<ShiftHandoverResponse>>(`/retailer/handovers/${handoverId}/resolve`, {
        resolutionNotes,
      })
    );
  },

  getCorrectionRequests(stationId: string, status?: BackendCorrectionStatus) {
    return unwrap<CorrectionRequestResponse[]>(
      apiClient.get<ApiResponse<CorrectionRequestResponse[]>>(`/retailer/stations/${stationId}/corrections`, {
        params: status ? { status } : undefined,
      })
    );
  },

  reviewCorrection(correctionId: string, payload: { approved: boolean; reviewNotes?: string; editWindowMinutes?: number }) {
    return unwrap<CorrectionRequestResponse>(
      apiClient.post<ApiResponse<CorrectionRequestResponse>>(`/retailer/corrections/${correctionId}/review`, payload)
    );
  },

  // --- 9. Daily Sales Dashboard ---
  getDailySales(stationId: string, date?: string) {
    return unwrap<DailySalesSummaryResponse>(
      apiClient.get<ApiResponse<DailySalesSummaryResponse>>(`/retailer/stations/${stationId}/daily-sales`, {
        params: date ? { date } : undefined,
      })
    );
  },

  getDailySalesHistory(stationId: string, startDate?: string, endDate?: string) {
    return unwrap<DailySalesSummaryResponse[]>(
      apiClient.get<ApiResponse<DailySalesSummaryResponse[]>>(`/retailer/stations/${stationId}/daily-sales/history`, {
        params: {
          ...(startDate ? { startDate } : {}),
          ...(endDate ? { endDate } : {}),
        },
      })
    );
  },

  recalculateDailySales(stationId: string, date?: string) {
    return unwrap<DailySalesSummaryResponse>(
      apiClient.post<ApiResponse<DailySalesSummaryResponse>>(`/retailer/stations/${stationId}/daily-sales/recalculate`, null, {
        params: date ? { date } : undefined,
      })
    );
  },

  finalizeDailySales(stationId: string, date?: string) {
    return unwrap<DailySalesSummaryResponse>(
      apiClient.post<ApiResponse<DailySalesSummaryResponse>>(`/retailer/stations/${stationId}/daily-sales/finalize`, null, {
        params: date ? { date } : undefined,
      })
    );
  },

  // --- 10. Pumps, Tank Cutoffs, Fuel Prices, Payments, Testing & Evaporation (Spring Boot Contracts) ---
  getPumps(stationId: string) {
    return unwrap<FuelPumpResponse[]>(
      apiClient.get<ApiResponse<FuelPumpResponse[]>>(`/retailer/stations/${stationId}/pumps`)
    );
  },

  createPump(stationId: string, payload: FuelPumpPayload) {
    return unwrap<FuelPumpResponse>(
      apiClient.post<ApiResponse<FuelPumpResponse>>(`/retailer/stations/${stationId}/pumps`, payload)
    );
  },

  updatePump(stationId: string, pumpId: string, payload: Partial<FuelPumpPayload>) {
    return unwrap<FuelPumpResponse>(
      apiClient.put<ApiResponse<FuelPumpResponse>>(`/retailer/stations/${stationId}/pumps/${pumpId}`, payload)
    );
  },

  updatePumpStatus(stationId: string, pumpId: string, isActive: boolean) {
    return unwrap<FuelPumpResponse>(
      apiClient.patch<ApiResponse<FuelPumpResponse>>(`/retailer/stations/${stationId}/pumps/${pumpId}/status`, {
        isActive,
      })
    );
  },

  updateTankConfig(stationId: string, tankId: string, payload: TankConfigUpdatePayload) {
    return unwrap<FuelTankResponse>(
      apiClient.patch<ApiResponse<FuelTankResponse>>(`/retailer/stations/${stationId}/tanks/${tankId}/config`, payload)
    );
  },

  getFuelPrices(stationId: string) {
    return unwrap<StationFuelPriceResponse[]>(
      apiClient.get<ApiResponse<StationFuelPriceResponse[]>>(`/retailer/stations/${stationId}/fuel-prices`)
    );
  },

  updateFuelPrices(stationId: string, prices: FuelPriceUpdatePayload[]) {
    return unwrap<StationFuelPriceResponse[]>(
      apiClient.put<ApiResponse<StationFuelPriceResponse[]>>(`/retailer/stations/${stationId}/fuel-prices`, prices)
    );
  },

  getShiftPayments(stationId: string, date?: string) {
    return unwrap<ShiftPaymentCollectionResponse[]>(
      apiClient.get<ApiResponse<ShiftPaymentCollectionResponse[]>>(`/retailer/stations/${stationId}/payments`, {
        params: date ? { date } : undefined,
      })
    );
  },

  getFuelTesting(stationId: string, date?: string) {
    return unwrap<FuelTestingRecordResponse[]>(
      apiClient.get<ApiResponse<FuelTestingRecordResponse[]>>(`/retailer/stations/${stationId}/fuel-testing`, {
        params: date ? { date } : undefined,
      })
    );
  },

  reviewFuelTesting(
    stationId: string,
    testingId: string,
    payload: { reviewStatus: 'VERIFIED' | 'REVIEW_REQUIRED'; reviewNotes?: string }
  ) {
    return unwrap<FuelTestingRecordResponse>(
      apiClient.post<ApiResponse<FuelTestingRecordResponse>>(
        `/retailer/stations/${stationId}/fuel-testing/${testingId}/review`,
        payload
      )
    );
  },

  getEvaporationRecords(stationId: string, date?: string) {
    return unwrap<FuelEvaporationRecordResponse[]>(
      apiClient.get<ApiResponse<FuelEvaporationRecordResponse[]>>(`/retailer/stations/${stationId}/evaporation`, {
        params: date ? { date } : undefined,
      })
    );
  },
};

