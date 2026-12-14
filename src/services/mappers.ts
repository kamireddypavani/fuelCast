// src/services/mappers.ts
import type {
  BackendAlertSeverity,
  BackendDemandScenario,
  BackendDisputeCategory,
  BackendDisputeStatus,
  BackendFuelType,
  BackendOrderUrgency,
  BackendRefillOrderStatus,
  BackendTankerStatus,
  BackendTankRiskStatus,
  DisputeTicketResponse,
  FuelTankResponse,
  OperationalAlertResponse,
  RefillOrderResponse,
  StationResponse,
  TankerResponse,
} from '../types/api';
import type {
  AlertItem,
  ComplaintCategory,
  ComplaintStatus,
  DealerComplaint,
  FuelType,
  OrderStage,
  PumpStation,
  RefillOrder,
  Tank,
  TankerStatus,
  TankerTruck,
  TankStatus,
} from '../types/fuelcast';
import type { UserRole } from '../redux/slices/authSlice';

export function mapBackendRole(role?: string | null): UserRole {
  const upper = (role || '').toUpperCase();
  if (upper === 'ADMIN') return 'ADMIN';
  if (upper === 'DISTRIBUTOR') return 'DISTRIBUTOR';
  if (upper === 'STAFF') return 'STAFF';
  return 'DEALER';
}

export function mapFuelTypeFromApi(fuelType?: BackendFuelType | string): FuelType {
  switch ((fuelType || '').toUpperCase()) {
    case 'PETROL':
      return 'Petrol';
    case 'POWER_PETROL':
      return 'Speed Petrol';
    case 'DIESEL':
    default:
      return 'Diesel';
  }
}

export function mapFuelTypeLabel(fuelType?: BackendFuelType | string): string {
  switch ((fuelType || '').toUpperCase()) {
    case 'PETROL':
      return 'Petrol';
    case 'POWER_PETROL':
      return 'Speed Petrol';
    case 'DEF':
      return 'DEF';
    case 'DIESEL':
    default:
      return 'Diesel';
  }
}

export function mapFuelTypeToApi(fuelType: string): BackendFuelType {
  const norm = fuelType.toLowerCase().trim();
  if (norm === 'petrol' || norm === 'ms') return 'PETROL';
  if (norm === 'speed petrol' || norm === 'speed' || norm === 'power_petrol' || norm === 'xp95') {
    return 'POWER_PETROL';
  }
  if (norm === 'def' || norm === 'adblue') return 'DEF';
  return 'DIESEL';
}

export function mapTankRiskFromApi(risk?: BackendTankRiskStatus | string): TankStatus {
  switch ((risk || '').toUpperCase()) {
    case 'AT_RISK':
      return 'At risk';
    case 'ORDER_SOON':
      return 'Order soon';
    case 'SAFE':
    default:
      return 'Safe';
  }
}

export function mapOrderStatusFromApi(status?: BackendRefillOrderStatus | string): OrderStage {
  switch ((status || '').toUpperCase()) {
    case 'RETAILER_REQUEST':
      return 'waiting_for_dealer';
    case 'DEPOT_QUEUED':
      return 'to_accept';
    case 'DISPATCHED':
      return 'to_dispatch';
    case 'IN_TRANSIT':
      return 'on_the_way';
    case 'DELIVERED':
    default:
      return 'delivered';
  }
}

export function mapUrgencyFromApi(urgency?: BackendOrderUrgency | string): 'Critical' | 'Warning' | 'Routine' {
  switch ((urgency || '').toUpperCase()) {
    case 'CRITICAL':
      return 'Critical';
    case 'HIGH':
      return 'Warning';
    case 'NORMAL':
    default:
      return 'Routine';
  }
}

export function mapUrgencyToApi(urgency?: string): BackendOrderUrgency {
  const norm = (urgency || '').toLowerCase();
  if (norm === 'critical') return 'CRITICAL';
  if (norm === 'warning' || norm === 'high') return 'HIGH';
  return 'NORMAL';
}

export function mapTankerStatusFromApi(status?: BackendTankerStatus | string): TankerStatus {
  switch ((status || '').toUpperCase()) {
    case 'ON_THE_WAY':
      return 'On the way';
    case 'LOADING_IN_DEPOT':
      return 'Loading in depot';
    case 'RETURNING':
      return 'Returning';
    case 'MAINTENANCE':
      return 'Maintenance';
    case 'AVAILABLE':
    default:
      return 'Available';
  }
}

