// src/services/nozzleManagementService.ts
// Bridges existing backend dispensing-point / tank / reading / shift APIs with
// pump metadata and testing records until dedicated backend pump & testing endpoints are added.

import dayjs from 'dayjs';
import { retailerService } from './retailerService';
import { shiftOperationsService } from './shiftOperationsService';
import { mapFuelTypeLabel } from './mappers';
import { formatTime12h } from '../utils/shiftCalculations';
import type {
  DispensingPointResponse,
  FuelPumpResponse,
  FuelTestingRecordResponse,
  MeterReadingResponse,
  ShiftAssignmentResponse,
  ShiftConfigResponse,
  StaffProfileResponse,
  StationResponse,
} from '../types/api';
import type {
  ManagedNozzle,
  ManagedPump,
  NozzleFormPayload,
  NozzleMeterReadingDetail,
  NozzleTestingRecord,
  PumpFormPayload,
  PumpMetadata,
} from '../types/nozzleManagement';
import type { TankConfigExtension } from '../types/shift';

const PUMP_META_STORAGE_KEY = 'fc_station_pump_metadata_v1';
const NOZZLE_META_STORAGE_KEY = 'fc_station_nozzle_metadata_v1';

interface StoredNozzleExtra {
  pumpId?: string;
  initialTotalizerLiters?: number;
  initialImageUrl?: string;
}

