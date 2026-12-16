// src/types/api.ts
// TypeScript interfaces matching org.enggis.fuelcast.service DTOs and enums

export type BackendRole = 'ADMIN' | 'DISTRIBUTOR' | 'RETAILER' | 'STAFF';

export type BackendFuelType = 'PETROL' | 'POWER_PETROL' | 'DIESEL' | 'DEF';
export type BackendTankRiskStatus = 'SAFE' | 'ORDER_SOON' | 'AT_RISK';
export type BackendRefillOrderStatus =
  | 'RETAILER_REQUEST'
  | 'DEPOT_QUEUED'
  | 'DISPATCHED'
  | 'IN_TRANSIT'
  | 'DELIVERED'
  | 'REJECTED'
  | 'CANCELLED';
export type BackendOrderUrgency = 'NORMAL' | 'HIGH' | 'CRITICAL';
export type BackendTankerStatus =
  | 'AVAILABLE'
  | 'ON_THE_WAY'
  | 'LOADING_IN_DEPOT'
  | 'RETURNING'
  | 'MAINTENANCE';
export type BackendDisputeCategory =
  | 'TANKER_DELAY'
  | 'SHORTAGE'
  | 'DRIVER_CONDUCT'
  | 'QUALITY_ISSUE'
  | 'OTHER';
export type BackendDisputeStatus = 'ACTION_REQUIRED' | 'INVESTIGATING' | 'RESOLVED';
export type BackendDemandScenario = 'WEEKDAY' | 'WEEKEND' | 'FESTIVAL' | 'HARVEST_TRACTOR';
export type BackendAlertSeverity = 'INFO' | 'WARNING' | 'CRITICAL';
export type BackendSubscriptionPlan = 'FREE' | 'GOLD' | 'PLATINUM';
export type BackendShiftType = 'MORNING' | 'AFTERNOON' | 'EVENING' | 'NIGHT' | 'CUSTOM';
export type BackendShiftStatus = 'SCHEDULED' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
export type BackendReadingStatus =
  | 'OPENING_CAPTURED'
  | 'CLOSED_LOCKED'
  | 'FLAGGED_INCONSISTENT'
  | 'CORRECTED_LOCKED';
export type BackendCorrectionStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type BackendHandoverStatus = 'PENDING' | 'COMPLETED' | 'DISCREPANCY' | 'RESOLVED';

export interface ApiResponse<T> {
  data: T;
  message: string;
}

export interface PagedResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  last: boolean;
}

export interface ModuleResponse {
  id: string;
  moduleKey: string;
  name: string;
  routePath?: string;
  icon?: string;
  displayOrder?: number;
  description?: string;
  active?: boolean;
  isActive?: boolean;
  actions?: string[];
}

export interface JwtResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  username: string;
  userId: string;
  fullName: string;
  role: BackendRole | string;
  tenantId: string;
  distributorId?: string | null;
  retailerId?: string | null;
  assignedStationId?: string | null;
  isBunkManager?: boolean;
  modules?: ModuleResponse[];
  permissions?: string[];
  loggedInAt?: string;
  accessTokenExpiresAt?: string;
}

export interface UserResponse {
  id: string;
  tenantId: string;
  firstName: string;
  lastName: string;
  phoneNumber: string;
  email: string;
  roleId: string;
  role: string;
  distributorId?: string | null;
  retailerId?: string | null;
  assignedStationId?: string | null;
  bunkManager?: boolean;
  isBunkManager?: boolean;
  active?: boolean;
  isActive?: boolean;
  theme?: unknown;
  modules?: ModuleResponse[];
  effectivePermissions?: string[];
}

export interface DispensingPointResponse {
  id: string;
  stationId: string;
  stationName?: string;
  pumpId?: string;
  tankId: string;
  tankName?: string;
  pointCode: string;
  name: string;
  dispensingUnitName?: string;
  fuelType: BackendFuelType;
  initialTotalizerLiters?: number;
  initialImageUrl?: string;
  currentTotalizerLiters: number;
  active?: boolean;
  isActive?: boolean;
}

export interface FuelTankResponse {
  id: string;
  stationId: string;
  stationName: string;
  tankName: string;
  fuelType: BackendFuelType;
  currentVolumeLiters: number;
  capacityLiters: number;
  minSafeBufferLiters: number;
  reorderThresholdLiters?: number;
  avgDailySalesLiters: number;
  freeUllageLiters: number;
  probeCode?: string;
  configuredNozzleCount: number;
  dispensingPoints?: DispensingPointResponse[];
  fillPercentage: number;
  daysLeft: number;
  hoursUntilSafeBreach: number;
  riskStatus: BackendTankRiskStatus;
  active?: boolean;
  isActive?: boolean;
  lastDipSyncAt?: string;
}