export function mapDisputeCategoryFromApi(cat?: BackendDisputeCategory | string): ComplaintCategory {
  switch ((cat || '').toUpperCase()) {
    case 'TANKER_DELAY':
      return 'tanker_delay';
    case 'SHORTAGE':
      return 'dip_shortage';
    case 'DRIVER_CONDUCT':
      return 'driver_conduct';
    case 'QUALITY_ISSUE':
      return 'seal_quality';
    case 'OTHER':
    default:
      return 'other';
  }
}

export function mapDisputeCategoryToApi(cat: string): BackendDisputeCategory {
  switch (cat) {
    case 'tanker_delay':
      return 'TANKER_DELAY';
    case 'dip_shortage':
      return 'SHORTAGE';
    case 'driver_conduct':
      return 'DRIVER_CONDUCT';
    case 'seal_quality':
    case 'density_quality':
      return 'QUALITY_ISSUE';
    default:
      return 'OTHER';
  }
}

export function mapDisputeStatusFromApi(status?: BackendDisputeStatus | string): ComplaintStatus {
  switch ((status || '').toUpperCase()) {
    case 'RESOLVED':
      return 'resolved';
    case 'INVESTIGATING':
      return 'investigating';
    case 'ACTION_REQUIRED':
    default:
      return 'open';
  }
}

export function mapScenarioToApi(scenario: string): BackendDemandScenario {
  switch (scenario) {
    case 'weekend':
      return 'WEEKEND';
    case 'festival':
      return 'FESTIVAL';
    case 'harvest':
      return 'HARVEST_TRACTOR';
    case 'normal':
    default:
      return 'WEEKDAY';
  }
}

