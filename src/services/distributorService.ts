// src/services/distributorService.ts
import { apiClient, unwrap } from './apiClient';
import type {
  ApiResponse,
  BackendDisputeCategory,
  BackendDisputeStatus,
  BackendFuelType,
  BackendOrderUrgency,
  BackendSubscriptionPlan,
  BackendTankerStatus,
  BackendTankRiskStatus,
  DisputeDashboardResponse,
  DisputeTicketResponse,
  DistributorDashboardResponse,
  FuelTankResponse,
  OperationalAlertResponse,
  RefillOrderResponse,
  RefillPipelineResponse,
  RefillScheduleResponse,
  RetailerManagementResponse,
  RetailerResponse,
  StationResponse,
  TankerFleetResponse,
  TankerResponse,
  TankSensorReadingResponse,
} from '../types/api';
import type { CreateRefillPayload } from './retailerService';

export const distributorService = {
  getDashboard(distributorId?: string) {
    return unwrap<DistributorDashboardResponse>(
      apiClient.get<ApiResponse<DistributorDashboardResponse>>('/distributor/dashboard', {
        params: distributorId ? { distributorId } : undefined,
      })
    );
  },

  refreshDips(distributorId?: string) {
    return unwrap<DistributorDashboardResponse>(
      apiClient.post<ApiResponse<DistributorDashboardResponse>>('/distributor/dashboard/refresh-dips', null, {
        params: distributorId ? { distributorId } : undefined,
      })
    );
  },

  getAlerts(resolved?: boolean, distributorId?: string) {
    return unwrap<OperationalAlertResponse[]>(
      apiClient.get<ApiResponse<OperationalAlertResponse[]>>('/distributor/alerts', {
        params: {
          ...(resolved !== undefined ? { resolved } : {}),
          ...(distributorId ? { distributorId } : {}),
        },
      })
    );
  },

  resolveAlert(alertId: string, distributorId?: string) {
    return unwrap<OperationalAlertResponse>(
      apiClient.patch<ApiResponse<OperationalAlertResponse>>(`/distributor/alerts/${alertId}/resolve`, null, {
        params: distributorId ? { distributorId } : undefined,
      })
    );
  },

  getStations(params?: {
    distributorId?: string;
    city?: string;
    riskStatus?: BackendTankRiskStatus;
    search?: string;
  }) {
    return unwrap<StationResponse[]>(
      apiClient.get<ApiResponse<StationResponse[]>>('/distributor/stations', { params })
    );
  },

  getStationById(stationId: string, distributorId?: string) {
    return unwrap<StationResponse>(
      apiClient.get<ApiResponse<StationResponse>>(`/distributor/stations/${stationId}`, {
        params: distributorId ? { distributorId } : undefined,
      })
    );
  },

  getTankSensorHistory(tankId: string, distributorId?: string) {
    return unwrap<TankSensorReadingResponse[]>(
      apiClient.get<ApiResponse<TankSensorReadingResponse[]>>(`/distributor/tanks/${tankId}/sensor-history`, {
        params: distributorId ? { distributorId } : undefined,
      })
    );
  },

  updateTankDip(tankId: string, currentVolumeLiters: number, avgDailySalesLiters?: number, distributorId?: string) {
    return unwrap<FuelTankResponse>(
      apiClient.patch<ApiResponse<FuelTankResponse>>(
        `/distributor/tanks/${tankId}/dip`,
        { currentVolumeLiters, avgDailySalesLiters },
        { params: distributorId ? { distributorId } : undefined }
      )
    );
  },

  getPipeline(params?: {
    distributorId?: string;
    search?: string;
    fuelType?: BackendFuelType;
    urgency?: BackendOrderUrgency;
  }) {
    return unwrap<RefillPipelineResponse>(
      apiClient.get<ApiResponse<RefillPipelineResponse>>('/distributor/refills/pipeline', { params })
    );
  },

  createOrder(payload: CreateRefillPayload, distributorId?: string) {
    return unwrap<RefillOrderResponse>(
      apiClient.post<ApiResponse<RefillOrderResponse>>('/distributor/refills', payload, {
        params: distributorId ? { distributorId } : undefined,
      })
    );
  },

  acceptOrder(
    orderId: string,
    payload?: { approvedQuantityLiters?: number; scheduledDate?: string; notes?: string },
    distributorId?: string
  ) {
    return unwrap<RefillOrderResponse>(
      apiClient.post<ApiResponse<RefillOrderResponse>>(`/distributor/refills/${orderId}/accept`, payload ?? {}, {
        params: distributorId ? { distributorId } : undefined,
      })
    );
  },

  rejectOrder(orderId: string, reason?: string, distributorId?: string) {
    return unwrap<RefillOrderResponse>(
      apiClient.post<ApiResponse<RefillOrderResponse>>(`/distributor/refills/${orderId}/reject`, null, {
        params: {
          ...(reason ? { reason } : {}),
          ...(distributorId ? { distributorId } : {}),
        },
      })
    );
  },

  allocateTanker(orderId: string, tankerId: string, scheduledDate?: string, distributorId?: string) {
    return unwrap<RefillOrderResponse>(
      apiClient.post<ApiResponse<RefillOrderResponse>>(
        `/distributor/refills/${orderId}/allocate-tanker`,
        { tankerId, scheduledDate },
        { params: distributorId ? { distributorId } : undefined }
      )
    );
  },

  dispatchOrder(orderId: string, payload?: { estimatedArrivalAt?: string; notes?: string }, distributorId?: string) {
    return unwrap<RefillOrderResponse>(
      apiClient.post<ApiResponse<RefillOrderResponse>>(`/distributor/refills/${orderId}/dispatch`, payload ?? {}, {
        params: distributorId ? { distributorId } : undefined,
      })
    );
  },

  decantOrder(
    orderId: string,
    payload: { deliveredQuantityLiters: number; challanNumber?: string; challanUrl?: string; notes?: string },
    distributorId?: string
  ) {
    return unwrap<RefillOrderResponse>(
      apiClient.post<ApiResponse<RefillOrderResponse>>(`/distributor/refills/${orderId}/decant`, payload, {
        params: distributorId ? { distributorId } : undefined,
      })
    );
  },

  getSchedule(params?: {
    distributorId?: string;
    startDate?: string;
    endDate?: string;
    fuelType?: BackendFuelType;
  }) {
    return unwrap<RefillScheduleResponse>(
      apiClient.get<ApiResponse<RefillScheduleResponse>>('/distributor/refills/schedule', { params })
    );
  },

  combineSchedule(payload: { orderIds: string[]; tankerId: string; scheduledDate: string }, distributorId?: string) {
    return unwrap<RefillOrderResponse[]>(
      apiClient.post<ApiResponse<RefillOrderResponse[]>>('/distributor/refills/schedule/combine', payload, {
        params: distributorId ? { distributorId } : undefined,
      })
    );
  },

  getFleet(params?: { distributorId?: string; status?: BackendTankerStatus; search?: string }) {
    return unwrap<TankerFleetResponse>(
      apiClient.get<ApiResponse<TankerFleetResponse>>('/distributor/tankers', { params })
    );
  },

  addTanker(
    payload: {
      registrationNumber: string;
      totalCapacityLiters: number;
      compartmentsLiters?: number[];
      assignedDriverName?: string;
      assignedDriverPhone?: string;
      status?: BackendTankerStatus;
      currentMission?: string;
    },
    distributorId?: string
  ) {
    return unwrap<TankerResponse>(
      apiClient.post<ApiResponse<TankerResponse>>('/distributor/tankers', payload, {
        params: distributorId ? { distributorId } : undefined,
      })
    );
  },

  updateTankerStatus(tankerId: string, status: BackendTankerStatus, currentMission?: string, distributorId?: string) {
    return unwrap<TankerResponse>(
      apiClient.patch<ApiResponse<TankerResponse>>(`/distributor/tankers/${tankerId}/status`, null, {
        params: {
          status,
          ...(currentMission ? { currentMission } : {}),
          ...(distributorId ? { distributorId } : {}),
        },
      })
    );
  },

  getRetailers(params?: { distributorId?: string; search?: string }) {
    return unwrap<RetailerManagementResponse>(
      apiClient.get<ApiResponse<RetailerManagementResponse>>('/distributor/retailers', { params })
    );
  },

  onboardRetailer(
    payload: {
      ownerName: string;
      businessName: string;
      phoneNumber?: string;
      email: string;
      region?: string;
      depotName?: string;
      subscriptionPlan?: BackendSubscriptionPlan;
      maxStationsAllowed?: number;
      creditLimit?: number;
      creditStatus?: string;
      initialPassword?: string;
    },
    distributorId?: string
  ) {
    return unwrap<RetailerResponse>(
      apiClient.post<ApiResponse<RetailerResponse>>('/distributor/retailers', payload, {
        params: distributorId ? { distributorId } : undefined,
      })
    );
  },

  getDisputes(params?: {
    distributorId?: string;
    category?: BackendDisputeCategory;
    status?: BackendDisputeStatus;
    search?: string;
  }) {
    return unwrap<DisputeDashboardResponse>(
      apiClient.get<ApiResponse<DisputeDashboardResponse>>('/distributor/disputes', { params })
    );
  },

  resolveDispute(ticketId: string, justificationNotes: string, creditCompensated = 0, distributorId?: string) {
    return unwrap<DisputeTicketResponse>(
      apiClient.post<ApiResponse<DisputeTicketResponse>>(
        `/distributor/disputes/${ticketId}/resolve`,
        { justificationNotes, creditCompensated },
        { params: distributorId ? { distributorId } : undefined }
      )
    );
  },
};