export interface StationResponse {
  id: string;
  distributorId: string;
  retailerId: string;
  retailerName: string;
  retailerPhone: string;
  name: string;
  stationCode: string;
  address: string;
  city: string;
  state: string;
  latitude?: number;
  longitude?: number;
  depotName: string;
  deliveryLeadDays: number;
  officialEmail?: string;
  pesoLicenseNumber?: string;
  syncMode?: string;
  connectionStatus?: string;
  failureCategory?: string;
  lastPingAt?: string;
  telemetryActive: boolean;
  active?: boolean;
  isActive?: boolean;
  totalCapacityLiters: number;
  overallRiskStatus: BackendTankRiskStatus;
  minDaysLeft: number;
  tanks: FuelTankResponse[];
}

export interface TankSensorReadingResponse {
  id: string;
  stationId: string;
  tankId: string;
  tankName: string;
  probeCode: string;
  measuredVolumeLiters: number;
  ullageLiters: number;
  temperatureCelsius: number;
  waterLevelMm: number;
  sensorSource: string;
  recordedAt: string;
}

export interface MeterReadingResponse {
  id: string;
  stationId: string;
  stationName: string;
  tankId: string;
  tankName: string;
  dispensingPointId?: string;
  dispensingPointName?: string;
  fuelType: BackendFuelType;
  shiftAssignmentId?: string;
  submittedByUserId?: string;
  openingOcrValue?: number;
  openingTotalizerLiters?: number;
  openingImageUrl?: string;
  openingCapturedAt?: string;
  closingOcrValue?: number;
  closingTotalizerLiters?: number;
  closingImageUrl?: string;
  closingCapturedAt?: string;
  consumedLiters?: number;
  consumptionPosted?: boolean;
  status: BackendReadingStatus | string;
  flaggedInconsistent?: boolean;
  flagReason?: string;
  canEdit?: boolean;
  editExpiresAt?: string;
  revisionNumber?: number;
}

export interface OperationalAlertResponse {
  id: string;
  stationId?: string;
  stationName?: string;
  tankId?: string;
  tankName?: string;
  severity: BackendAlertSeverity;
  channel: string;
  title: string;
  message: string;
  resolved: boolean;
  createdAt: string;
  resolvedAt?: string;
}

export interface RefillOrderResponse {
  id: string;
  orderCode: string;
  distributorId: string;
  retailerId: string;
  retailerName: string;
  stationId: string;
  stationName: string;
  stationLocation: string;
  tankId?: string;
  fuelType: BackendFuelType;
  requestedQuantityLiters: number;
  approvedQuantityLiters?: number;
  deliveredQuantityLiters?: number;
  varianceLiters?: number;
  status: BackendRefillOrderStatus;
  urgency: BackendOrderUrgency;
  assignedTankerId?: string;
  assignedTankerRegistration?: string;
  scheduledDate?: string;
  estimatedArrivalAt?: string;
  dispatchedAt?: string;
  deliveredAt?: string;
  challanNumber?: string;
  challanUrl?: string;
  notes?: string;
  createdAt?: string;
}

export interface RefillPipelineResponse {
  activePipelineLiters: number;
  totalOrders: number;
  stageSummaries: Record<string, { count: number; totalLiters: number }>;
  ordersByStage: Record<string, RefillOrderResponse[]>;
}

export interface RefillScheduleResponse {
  startDate: string;
  endDate: string;
  scheduleByDate: Record<string, RefillOrderResponse[]>;
  optimizationOpportunities: {
    title: string;
    description: string;
    city: string;
    suggestedTankerId: string;
    suggestedTankerRegistration: string;
    suggestedTankerCapacityLiters: number;
    orderIds: string[];
    combinedVolumeLiters: number;
  }[];
}

export interface TankerResponse {
  id: string;
  distributorId: string;
  registrationNumber: string;
  totalCapacityLiters: number;
  compartmentsLiters: number[];
  assignedDriverName?: string;
  assignedDriverPhone?: string;
  status: BackendTankerStatus;
  currentMission?: string;
  active?: boolean;
  isActive?: boolean;
}

export interface TankerFleetResponse {
  totalFleet: number;
  availableStandby: number;
  inTransit: number;
  depotLoading: number;
  driversOnDuty: number;
  activeFleetPayloadLiters: number;
  tankers: TankerResponse[];
}