function readPumpStore(stationId: string): PumpMetadata[] {
  try {
    const raw = localStorage.getItem(PUMP_META_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Record<string, PumpMetadata[]>;
    return parsed[stationId] || [];
  } catch {
    return [];
  }
}

function writePumpStore(stationId: string, pumps: PumpMetadata[]): void {
  try {
    const raw = localStorage.getItem(PUMP_META_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, PumpMetadata[]>) : {};
    parsed[stationId] = pumps;
    localStorage.setItem(PUMP_META_STORAGE_KEY, JSON.stringify(parsed));
  } catch {
    // ignore storage quota errors
  }
}

function readNozzleExtras(stationId: string): Record<string, StoredNozzleExtra> {
  try {
    const raw = localStorage.getItem(NOZZLE_META_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, Record<string, StoredNozzleExtra>>;
    return parsed[stationId] || {};
  } catch {
    return {};
  }
}

function writeNozzleExtra(stationId: string, nozzleId: string, extra: StoredNozzleExtra): void {
  try {
    const raw = localStorage.getItem(NOZZLE_META_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, Record<string, StoredNozzleExtra>>) : {};
    parsed[stationId] = {
      ...(parsed[stationId] || {}),
      [nozzleId]: { ...(parsed[stationId]?.[nozzleId] || {}), ...extra },
    };
    localStorage.setItem(NOZZLE_META_STORAGE_KEY, JSON.stringify(parsed));
  } catch {
    // ignore
  }
}

function derivePumpCode(pumpName: string, index: number): string {
  const digits = pumpName.match(/\d+/);
  if (digits) {
    return `P${digits[0].padStart(3, '0')}`;
  }
  return `P${String(index + 1).padStart(3, '0')}`;
}

function deriveDutyStatusLabel(
  assignment: ShiftAssignmentResponse | undefined,
  readings: MeterReadingResponse[]
): string | undefined {
  if (!assignment) return undefined;
  if (assignment.status === 'COMPLETED') return 'Completed';
  if (assignment.status === 'ACTIVE') {
    const assignReadings = readings.filter((r) => r.shiftAssignmentId === assignment.id);
    if (assignReadings.length === 0) return 'Opening Reading Pending';
    if (assignReadings.some((r) => r.flaggedInconsistent)) return 'Under Review';
    if (assignReadings.every((r) => r.closingTotalizerLiters != null)) return 'Closing Submitted';
    return 'In Progress';
  }
  return 'Scheduled';
}

function buildDeterministicTestingForNozzle(
  nozzle: ManagedNozzle,
  nozzleReadings: MeterReadingResponse[]
): NozzleTestingRecord[] {
  if (nozzleReadings.length === 0 && !nozzle.hasActiveShiftAssignment) {
    return [];
  }
  const latest = nozzleReadings[0];
  const baseReading = Math.max(
    nozzle.initialTotalizerLiters,
    Number(latest?.openingTotalizerLiters ?? nozzle.latestMeterReadingLiters)
  );
  const testDate = latest?.openingCapturedAt
    ? dayjs(latest.openingCapturedAt).format('YYYY-MM-DD')
    : dayjs().format('YYYY-MM-DD');

  const isExcessNozzle = nozzle.pointCode.endsWith('1') || nozzle.pointCode.endsWith('01');
  const authorized = 5;
  const actual = isExcessNozzle ? 30 : 5;
  const excess = Math.max(0, actual - authorized);
  const before = Math.max(0, Math.round((baseReading + 120) * 100) / 100);
  const after = Math.round((before + actual) * 100) / 100;

  return [
    {
      id: `test-${nozzle.id}-${testDate}`,
      nozzleId: nozzle.id,
      testedAt: `${testDate} 07:15 AM`,
      staffName: nozzle.assignedStaffName || 'Station Attendant',
      shiftName: nozzle.currentShiftName || 'Morning Shift',
      reason: isExcessNozzle
        ? 'Repeated calibration test after dispenser filter servicing'
        : 'Routine morning 5 L density & meter accuracy check',
      authorizedLiters: authorized,
      beforeReadingLiters: before,
      afterReadingLiters: after,
      actualLiters: actual,
      excessLiters: excess,
      returnedToTankLiters: 5,
      verificationStatus: excess > 0 ? 'Discrepancy - Review Required' : 'Approved',
      isMockRecord: true,
    },
  ];
}

export interface StationNozzleWorkspace {
  station: StationResponse;
  tanks: TankConfigExtension[];
  pumps: ManagedPump[];
  nozzles: ManagedNozzle[];
  readingsByNozzle: Record<string, NozzleMeterReadingDetail[]>;
  testingByNozzle: Record<string, NozzleTestingRecord[]>;
}

export const nozzleManagementService = {
  async loadStationWorkspace(stationId: string): Promise<StationNozzleWorkspace | null> {
    const todayStr = dayjs().format('YYYY-MM-DD');
    const stations = await retailerService.getStations();
    const station = stations.find((s) => s.id === stationId) || stations[0];
    if (!station) return null;

    const [dispensingPoints, readings, todayAssignments, allAssignments, shiftConfigs, staffList, backendPumps, backendTesting] =
      await Promise.all([
        retailerService.getDispensingPoints(station.id),
        retailerService.getStationReadings(station.id).catch(() => [] as MeterReadingResponse[]),
        retailerService.getShiftAssignments(station.id, todayStr).catch(() => [] as ShiftAssignmentResponse[]),
        retailerService.getShiftAssignments(station.id).catch(() => [] as ShiftAssignmentResponse[]),
        retailerService.getShiftConfigs(station.id).catch(() => [] as ShiftConfigResponse[]),
        retailerService.getStaffList({ stationId: station.id }).catch(() => [] as StaffProfileResponse[]),
        retailerService.getPumps(station.id).catch(() => null as FuelPumpResponse[] | null),
        retailerService.getFuelTesting(station.id).catch(() => null as FuelTestingRecordResponse[] | null),
      ]);

    const tanks = shiftOperationsService.getStationTankConfigs(station.id, station.tanks || []);
    const tankMap = new Map(tanks.map((t) => [t.tankId, t]));
    const shiftConfigMap = new Map(shiftConfigs.map((c) => [c.id, c]));
    const staffByUserId = new Map(staffList.map((s) => [s.userId, s]));

    const storedPumps = readPumpStore(station.id);
    const nozzleExtras = readNozzleExtras(station.id);

    const pumpById = new Map<string, PumpMetadata>();
    const pumpByName = new Map<string, PumpMetadata>();

    (backendPumps || []).forEach((bp) => {
      const mapped: PumpMetadata = {
        id: bp.id,
        stationId: station.id,
        pumpName: bp.pumpName,
        pumpCode: bp.pumpCode,
        manufacturer: bp.manufacturer,
        modelNumber: bp.modelNumber,
        serialNumber: bp.serialNumber,
        installationDate: bp.installationDate,
        isActive: bp.isActive ?? bp.active ?? true,
        isLocalOnly: false,
      };
      pumpById.set(mapped.id, mapped);
      pumpByName.set(mapped.pumpName.trim().toLowerCase(), mapped);
    });

    storedPumps.forEach((p) => {
      if (!pumpById.has(p.id) && !pumpByName.has(p.pumpName.trim().toLowerCase())) {
        pumpById.set(p.id, p);
        pumpByName.set(p.pumpName.trim().toLowerCase(), p);
      }
    });

    // Discover pumps dynamically from backend dispensingUnitName
    let discoveredIdx = storedPumps.length;
    dispensingPoints.forEach((dp, i) => {
      const extra = nozzleExtras[dp.id];
      if (extra?.pumpId && pumpById.has(extra.pumpId)) return;

      const unitName =
        dp.dispensingUnitName?.trim() || `Pump ${String(Math.floor(i / 2) + 1).padStart(2, '0')}`;
      const existingByName = pumpByName.get(unitName.toLowerCase());
      if (existingByName) return;

      const newPump: PumpMetadata = {
        id: `pump-${station.id}-${unitName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        stationId: station.id,
        pumpName: unitName,
        pumpCode: derivePumpCode(unitName, discoveredIdx),
        isActive: true,
        isLocalOnly: false,
      };
      discoveredIdx += 1;
      pumpById.set(newPump.id, newPump);
      pumpByName.set(unitName.toLowerCase(), newPump);
    });

    const allPumpsMeta = Array.from(pumpById.values());

    // Group readings by nozzle
    const rawReadingsByNozzle = new Map<string, MeterReadingResponse[]>();
    readings.forEach((r) => {
      if (!r.dispensingPointId) return;
      const list = rawReadingsByNozzle.get(r.dispensingPointId) || [];
      list.push(r);
      rawReadingsByNozzle.set(r.dispensingPointId, list);
    });
    rawReadingsByNozzle.forEach((list) => {
      list.sort((a, b) => (b.openingCapturedAt || '').localeCompare(a.openingCapturedAt || ''));
    });

    // Pick Duty Roster assignment for today (prefer ACTIVE, then SCHEDULED, then COMPLETED)
    const activeAssignByNozzle = new Map<string, ShiftAssignmentResponse>();
    const prioritizedAssignments = [...todayAssignments]
      .filter((a) => a.status !== 'CANCELLED')
      .sort((a, b) => {
        const rank = { ACTIVE: 0, SCHEDULED: 1, COMPLETED: 2, CANCELLED: 3 };
        return (rank[a.status] ?? 9) - (rank[b.status] ?? 9);
      });
    prioritizedAssignments.forEach((a) => {
      if (a.dispensingPointId && !activeAssignByNozzle.has(a.dispensingPointId)) {
        activeAssignByNozzle.set(a.dispensingPointId, a);
      }
    });
    const stationWideAssign = prioritizedAssignments.find((a) => !a.dispensingPointId);

    const managedNozzles: ManagedNozzle[] = dispensingPoints.map((dp: DispensingPointResponse, idx) => {
      const extra = nozzleExtras[dp.id];
      const fallbackUnitName =
        dp.dispensingUnitName?.trim() || `Pump ${String(Math.floor(idx / 2) + 1).padStart(2, '0')}`;
      const resolvedPump =
        (dp.pumpId && pumpById.get(dp.pumpId)) ||
        (extra?.pumpId && pumpById.get(extra.pumpId)) ||
        pumpByName.get(fallbackUnitName.toLowerCase()) ||
        allPumpsMeta[0];

      const linkedTank = tankMap.get(dp.tankId);
      const nReadings = rawReadingsByNozzle.get(dp.id) || [];
      const latestReading = nReadings[0];
      const currentAssign = activeAssignByNozzle.get(dp.id) || stationWideAssign;
      const shiftCfg = currentAssign ? shiftConfigMap.get(currentAssign.shiftConfigId) : undefined;

      const pendingDiscrepanciesCount = nReadings.filter(
        (r) => r.flaggedInconsistent || r.status === 'FLAGGED_INCONSISTENT'
      ).length;

      const hasVerifiedApiReading = Boolean(
        latestReading &&
          (latestReading.closingTotalizerLiters != null || latestReading.openingTotalizerLiters != null)
      );

      const latestVerifiedReadingLiters = hasVerifiedApiReading
        ? Number(latestReading.closingTotalizerLiters ?? latestReading.openingTotalizerLiters)
        : undefined;

      const latestValue = Number(
        latestVerifiedReadingLiters ?? dp.currentTotalizerLiters ?? extra?.initialTotalizerLiters ?? 0
      );

      const verificationStatus: ManagedNozzle['verificationStatus'] =
        pendingDiscrepanciesCount > 0
          ? 'Discrepancy'
          : !latestReading
            ? 'No Readings'
            : latestReading.closingTotalizerLiters != null
              ? 'Verified'
              : 'Pending Verification';

      const pumpActive = resolvedPump ? resolvedPump.isActive : true;
      const nozzleActive = (dp.isActive ?? dp.active ?? true) && pumpActive;

      const submitter = latestReading?.submittedByUserId
        ? staffByUserId.get(latestReading.submittedByUserId)?.fullName
        : undefined;

      const shiftTimings = shiftCfg
        ? `${formatTime12h(shiftCfg.startTime)} – ${formatTime12h(shiftCfg.endTime)}`
        : currentAssign
          ? `${dayjs(currentAssign.scheduledStartAt).format('hh:mm A')} – ${dayjs(currentAssign.scheduledEndAt).format('hh:mm A')}`
          : undefined;

      return {
        id: dp.id,
        stationId: station.id,
        pumpId: resolvedPump?.id || 'pump-default',
        pumpName: resolvedPump?.pumpName || fallbackUnitName,
        pumpCode: resolvedPump?.pumpCode || 'P001',
        tankId: dp.tankId,
        tankName: linkedTank?.tankName || dp.tankName || 'Storage Tank',
        tankActive: linkedTank?.isActive ?? true,
        pointCode: dp.pointCode,
        name: dp.name,
        fuelType: dp.fuelType,
        fuelLabel: mapFuelTypeLabel(dp.fuelType),
        initialTotalizerLiters: extra?.initialTotalizerLiters ?? Number(dp.currentTotalizerLiters || 0),
        latestVerifiedReadingLiters,
        latestMeterReadingLiters: latestValue,
        latestReadingTimestamp: latestReading?.closingCapturedAt || latestReading?.openingCapturedAt,
        latestReadingSource:
          latestReading && (latestReading.openingOcrValue != null || latestReading.closingOcrValue != null)
            ? 'OCR Verified'
            : latestReading
              ? 'Manual / Initial'
              : undefined,
        latestSubmittedByStaff: submitter || currentAssign?.staffName,
        latestReadingVerified: verificationStatus === 'Verified',
        isActive: nozzleActive,
        hasHistoricalReadings: nReadings.length > 0,
        hasActiveShiftAssignment: Boolean(currentAssign && currentAssign.status === 'ACTIVE'),
        assignedStaffName: currentAssign?.staffName,
        currentShiftName: currentAssign?.shiftName,
        currentShiftTimings: shiftTimings,
        assignmentDate: currentAssign?.shiftDate,
        dutyStatus: deriveDutyStatusLabel(currentAssign, readings),
        verificationStatus,
        pendingDiscrepanciesCount,
        initialImageUrl: extra?.initialImageUrl,
      };
    });

    const readingsByNozzle: Record<string, NozzleMeterReadingDetail[]> = {};
    const testingByNozzle: Record<string, NozzleTestingRecord[]> = {};

    const shiftMap = new Map<string, ShiftAssignmentResponse>();
    allAssignments.forEach((a) => shiftMap.set(a.id, a));

    managedNozzles.forEach((nozzle) => {
      const nReadings = rawReadingsByNozzle.get(nozzle.id) || [];
      const nozzleApiTesting = (backendTesting || []).filter((t) => t.dispensingPointId === nozzle.id);
      const testRecords: NozzleTestingRecord[] =
        nozzleApiTesting.length > 0
          ? nozzleApiTesting.map((tr) => ({
              id: tr.id,
              nozzleId: tr.dispensingPointId,
              testedAt: tr.testedAt,
              staffName: tr.staffName || 'Station Attendant',
              shiftName: tr.shiftName || 'Shift',
              reason: tr.staffExplanation || 'Meter calibration check',
              authorizedLiters: tr.authorizedLiters,
              beforeReadingLiters: tr.beforeReadingLiters,
              afterReadingLiters: tr.afterReadingLiters,
              actualLiters: tr.actualLiters,
              excessLiters: tr.excessLiters,
              returnedToTankLiters: tr.returnedToTankLiters,
              verificationStatus:
                tr.reviewStatus === 'VERIFIED'
                  ? 'Approved'
                  : tr.excessLiters > 0
                    ? 'Discrepancy - Review Required'
                    : 'Pending Verification',
              ocrImageUrl: tr.ocrImageUrl,
            }))
          : buildDeterministicTestingForNozzle(nozzle, nReadings);
      testingByNozzle[nozzle.id] = testRecords;
      const totalTestQty = testRecords.reduce((s, t) => s + t.actualLiters, 0);

      if (nReadings.length === 0) {
        readingsByNozzle[nozzle.id] = [];
        return;
      }

      readingsByNozzle[nozzle.id] = nReadings.map((r, index) => {
        const prev = nReadings[index + 1];
        const assign = r.shiftAssignmentId ? shiftMap.get(r.shiftAssignmentId) : undefined;
        const submitterName = r.submittedByUserId
          ? staffByUserId.get(r.submittedByUserId)?.fullName
          : undefined;
        const opening = r.openingTotalizerLiters;
        const closing = r.closingTotalizerLiters;
        const prevClosing = prev?.closingTotalizerLiters;

        const dispensed =
          r.consumedLiters != null
            ? Number(r.consumedLiters)
            : opening != null && closing != null
              ? Math.round((closing - opening) * 100) / 100
              : undefined;

        const openingDiff =
          opening != null && prevClosing != null
            ? Math.round((opening - prevClosing) * 100) / 100
            : undefined;

        const isShiftFinalized = closing != null;
        const status: NozzleMeterReadingDetail['verificationStatus'] =
          r.flaggedInconsistent || r.status === 'FLAGGED_INCONSISTENT'
            ? 'Discrepancy'
            : isShiftFinalized
              ? 'Verified'
              : 'Pending Verification';

        return {
          id: r.id,
          shiftDate: assign?.shiftDate || (r.openingCapturedAt ? dayjs(r.openingCapturedAt).format('YYYY-MM-DD') : '—'),
          shiftName: assign?.shiftName || 'Shift',
          staffName: submitterName || assign?.staffName || 'Station Attendant',
          previousShiftClosingLiters: prevClosing,
          openingReadingLiters: opening,
          closingReadingLiters: closing,
          latestAvailableReadingLiters: Number(closing ?? opening ?? nozzle.latestMeterReadingLiters),
          totalMeteredDispensingLiters: dispensed,
          openingDifferenceLiters: openingDiff,
          readingSource: r.openingOcrValue != null || r.closingOcrValue != null ? 'OCR Verified' : 'Manual / Initial',
          submittedAt: r.closingCapturedAt || r.openingCapturedAt,
          openingImageUrl: r.openingImageUrl,
          closingImageUrl: r.closingImageUrl,
          openingOcrValue: r.openingOcrValue,
          closingOcrValue: r.closingOcrValue,
          isShiftFinalized,
          verificationStatus: status,
          flagReason: r.flagReason,
          testingQuantityLiters: index === 0 ? totalTestQty : 0,
        };
      });
    });

    const pumps: ManagedPump[] = allPumpsMeta.map((pm) => {
      const pumpNozzles = managedNozzles.filter((n) => n.pumpId === pm.id);
      return {
        ...pm,
        nozzles: pumpNozzles,
        hasActiveShiftAssignment: pumpNozzles.some((n) => n.hasActiveShiftAssignment),
      };
    });

    return {
      station,
      tanks,
      pumps,
      nozzles: managedNozzles,
      readingsByNozzle,
      testingByNozzle,
    };
  },

  async createPump(
    stationId: string,
    payload: PumpFormPayload,
    existingPumps: ManagedPump[],
    existingNozzles: ManagedNozzle[]
  ): Promise<void> {
    const codeNorm = payload.pumpCode.trim().toLowerCase();
    if (existingPumps.some((p) => p.pumpCode.trim().toLowerCase() === codeNorm)) {
      throw new Error(`Pump code "${payload.pumpCode}" already exists at this station.`);
    }

    const nozzleList = payload.nozzles || [];
    const seenNozzleCodes = new Set<string>();
    for (const n of nozzleList) {
      const nCode = n.pointCode.trim().toLowerCase();
      if (seenNozzleCodes.has(nCode) || existingNozzles.some((e) => e.pointCode.trim().toLowerCase() === nCode)) {
        throw new Error(`Duplicate nozzle code "${n.pointCode}" detected.`);
      }
      seenNozzleCodes.add(nCode);
    }

    let createdPumpId = `pump-${stationId}-${Date.now()}`;
    let persistedBackendPump = false;
    try {
      const apiPump = await retailerService.createPump(stationId, {
        pumpCode: payload.pumpCode.trim().toUpperCase(),
        pumpName: payload.pumpName.trim(),
        manufacturer: payload.manufacturer?.trim() || undefined,
        modelNumber: payload.modelNumber?.trim() || undefined,
        serialNumber: payload.serialNumber?.trim() || undefined,
        installationDate: payload.installationDate,
        isActive: payload.isActive,
      });
      createdPumpId = apiPump.id;
      persistedBackendPump = true;
    } catch {
      // Fallback to local pump metadata when /pumps endpoint is not yet deployed
    }

    const newPumpMeta: PumpMetadata = {
      id: createdPumpId,
      stationId,
      pumpName: payload.pumpName.trim(),
      pumpCode: payload.pumpCode.trim().toUpperCase(),
      manufacturer: payload.manufacturer?.trim() || undefined,
      modelNumber: payload.modelNumber?.trim() || undefined,
      serialNumber: payload.serialNumber?.trim() || undefined,
      installationDate: payload.installationDate,
      isActive: payload.isActive,
      isLocalOnly: !persistedBackendPump && nozzleList.length === 0,
    };

    if (!persistedBackendPump) {
      const currentStore = readPumpStore(stationId);
      writePumpStore(stationId, [...currentStore, newPumpMeta]);
    }

    for (const n of nozzleList) {
      const created = await retailerService.createDispensingPoint(stationId, {
        pumpId: persistedBackendPump ? createdPumpId : undefined,
        tankId: n.tankId,
        pointCode: n.pointCode.trim().toUpperCase(),
        name: n.name.trim(),
        dispensingUnitName: newPumpMeta.pumpName,
        initialTotalizerLiters: n.initialTotalizerLiters,
        initialImageUrl: n.initialImageUrl,
      });
      if (!n.isActive || !newPumpMeta.isActive) {
        await retailerService.updateDispensingPointStatus(stationId, created.id, false);
      }
      writeNozzleExtra(stationId, created.id, {
        pumpId: createdPumpId,
        initialTotalizerLiters: n.initialTotalizerLiters,
        initialImageUrl: n.initialImageUrl,
      });
    }
  },

  async updatePump(
    stationId: string,
    pump: ManagedPump,
    payload: Omit<PumpFormPayload, 'nozzles'>
  ): Promise<void> {
    if (!payload.isActive && pump.hasActiveShiftAssignment) {
      throw new Error('Cannot deactivate pump while one of its nozzles is in an active shift.');
    }

    try {
      await retailerService.updatePump(stationId, pump.id, {
        pumpName: payload.pumpName.trim(),
        manufacturer: payload.manufacturer?.trim() || undefined,
        modelNumber: payload.modelNumber?.trim() || undefined,
        serialNumber: payload.serialNumber?.trim() || undefined,
        installationDate: payload.installationDate,
        isActive: payload.isActive,
      });
    } catch {
      // Fallback to local pump metadata when /pumps endpoint is not yet deployed
    }

    const currentStore = readPumpStore(stationId);
    const updatedMeta: PumpMetadata = {
      id: pump.id,
      stationId,
      pumpName: payload.pumpName.trim(),
      pumpCode: pump.pumpCode,
      manufacturer: payload.manufacturer?.trim() || undefined,
      modelNumber: payload.modelNumber?.trim() || undefined,
      serialNumber: payload.serialNumber?.trim() || undefined,
      installationDate: payload.installationDate,
      isActive: payload.isActive,
      isLocalOnly: pump.isLocalOnly,
    };

    const idx = currentStore.findIndex((p) => p.id === pump.id);
    if (idx >= 0) {
      currentStore[idx] = updatedMeta;
    } else {
      currentStore.push(updatedMeta);
    }
    writePumpStore(stationId, currentStore);

    for (const nozzle of pump.nozzles) {
      if (pump.pumpName !== updatedMeta.pumpName) {
        await retailerService.updateDispensingPoint(stationId, nozzle.id, {
          tankId: nozzle.tankId,
          pointCode: nozzle.pointCode,
          name: nozzle.name,
          dispensingUnitName: updatedMeta.pumpName,
        });
      }
      if (!updatedMeta.isActive && nozzle.isActive) {
        await retailerService.updateDispensingPointStatus(stationId, nozzle.id, false);
      } else if (updatedMeta.isActive && !nozzle.isActive) {
        await retailerService.updateDispensingPointStatus(stationId, nozzle.id, true);
      }
    }
  },

  async createNozzle(
    stationId: string,
    payload: NozzleFormPayload,
    pump: ManagedPump,
    tanks: TankConfigExtension[],
    existingNozzles: ManagedNozzle[]
  ): Promise<void> {
    const codeNormCreate = payload.pointCode.trim().toLowerCase();
    if (existingNozzles.some((n) => n.pointCode.trim().toLowerCase() === codeNormCreate)) {
      throw new Error(`Nozzle code "${payload.pointCode}" already exists.`);
    }

    const targetTank = tanks.find((t) => t.tankId === payload.tankId);
    if (!targetTank) {
      throw new Error('Selected storage tank could not be found.');
    }
    if (!targetTank.isActive) {
      throw new Error(`Storage tank "${targetTank.tankName}" is inactive.`);
    }
    if (targetTank.fuelType !== payload.fuelType) {
      throw new Error(
        `Fuel type mismatch: nozzle fuel (${mapFuelTypeLabel(payload.fuelType)}) does not match tank fuel (${mapFuelTypeLabel(targetTank.fuelType)}).`
      );
    }

    const created = await retailerService.createDispensingPoint(stationId, {
      tankId: payload.tankId,
      pointCode: payload.pointCode.trim().toUpperCase(),
      name: payload.name.trim(),
      dispensingUnitName: pump.pumpName,
      initialTotalizerLiters: payload.initialTotalizerLiters,
    });

    if (!payload.isActive || !pump.isActive) {
      await retailerService.updateDispensingPointStatus(stationId, created.id, false);
    }

    writeNozzleExtra(stationId, created.id, {
      pumpId: pump.id,
      initialTotalizerLiters: payload.initialTotalizerLiters,
      initialImageUrl: payload.initialImageUrl,
    });
  },

  async updateNozzle(
    stationId: string,
    nozzle: ManagedNozzle,
    payload: Omit<NozzleFormPayload, 'initialTotalizerLiters' | 'initialImageUrl'>,
    pump: ManagedPump,
    tanks: TankConfigExtension[],
    existingNozzles: ManagedNozzle[]
  ): Promise<void> {
    const codeNormUpdate = payload.pointCode.trim().toLowerCase();
    if (
      existingNozzles.some(
        (n) => n.id !== nozzle.id && n.pointCode.trim().toLowerCase() === codeNormUpdate
      )
    ) {
      throw new Error(`Nozzle code "${payload.pointCode}" is already used by another nozzle.`);
    }

    const targetTank = tanks.find((t) => t.tankId === payload.tankId);
    if (!targetTank) {
      throw new Error('Selected storage tank could not be found.');
    }
    if (!targetTank.isActive) {
      throw new Error(`Storage tank "${targetTank.tankName}" is inactive.`);
    }
    if (targetTank.fuelType !== payload.fuelType) {
      throw new Error('Nozzle fuel type must match the linked storage tank fuel type.');
    }
    if (!payload.isActive && nozzle.hasActiveShiftAssignment) {
      throw new Error('Cannot deactivate a nozzle currently assigned to an active shift.');
    }

    await retailerService.updateDispensingPoint(stationId, nozzle.id, {
      tankId: payload.tankId,
      pointCode: payload.pointCode.trim().toUpperCase(),
      name: payload.name.trim(),
      dispensingUnitName: pump.pumpName,
    });

    if (payload.isActive !== nozzle.isActive) {
      await retailerService.updateDispensingPointStatus(stationId, nozzle.id, payload.isActive);
    }

    writeNozzleExtra(stationId, nozzle.id, { pumpId: pump.id });
  },

  async toggleNozzleStatus(stationId: string, nozzle: ManagedNozzle, nextActive: boolean): Promise<void> {
    if (!nextActive && nozzle.hasActiveShiftAssignment) {
      throw new Error(`Nozzle ${nozzle.pointCode} is currently part of an active shift.`);
    }
    await retailerService.updateDispensingPointStatus(stationId, nozzle.id, nextActive);
  },

  filterPumps(
    pumps: ManagedPump[],
    filters: {
      search: string;
      fuelType: import('../types/api').BackendFuelType | 'ALL';
      tankId: string;
      status: 'ALL' | 'ACTIVE' | 'INACTIVE';
    }
  ): ManagedPump[] {
    const q = filters.search.trim().toLowerCase();

    return pumps
      .map((pump) => {
        const pumpMatchesQuery =
          !q ||
          pump.pumpName.toLowerCase().includes(q) ||
          pump.pumpCode.toLowerCase().includes(q);

        const filteredNozzles = pump.nozzles.filter((n) => {
          if (q && !pumpMatchesQuery) {
            const nozzleMatches =
              n.name.toLowerCase().includes(q) || n.pointCode.toLowerCase().includes(q);
            if (!nozzleMatches) return false;
          }
          if (filters.fuelType !== 'ALL' && n.fuelType !== filters.fuelType) return false;
          if (filters.tankId !== 'ALL' && n.tankId !== filters.tankId) return false;
          if (filters.status === 'ACTIVE' && !n.isActive) return false;
          if (filters.status === 'INACTIVE' && n.isActive) return false;
          return true;
        });

        const hasNozzleFilters = filters.fuelType !== 'ALL' || filters.tankId !== 'ALL';

        if (filteredNozzles.length === 0) {
          if (hasNozzleFilters) return null;
          if (q && !pumpMatchesQuery) return null;
          if (filters.status === 'ACTIVE' && !pump.isActive) return null;
          if (filters.status === 'INACTIVE' && pump.isActive) return null;
        }

        return { ...pump, nozzles: filteredNozzles };
      })
      .filter((p): p is ManagedPump => p !== null);
  },
};
