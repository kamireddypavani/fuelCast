// src/services/staffService.ts
import { apiClient, unwrap } from './apiClient';
import type {
  ApiResponse,
  CorrectionRequestResponse,
  FuelTestingRecordResponse,
  MeterReadingResponse,
  OcrMeterExtractionResponse,
  ShiftAssignmentResponse,
  ShiftHandoverResponse,
  ShiftPaymentCollectionResponse,
  StaffProfileResponse,
  UploadedFileResponse,
} from '../types/api';

export interface ShiftPaymentPayload {
  cashAmount: number;
  upiAmount: number;
  cardAmount: number;
  expectedSalesAmount: number;
  remarks?: string;
}

export interface FuelTestingPayload {
  dispensingPointId: string;
  shiftAssignmentId?: string;
  authorizedLiters: number;
  beforeReadingLiters: number;
  afterReadingLiters: number;
  returnedToTankLiters: number;
  ocrImageUrl?: string;
  staffExplanation?: string;
}

export interface OpeningReadingPayload {
  shiftAssignmentId: string;
  dispensingPointId: string;
  ocrDetectedValue: number;
  openingTotalizerLiters: number;
  imageUrl: string;
}

export interface ClosingReadingPayload {
  readingId: string;
  ocrDetectedValue: number;
  closingTotalizerLiters: number;
  imageUrl: string;
}

export interface CreateCorrectionPayload {
  proposedOpeningLiters?: number;
  proposedClosingLiters?: number;
  reason: string;
  evidenceImageUrl?: string;
}

export interface ReadingRevisionPayload {
  correctedOpeningLiters?: number;
  correctedClosingLiters?: number;
  evidenceImageUrl?: string;
}

export interface InitiateHandoverPayload {
  outgoingShiftAssignmentId: string;
  incomingShiftAssignmentId: string;
  dispensingPointId: string;
  notes?: string;
}

export interface HandoverOutgoingPayload {
  handoverId?: string;
  outgoingShiftAssignmentId?: string;
  incomingShiftAssignmentId?: string;
  dispensingPointId?: string;
  ocrDetectedValue: number;
  closingTotalizerLiters: number;
  imageUrl: string;
  confirm?: boolean;
  notes?: string;
}

export interface HandoverIncomingPayload {
  handoverId?: string;
  outgoingShiftAssignmentId?: string;
  incomingShiftAssignmentId?: string;
  dispensingPointId?: string;
  ocrDetectedValue: number;
  openingTotalizerLiters: number;
  imageUrl: string;
  confirm?: boolean;
  notes?: string;
}