export function formatRelativeTime(iso?: string | null): string {
  if (!iso) return 'Recently';
  try {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return iso;
    return date.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function mapTankToFrontend(t: FuelTankResponse): Tank {
  return {
    id: t.id,
    name: t.tankName,
    fuelType: mapFuelTypeFromApi(t.fuelType),
    capacityLiters: Number(t.capacityLiters || 0),
    currentLiters: Number(t.currentVolumeLiters || 0),
    safeMinLiters: Number(t.minSafeBufferLiters || 0),
    daysRemaining: Number(t.daysLeft || 0),
    dailyConsumption: Number(t.avgDailySalesLiters || 0),
    status: mapTankRiskFromApi(t.riskStatus),
    percentage: Math.round(Number(t.fillPercentage || 0)),
  };
}

export function mapStationToPumpStation(s: StationResponse): PumpStation {
  const conn = (s.connectionStatus || '').toUpperCase();
  const status: PumpStation['status'] =
    conn === 'LIVE'
      ? 'Live'
      : conn === 'SETTING_UP' || conn === 'SETUP'
        ? 'Setting up'
        : s.isActive === false || s.active === false
          ? 'Inactive'
          : 'Live';

  const sync = (s.syncMode || '').toUpperCase();
  const dataSource: PumpStation['dataSource'] =
    sync.includes('MANUAL')
      ? 'Manual entry'
      : sync.includes('CSV')
        ? 'CSV upload'
        : 'Auto-sync';

  const tanks = (s.tanks || []).map(mapTankToFrontend);
  const criticalTankObj = tanks.reduce<Tank | undefined>(
    (min, cur) => (!min || cur.daysRemaining < min.daysRemaining ? cur : min),
    undefined
  );

  return {
    id: s.id,
    name: s.name,
    code: s.stationCode,
    city: s.city || 'Vijayawada',
    area: s.address || s.city || '',
    state: s.state || 'Andhra Pradesh',
    depot: s.depotName || 'BPCL Kondapalli Depot',
    leadTimeDays: s.deliveryLeadDays || 2,
    dealerName: s.retailerName || 'Station Retailer',
    dealerPhone: s.retailerPhone || '',
    dealerEmail: s.officialEmail || '',
    tanks,
    status,
    lastReadingTime: formatRelativeTime(s.lastPingAt),
    dataSource,
    coordinates: {
      lat: s.latitude ?? 16.5062,
      lng: s.longitude ?? 80.648,
    },
    criticalTank: criticalTankObj?.fuelType,
    minDaysLeft: Number(s.minDaysLeft ?? criticalTankObj?.daysRemaining ?? 0),
  };
}

export function mapRefillOrderToFrontend(o: RefillOrderResponse): RefillOrder {
  return {
    id: o.id,
    orderNumber: o.orderCode,
    pumpId: o.stationId,
    pumpName: o.stationName,
    location: o.stationLocation || '',
    fuelType: mapFuelTypeFromApi(o.fuelType),
    quantityLiters: Number(o.approvedQuantityLiters ?? o.requestedQuantityLiters ?? 0),
    suggestedDate: o.scheduledDate || formatRelativeTime(o.createdAt),
    confirmedDate: o.scheduledDate || undefined,
    stage: mapOrderStatusFromApi(o.status),
    dealerContact: o.retailerName || '',
    truckNumber: o.assignedTankerRegistration || undefined,
    deliveryVarianceLiters:
      o.varianceLiters !== null && o.varianceLiters !== undefined ? Number(o.varianceLiters) : undefined,
    depot: 'Supply Depot',
    estimatedDelivery: o.estimatedArrivalAt ? formatRelativeTime(o.estimatedArrivalAt) : undefined,
    urgency: mapUrgencyFromApi(o.urgency),
    distributorNote: o.notes || undefined,
    originalRequestedLiters:
      o.approvedQuantityLiters &&
      o.requestedQuantityLiters &&
      Number(o.approvedQuantityLiters) !== Number(o.requestedQuantityLiters)
        ? Number(o.requestedQuantityLiters)
        : undefined,
  };
}

export function mapTankerToFrontend(t: TankerResponse): TankerTruck {
  return {
    id: t.id,
    registration: t.registrationNumber,
    capacityLiters: t.totalCapacityLiters,
    compartments: t.compartmentsLiters || [],
    assignedDriver: t.assignedDriverName || 'Unassigned',
    driverPhone: t.assignedDriverPhone || '-',
    status: mapTankerStatusFromApi(t.status),
    currentDestination: t.currentMission || 'Free at depot standby',
  };
}

export function mapDisputeToComplaint(d: DisputeTicketResponse): DealerComplaint {
  const severity: DealerComplaint['severity'] =
    d.severity === 'CRITICAL' ? 'Critical' : d.severity === 'HIGH' ? 'High' : 'Medium';

  return {
    id: d.id,
    ticketNumber: d.ticketCode,
    orderNumber: d.orderCode || d.refillOrderId || '-',
    pumpId: d.stationId,
    pumpName: d.stationName,
    dealerName: d.retailerName,
    dealerPhone: d.retailerPhone || '',
    truckNumber: d.tankerRegistration || 'N/A',
    driverName: d.driverName || 'N/A',
    driverPhone: d.driverPhone || '',
    category: mapDisputeCategoryFromApi(d.category),
    severity,
    dealerMessage: d.description,
    expectedResolution: d.retailerRequestedAction || undefined,
    createdAt: formatRelativeTime(d.createdAt),
    status: mapDisputeStatusFromApi(d.status),
    distributorJustification: d.justificationNotes || undefined,
    justifiedAt: d.resolvedAt ? formatRelativeTime(d.resolvedAt) : undefined,
    creditNoteAmount:
      d.creditCompensated !== null && d.creditCompensated !== undefined
        ? Number(d.creditCompensated)
        : undefined,
  };
}

export function mapAlertSeverity(sev?: BackendAlertSeverity | string): AlertItem['severity'] {
  switch ((sev || '').toUpperCase()) {
    case 'CRITICAL':
      return 'high';
    case 'WARNING':
      return 'medium';
    case 'INFO':
    default:
      return 'low';
  }
}

export function mapAlertToFrontend(a: OperationalAlertResponse): AlertItem {
  const titleLower = (a.title || '').toLowerCase();
  const type: AlertItem['type'] = titleLower.includes('dip') || titleLower.includes('reading')
    ? 'missing_reading'
    : titleLower.includes('short') || titleLower.includes('variance')
      ? 'delivery_short'
      : a.severity === 'CRITICAL' || titleLower.includes('stock')
        ? 'critical_tank'
        : 'system';

  return {
    id: a.id,
    type,
    severity: mapAlertSeverity(a.severity),
    title: a.title,
    description: a.message,
    timestamp: formatRelativeTime(a.createdAt),
    pumpId: a.stationId,
    pumpName: a.stationName,
    resolved: a.resolved,
  };
}

