// src/services/adminService.ts
import { apiClient, unwrap } from './apiClient';
import type {
  AdminDashboardResponse,
  ApiResponse,
  ApplicationLogResponse,
  DataConnectionsResponse,
  DistributorInvoiceResponse,
  DistributorResponse,
  ForecastAccuracyResponse,
  HolidaySurgeRuleResponse,
  NotificationTemplateResponse,
  PagedResponse,
  PlatformSettingsResponse,
  StationResponse,
  UserResponse,
} from '../types/api';
import type { CreateStationPayload } from './retailerService';

export const adminService = {
  getDashboard() {
    return unwrap<AdminDashboardResponse>(
      apiClient.get<ApiResponse<AdminDashboardResponse>>('/admin/dashboard')
    );
  },

  getAllPumps(params?: { search?: string; status?: string; syncMode?: string }) {
    return unwrap<StationResponse[]>(
      apiClient.get<ApiResponse<StationResponse[]>>('/admin/pumps', { params })
    );
  },

  onboardPump(distributorId: string, payload: CreateStationPayload) {
    return unwrap<StationResponse>(
      apiClient.post<ApiResponse<StationResponse>>('/admin/pumps', payload, {
        params: { distributorId },
      })
    );
  },

  getDistributors(search?: string) {
    return unwrap<DistributorResponse[]>(
      apiClient.get<ApiResponse<DistributorResponse[]>>('/admin/distributors', {
        params: search ? { search } : undefined,
      })
    );
  },

  onboardDistributor(payload: {
    name: string;
    code?: string;
    region?: string;
    contactPerson: string;
    phoneNumber?: string;
    email: string;
    initialPassword?: string;
    sendActivationEmail?: boolean;
    planTier?: string;
    maxPumpsQuota?: number;
    monthlyRatePerPump?: number;
  }) {
    return unwrap<DistributorResponse>(
      apiClient.post<ApiResponse<DistributorResponse>>('/admin/distributors', payload)
    );
  },

  updateDistributorStatus(distributorId: string, isActive: boolean) {
    return unwrap<DistributorResponse>(
      apiClient.patch<ApiResponse<DistributorResponse>>(`/admin/distributors/${distributorId}/status`, {
        isActive,
      })
    );
  },

  getDataConnections() {
    return unwrap<DataConnectionsResponse>(
      apiClient.get<ApiResponse<DataConnectionsResponse>>('/admin/data-connections')
    );
  },

  retryFailedConnections(stationId?: string) {
    return unwrap<DataConnectionsResponse>(
      apiClient.post<ApiResponse<DataConnectionsResponse>>('/admin/data-connections/retry', null, {
        params: stationId ? { stationId } : undefined,
      })
    );
  },

  getPlatformSettings() {
    return unwrap<PlatformSettingsResponse>(
      apiClient.get<ApiResponse<PlatformSettingsResponse>>('/admin/settings')
    );
  },

  updatePlatformSettings(payload: Partial<PlatformSettingsResponse>) {
    return unwrap<PlatformSettingsResponse>(
      apiClient.put<ApiResponse<PlatformSettingsResponse>>('/admin/settings', payload)
    );
  },

  getHolidaySurges() {
    return unwrap<HolidaySurgeRuleResponse[]>(
      apiClient.get<ApiResponse<HolidaySurgeRuleResponse[]>>('/admin/settings/surges')
    );
  },

  createHolidaySurge(payload: {
    eventName: string;
    startDate: string;
    endDate: string;
    demandMultiplier: number;
    scope?: string;
    fuelTypes?: string;
  }) {
    return unwrap<HolidaySurgeRuleResponse>(
      apiClient.post<ApiResponse<HolidaySurgeRuleResponse>>('/admin/settings/surges', payload)
    );
  },

  deleteHolidaySurge(id: string) {
    return unwrap<void>(apiClient.delete<ApiResponse<void>>(`/admin/settings/surges/${id}`));
  },

  getNotificationTemplates() {
    return unwrap<NotificationTemplateResponse[]>(
      apiClient.get<ApiResponse<NotificationTemplateResponse[]>>('/admin/notification-templates')
    );
  },

  upsertNotificationTemplate(payload: {
    templateType: string;
    language?: string;
    title?: string;
    messageBody: string;
    isActive?: boolean;
  }) {
    return unwrap<NotificationTemplateResponse>(
      apiClient.post<ApiResponse<NotificationTemplateResponse>>('/admin/notification-templates', payload)
    );
  },

  getInvoices() {
    return unwrap<DistributorInvoiceResponse[]>(
      apiClient.get<ApiResponse<DistributorInvoiceResponse[]>>('/admin/billing/invoices')
    );
  },

  generateMonthlyInvoices(billingMonth?: string) {
    return unwrap<DistributorInvoiceResponse[]>(
      apiClient.post<ApiResponse<DistributorInvoiceResponse[]>>('/admin/billing/generate-invoices', null, {
        params: billingMonth ? { billingMonth } : undefined,
      })
    );
  },

  markInvoicePaid(invoiceId: string) {
    return unwrap<DistributorInvoiceResponse>(
      apiClient.patch<ApiResponse<DistributorInvoiceResponse>>(`/admin/billing/invoices/${invoiceId}/mark-paid`)
    );
  },

  getForecastAccuracy() {
    return unwrap<ForecastAccuracyResponse>(
      apiClient.get<ApiResponse<ForecastAccuracyResponse>>('/admin/forecast-accuracy')
    );
  },

  getAdminTeam() {
    return unwrap<UserResponse[]>(apiClient.get<ApiResponse<UserResponse[]>>('/admin/team'));
  },

  inviteAdmin(payload: {
    firstName: string;
    lastName?: string;
    email: string;
    phoneNumber?: string;
    roleName?: string;
    initialPassword?: string;
  }) {
    return unwrap<UserResponse>(
      apiClient.post<ApiResponse<UserResponse>>('/admin/team/invite', payload)
    );
  },

  revokeUserSessions(userId: string) {
    return unwrap<void>(
      apiClient.post<ApiResponse<void>>(`/admin/team/${userId}/revoke-sessions`)
    );
  },

  getUserDirectory(params?: { search?: string; roleName?: string }) {
    return unwrap<UserResponse[]>(
      apiClient.get<ApiResponse<UserResponse[]>>('/admin/users', { params })
    );
  },

  triggerUserPasswordReset(userId: string) {
    return unwrap<void>(
      apiClient.post<ApiResponse<void>>(`/admin/users/${userId}/reset-password`)
    );
  },

  getAuditTrail(params?: { module?: string; page?: number; size?: number }) {
    return unwrap<PagedResponse<ApplicationLogResponse>>(
      apiClient.get<ApiResponse<PagedResponse<ApplicationLogResponse>>>('/admin/audit', { params })
    );
  },

  anonymizeUserForDsar(userId: string) {
    return unwrap<void>(
      apiClient.post<ApiResponse<void>>(`/admin/audit/dsar/${userId}/erasure`)
    );
  },
};