export interface RetailerResponse {
  id: string;
  distributorId: string;
  ownerName: string;
  businessName: string;
  phoneNumber: string;
  email: string;
  region: string;
  depotName: string;
  subscriptionPlan: BackendSubscriptionPlan;
  activeStationsCount: number;
  maxStationsAllowed: number;
  creditLimit: number;
  creditStatus: string;
  ownerUserId?: string;
  active?: boolean;
  isActive?: boolean;
}

export interface RetailerManagementResponse {
  totalClients: number;
  retailPumpsConnected: number;
  freePlanCount: number;
  goldPlanCount: number;
  platinumPlanCount: number;
  totalCreditLimit: number;
  retailers: RetailerResponse[];
}

export interface DisputeTicketResponse {
  id: string;
  ticketCode: string;
  distributorId: string;
  retailerId: string;
  retailerName: string;
  retailerPhone: string;
  stationId: string;
  stationName: string;
  refillOrderId?: string;
  orderCode?: string;
  tankerRegistration?: string;
  driverName?: string;
  driverPhone?: string;
  category: BackendDisputeCategory;
  severity: BackendOrderUrgency;
  status: BackendDisputeStatus;
  description: string;
  retailerRequestedAction?: string;
  justificationNotes?: string;
  creditCompensated?: number;
  createdAt: string;
  resolvedAt?: string;
}

export interface DisputeDashboardResponse {
  totalComplaints: number;
  actionRequiredCount: number;
  resolvedCount: number;
  creditsCompensatedTotal: number;
  tickets: DisputeTicketResponse[];
}

export interface DistributorDashboardResponse {
  distributorName: string;
  totalMonitoredStations: number;
  activeTelemetryStations: number;
  pumpsAtRiskCount: number;
  refillsThisWeekCount: number;
  refillsThisWeekLiters: number;
  refillsThisWeekTankers: number;
  avgTankDaysLeft: number;
  totalNetworkCapacityLiters: number;
  totalBufferThresholdLiters: number;
  riskBreakdown: {
    safeCount: number;
    safePercent: number;
    orderSoonCount: number;
    orderSoonPercent: number;
    atRiskCount: number;
    atRiskPercent: number;
  };
  forecastSeries: {
    date: string;
    petrolLiters: number;
    powerPetrolLiters: number;
    dieselLiters: number;
    scheduledInflowLiters: number;
  }[];
  urgentPumps: {
    stationId: string;
    stationName: string;
    location: string;
    tankId: string;
    tankName: string;
    fuelType: BackendFuelType;
    currentVolumeLiters: number;
    capacityLiters: number;
    daysLeft: number;
    deliveryLeadDays: number;
    riskStatus: BackendTankRiskStatus;
  }[];
  recentAlerts: OperationalAlertResponse[];
}

export interface RetailerDashboardResponse {
  businessName: string;
  subscriptionPlan: string;
  stationCount: number;
  maxStationsAllowed: number;
  activeStaffCount: number;
  openCorrectionRequestsCount: number;
  pendingRefillRequestsCount: number;
  stations: StationResponse[];
  activeAlerts: OperationalAlertResponse[];
}

export interface RetailerForecastResponse {
  stationId: string;
  stationName: string;
  scenario: BackendDemandScenario;
  scenarioMultiplier: number;
  modelNote: string;
  predictedZeroFuelHours: number;
  criticalTankName: string;
  peakHourOutflowLiters: number;
  tankerInflowRequiredLiters: number;
  depletionTrajectory: {
    date: string;
    dieselLiters: number;
    petrolLiters: number;
    powerPetrolLiters: number;
  }[];
  hourlyBurnProfile: {
    hourLabel: string;
    litersPerHour: number;
  }[];
  tankForecasts: {
    tankId: string;
    tankName: string;
    fuelType: BackendFuelType;
    currentVolumeLiters: number;
    adjustedDailyBurnLiters: number;
    estimatedDaysLeft: number;
    recommendedRefillLiters: number;
  }[];
}

export interface DistributorResponse {
  id: string;
  name: string;
  code: string;
  region: string;
  contactPerson: string;
  phoneNumber: string;
  email: string;
  ownerUserId?: string;
  retailerCount: number;
  stationCount: number;
  planTier: string;
  maxPumpsQuota: number;
  monthlyRatePerPump: number;
  monthlyRunRate: number;
  active?: boolean;
  isActive?: boolean;
}

export interface AdminDashboardResponse {
  totalDistributors: number;
  totalRetailers: number;
  totalStations: number;
  livePumpsCount: number;
  setupPumpsCount: number;
  inactivePumpsCount: number;
  offlinePumpsCount: number;
  readingsCompliancePercent: number;
  totalStaff: number;
  totalActiveUsers: number;
  distributors: DistributorResponse[];
  failedSyncStations: StationResponse[];
}