export const staffService = {
  getMyProfile() {
    return unwrap<StaffProfileResponse>(
      apiClient.get<ApiResponse<StaffProfileResponse>>('/staff/my-profile')
    );
  },

  getMyShifts() {
    return unwrap<ShiftAssignmentResponse[]>(
      apiClient.get<ApiResponse<ShiftAssignmentResponse[]>>('/staff/my-shifts')
    );
  },

  clockIn(assignmentId: string) {
    return unwrap<ShiftAssignmentResponse>(
      apiClient.post<ApiResponse<ShiftAssignmentResponse>>(`/staff/shifts/${assignmentId}/clock-in`)
    );
  },

  clockOut(assignmentId: string) {
    return unwrap<ShiftAssignmentResponse>(
      apiClient.post<ApiResponse<ShiftAssignmentResponse>>(`/staff/shifts/${assignmentId}/clock-out`)
    );
  },

  async uploadEvidenceFile(file: Blob, fileName: string, category = 'meter-reading'): Promise<UploadedFileResponse> {
    const formData = new FormData();
    formData.append('file', file, fileName);
    formData.append('category', category);
    return unwrap<UploadedFileResponse>(
      apiClient.post<ApiResponse<UploadedFileResponse>>('/files/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
    );
  },

  captureOpeningReading(payload: OpeningReadingPayload) {
    return unwrap<MeterReadingResponse>(
      apiClient.post<ApiResponse<MeterReadingResponse>>('/staff/readings/opening', payload)
    );
  },

  captureClosingReading(payload: ClosingReadingPayload) {
    return unwrap<MeterReadingResponse>(
      apiClient.post<ApiResponse<MeterReadingResponse>>('/staff/readings/closing', payload)
    );
  },

  getMyReadings() {
    return unwrap<MeterReadingResponse[]>(
      apiClient.get<ApiResponse<MeterReadingResponse[]>>('/staff/readings/my-readings')
    );
  },

  requestCorrection(readingId: string, payload: CreateCorrectionPayload) {
    return unwrap<CorrectionRequestResponse>(
      apiClient.post<ApiResponse<CorrectionRequestResponse>>(
        `/staff/readings/${readingId}/correction-request`,
        payload
      )
    );
  },

  applyApprovedRevision(readingId: string, payload: ReadingRevisionPayload) {
    return unwrap<MeterReadingResponse>(
      apiClient.put<ApiResponse<MeterReadingResponse>>(`/staff/readings/${readingId}`, payload)
    );
  },

  // --- Shift Handovers ---
  getMyHandovers() {
    return unwrap<ShiftHandoverResponse[]>(
      apiClient.get<ApiResponse<ShiftHandoverResponse[]>>('/staff/handovers/my-handovers')
    );
  },

  getHandover(handoverId: string) {
    return unwrap<ShiftHandoverResponse>(
      apiClient.get<ApiResponse<ShiftHandoverResponse>>(`/staff/handovers/${handoverId}`)
    );
  },

  initiateHandover(payload: InitiateHandoverPayload) {
    return unwrap<ShiftHandoverResponse>(
      apiClient.post<ApiResponse<ShiftHandoverResponse>>('/staff/handovers', payload)
    );
  },

  submitOutgoingReading(payload: HandoverOutgoingPayload, handoverId?: string) {
    const path = handoverId ? `/staff/handovers/${handoverId}/outgoing-reading` : '/staff/handovers/outgoing-reading';
    return unwrap<ShiftHandoverResponse>(
      apiClient.post<ApiResponse<ShiftHandoverResponse>>(path, payload)
    );
  },

  submitIncomingReading(payload: HandoverIncomingPayload, handoverId?: string) {
    const path = handoverId ? `/staff/handovers/${handoverId}/incoming-reading` : '/staff/handovers/incoming-reading';
    return unwrap<ShiftHandoverResponse>(
      apiClient.post<ApiResponse<ShiftHandoverResponse>>(path, payload)
    );
  },

  confirmHandover(handoverId: string, payload?: { party?: 'OUTGOING' | 'INCOMING'; notes?: string }) {
    return unwrap<ShiftHandoverResponse>(
      apiClient.post<ApiResponse<ShiftHandoverResponse>>(`/staff/handovers/${handoverId}/confirm`, payload ?? {})
    );
  },

  submitShiftPayment(assignmentId: string, payload: ShiftPaymentPayload) {
    return unwrap<ShiftPaymentCollectionResponse>(
      apiClient.post<ApiResponse<ShiftPaymentCollectionResponse>>(`/staff/shifts/${assignmentId}/payments`, payload)
    );
  },

  recordFuelTesting(payload: FuelTestingPayload) {
    return unwrap<FuelTestingRecordResponse>(
      apiClient.post<ApiResponse<FuelTestingRecordResponse>>('/staff/fuel-testing', payload)
    );
  },

  extractMeterReadingOcr(imageUrl: string, dispensingPointId?: string) {
    return unwrap<OcrMeterExtractionResponse>(
      apiClient.post<ApiResponse<OcrMeterExtractionResponse>>('/staff/ocr/extract', {
        imageUrl,
        ...(dispensingPointId ? { dispensingPointId } : {}),
      })
    );
  },
};