export interface DataConnectionsResponse {
  autoSyncCount: number;
  manualWhatsappCount: number;
  csvBatchCount: number;
  offlineCount: number;
  failedStations: StationResponse[];
}

export interface PlatformSettingsResponse {
  id: string;
  morningOpeningTime: string;
  eveningClosingTime: string;
  criticalRedDays: number;
  warningAmberDays: number;
  mandatory2fa: boolean;
  newDeviceAlerts: boolean;
  autoSessionTimeoutMinutes: number;
}

export interface HolidaySurgeRuleResponse {
  id: string;
  eventName: string;
  startDate: string;
  endDate: string;
  demandMultiplier: number;
  scope: string;
  fuelTypes: string;
  active?: boolean;
  isActive?: boolean;
}

export interface NotificationTemplateResponse {
  id: string;
  templateType: string;
  language: string;
  title: string;
  messageBody: string;
  active?: boolean;
  isActive?: boolean;
}

export interface DistributorInvoiceResponse {
  id: string;
  invoiceCode: string;
  distributorId: string;
  distributorName: string;
  planTier: string;
  activePumps: number;
  ratePerPump: number;
  subtotalAmount: number;
  gstAmount: number;
  totalAmount: number;
  billingMonth: string;
  dueDate: string;
  paymentStatus: string;
  paidAt?: string;
}

export interface ForecastAccuracyResponse {
  monitoredStationsCount: number;
  globalAccuracyPercent: number;
  mapePercent: number;
  stockoutPreventionRatePercent: number;
  note: string;
}

export interface ApplicationLogResponse {
  id: string;
  timestamp: string;
  tenantId: string;
  userId?: string;
  userName?: string;
  module: string;
  operation: string;
  entityType?: string;
  entityId?: string;
  message: string;
  previousValue?: string;
  latestValue?: string;
  ipAddress?: string;
}

export interface UploadedFileResponse {
  fileName: string;
  url: string;
  contentType: string;
}

export interface StaffProfileResponse {
  id: string;
  userId: string;
  retailerId: string;
  stationId: string;
  stationName: string;
  employeeCode: string;
  firstName: string;
  lastName?: string;
  fullName: string;
  email: string;
  phoneNumber?: string;
  designation: string;
  preferredShiftId?: string;
  preferredShiftType: BackendShiftType;
  emergencyContact?: string;
  joiningDate?: string;
  isBunkManager?: boolean;
  bunkManager?: boolean;
  hasCorrectionApprovalPermission: boolean;
  active?: boolean;
  isActive?: boolean;
}

export interface ShiftConfigResponse {
  id: string;
  stationId: string;
  name: string;
  shiftType: BackendShiftType;
  startTime: string;
  endTime: string;
  overnight?: boolean;
  isOvernight?: boolean;
  active?: boolean;
  isActive?: boolean;
}

export interface ShiftAssignmentResponse {
  id: string;
  stationId: string;
  stationName: string;
  shiftConfigId: string;
  shiftName: string;
  shiftType: BackendShiftType;
  overnight?: boolean;
  isOvernight?: boolean;
  staffProfileId: string;
  staffUserId: string;
  staffName: string;
  employeeCode: string;
  dispensingPointId?: string;
  dispensingPointName?: string;
  shiftDate: string;
  scheduledStartAt: string;
  scheduledEndAt: string;
  actualStartAt?: string;
  actualEndAt?: string;
  status: BackendShiftStatus;
  provisionalConsumptionLiters?: number;
  notes?: string;
}

export interface CorrectionRequestResponse {
  id: string;
  meterReadingId: string;
  stationId: string;
  stationName: string;
  requesterUserId: string;
  requesterName: string;
  originalOpeningLiters?: number;
  originalClosingLiters?: number;
  proposedOpeningLiters?: number;
  proposedClosingLiters?: number;
  reason: string;
  evidenceImageUrl?: string;
  status: BackendCorrectionStatus;
  approverUserId?: string;
  approverName?: string;
  reviewNotes?: string;
  createdAt: string;
  reviewedAt?: string;
}

export interface ShiftHandoverResponse {
  id: string;
  stationId: string;
  stationName: string;
  dispensingPointId: string;
  dispensingPointCode: string;
  dispensingPointName: string;
  fuelType: BackendFuelType;
  outgoingShiftAssignmentId: string;
  outgoingShiftName: string;
  outgoingShiftType: BackendShiftType;
  outgoingBusinessDate: string;
  incomingShiftAssignmentId: string;
  incomingShiftName: string;
  incomingShiftType: BackendShiftType;
  incomingBusinessDate: string;
  overnightHandover: boolean;
  outgoingStaffProfileId: string;
  outgoingStaffUserId: string;
  outgoingStaffName: string;
  outgoingEmployeeCode: string;
  incomingStaffProfileId: string;
  incomingStaffUserId: string;
  incomingStaffName: string;
  incomingEmployeeCode: string;
  outgoingReadingId?: string;
  outgoingOcrValue?: number;
  outgoingClosingLiters?: number;
  outgoingImageUrl?: string;
  outgoingSubmittedAt?: string;
  outgoingConfirmed: boolean;
  outgoingConfirmedAt?: string;
  incomingReadingId?: string;
  incomingOcrValue?: number;
  incomingOpeningLiters?: number;
  incomingImageUrl?: string;
  incomingSubmittedAt?: string;
  incomingConfirmed: boolean;
  incomingConfirmedAt?: string;
  discrepancyLiters?: number;
  status: BackendHandoverStatus;
  discrepancyReason?: string;
  discrepancyRaisedAt?: string;
  alertId?: string;
  resolutionNotes?: string;
  resolvedByUserId?: string;
  resolvedByName?: string;
  resolvedAt?: string;
  completedAt?: string;
  notes?: string;
  createdAt: string;
}

export interface DailySalesSummaryResponse {
  id?: string;
  stationId: string;
  stationName: string;
  businessDate: string;
  totalSalesLiters: number;
  totalShiftsConfigured: number;
  completedShiftsCount: number;
  status: 'PROVISIONAL' | 'FINALIZED' | string;
  finalizationBlocked: boolean;
  unresolvedDiscrepancyCount: number;
  finalizationBlockReason?: string;
  nozzleWiseSales: {
    dispensingPointId: string;
    pointCode: string;
    pointName: string;
    fuelType: BackendFuelType;
    litersSold: number;
  }[];
  shiftWiseSales: {
    shiftConfigId: string;
    shiftName: string;
    litersSold: number;
  }[];
  fuelTypeWiseSales: {
    fuelType: BackendFuelType;
    litersSold: number;
  }[];
  calculatedAt?: string;
  lastRecalculatedAt?: string;
}

export interface FuelPumpResponse {
  id: string;
  stationId: string;
  pumpCode: string;
  pumpName: string;
  manufacturer?: string;
  modelNumber?: string;
  serialNumber?: string;
  installationDate?: string;
  active?: boolean;
  isActive?: boolean;
  createdAt?: string;
}

export interface StationFuelPriceResponse {
  id?: string;
  stationId: string;
  fuelType: BackendFuelType;
  label?: string;
  pricePerLiter: number;
  effectiveFrom?: string;
  updatedAt?: string;
}

export interface ShiftPaymentCollectionResponse {
  id: string;
  stationId: string;
  shiftAssignmentId: string;
  staffProfileId: string;
  staffName?: string;
  businessDate: string;
  cashAmount: number;
  upiAmount: number;
  cardAmount: number;
  totalCollected: number;
  expectedSalesAmount: number;
  paymentDifference: number;
  remarks?: string;
  submittedAt: string;
}

export interface FuelTestingRecordResponse {
  id: string;
  stationId: string;
  pumpId?: string;
  pumpName?: string;
  dispensingPointId: string;
  pointCode: string;
  nozzleName: string;
  shiftAssignmentId?: string;
  shiftName?: string;
  staffProfileId?: string;
  staffName?: string;
  fuelType: BackendFuelType;
  businessDate: string;
  authorizedLiters: number;
  beforeReadingLiters: number;
  afterReadingLiters: number;
  actualLiters: number;
  excessLiters: number;
  returnedToTankLiters: number;
  ocrImageUrl?: string;
  staffExplanation?: string;
  reviewStatus: 'VERIFIED' | 'REVIEW_REQUIRED' | 'PENDING_REVIEW' | string;
  testedAt: string;
}

export interface FuelEvaporationRecordResponse {
  id: string;
  stationId: string;
  tankId?: string;
  tankName?: string;
  fuelType: BackendFuelType;
  businessDate: string;
  reportedLiters: number;
  verifiedLiters: number;
  pendingLiters: number;
  status: 'VERIFIED' | 'PARTIAL' | 'PENDING' | string;
  notes?: string;
}

export interface OcrMeterExtractionResponse {
  extractedValue: number;
  confidence?: number;
  rawText?: string;
  imageUrl?: string;
}


