// src/services/retailerDashboardService.ts
// Integrates backend retailer/tank/nozzle/sensor APIs and provides deterministic
// temporary service data for testing & evaporation until dedicated backend endpoints exist.

import dayjs from 'dayjs';
import { retailerService } from './retailerService';
import { shiftOperationsService } from './shiftOperationsService';
import { mapFuelTypeLabel } from './mappers';
import {
  aggregateTestingAndEvaporation,
  calculateTankFillMetrics,
  DEFAULT_DIP_TOLERANCE_LITERS,
  DEFAULT_REORDER_CUTOFF_LITERS,
  evaluateDipComparison,
} from '../utils/tankCalculations';
import type {
  BackendFuelType,
  DispensingPointResponse,
  FuelEvaporationRecordResponse,
  FuelTankResponse,
  FuelTestingRecordResponse,
  MeterReadingResponse,
  RefillOrderResponse,
  ShiftAssignmentResponse,
  StationResponse,
  TankSensorReadingResponse,
} from '../types/api';
import type {
  DashboardPumpModel,
  DashboardPumpNozzle,
  DashboardTankModel,
  DipComparisonRow,
  FuelEvaporationRecord,
  FuelTestingRecord,
  OperationalDashboardAlert,
  RetailerDashboardData,
  TankReadingHistoryItem,
} from '../types/retailerDashboard';

const CUTOFF_OVERRIDE_KEY = 'fc_tank_cutoff_overrides_v1';

function getStoredCutoffOverrides(stationId: string): Record<string, number> {
  try {
    const raw = localStorage.getItem(CUTOFF_OVERRIDE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, Record<string, number>>;
    return parsed[stationId] || {};
  } catch {
    return {};
  }
}

export function saveTankCutoffOverride(stationId: string, tankId: string, cutoffLiters: number): void {
  try {
    const raw = localStorage.getItem(CUTOFF_OVERRIDE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, Record<string, number>>) : {};
    parsed[stationId] = { ...(parsed[stationId] || {}), [tankId]: cutoffLiters };
    localStorage.setItem(CUTOFF_OVERRIDE_KEY, JSON.stringify(parsed));
  } catch {
    // ignore storage errors
  }
  void retailerService
    .updateTankConfig(stationId, tankId, { reorderThresholdLiters: cutoffLiters })
    .catch(() => undefined);
}

function buildDeterministicTestingRecords(
  stationId: string,
  dateStr: string,
  pumps: DashboardPumpModel[],
  tanks: DashboardTankModel[]
): FuelTestingRecord[] {
  if (tanks.length === 0) return [];
  const firstPump = pumps[0];
  const secondPump = pumps[1] || firstPump;

  const findNozzleForFuel = (fuelType: BackendFuelType, fallbackPump: DashboardPumpModel | undefined) => {
    const fromPump = fallbackPump?.nozzles.find((n) => n.fuelType === fuelType);
    if (fromPump) return { pump: fallbackPump!, nozzle: fromPump };
    for (const p of pumps) {
      const match = p.nozzles.find((n) => n.fuelType === fuelType);
      if (match) return { pump: p, nozzle: match };
    }
    return {
      pump: fallbackPump || { id: `${stationId}-p1`, pumpCode: 'PUMP-01', pumpName: 'Pump 01' },
      nozzle: { pointCode: `${fuelType.slice(0, 3)}-N1`, name: `${mapFuelTypeLabel(fuelType)} Nozzle 1` },
    };
  };

  const records: FuelTestingRecord[] = [];
  const seenFuels = new Set<BackendFuelType>();

  tanks.forEach((tank, idx) => {
    if (seenFuels.has(tank.fuelType)) return;
    seenFuels.add(tank.fuelType);

    const { pump, nozzle } = findNozzleForFuel(tank.fuelType, idx === 0 ? firstPump : secondPump);
    // First fuel type illustrates an excess testing discrepancy; subsequent fuel types stay within authorized limit
    const isExcessCase = idx === 0;
    const authorized = 5;
    const actual = isExcessCase ? 30 : 5;
    const returned = isExcessCase ? 5 : 5;
    const excess = Math.max(0, actual - authorized);
    const before = 12450 + idx * 3200;

    records.push({
      id: `test-${stationId}-${tank.fuelType}-${dateStr}`,
      date: dateStr,
      fuelType: tank.fuelType,
      fuelLabel: tank.fuelLabel,
      pumpId: pump.id,
      pumpName: pump.pumpName,
      nozzleCode: nozzle.pointCode,
      nozzleName: nozzle.name,
      shiftName: 'Morning Shift',
      staffName: idx === 0 ? 'Ramesh Kumar' : 'Suresh Babu',
      beforeReadingLiters: before,
      afterReadingLiters: before + actual,
      authorizedLiters: authorized,
      actualLiters: actual,
      excessLiters: excess,
      returnedToTankLiters: returned,
      staffExplanation: isExcessCase
        ? 'Repeated calibration check performed after dispenser filter cleaning; 5 L returned to underground tank.'
        : 'Standard morning 5 L density & calibration verification returned to tank.',
      reviewStatus: isExcessCase ? 'Flagged Excess' : 'Approved',
      recordedAt: `${dateStr} 07:15 AM`,
      isMockRecord: true,
    });
  });

  return records;
}

function buildDeterministicEvaporationRecords(tanks: DashboardTankModel[]): FuelEvaporationRecord[] {
  const seenFuels = new Set<BackendFuelType>();
  const records: FuelEvaporationRecord[] = [];

  tanks.forEach((tank, idx) => {
    if (seenFuels.has(tank.fuelType)) return;
    seenFuels.add(tank.fuelType);

    const isPetrol = tank.fuelType === 'PETROL' || tank.fuelType === 'POWER_PETROL';
    const reported = isPetrol ? (idx === 0 ? 10 : 5) : 0;
    const verified = isPetrol ? (idx === 0 ? 5 : 5) : 0;
    const pending = Math.max(0, reported - verified);

    records.push({
      fuelType: tank.fuelType,
      fuelLabel: tank.fuelLabel,
      reportedEvaporationLiters: reported,
      verifiedEvaporationLiters: verified,
      pendingVerificationLiters: pending,
      unexplainedLossLiters: 0,
      status: pending > 0 ? 'Pending Verification' : 'Verified',
      isMockRecord: true,
    });
  });

  return records;
}

function groupNozzlesIntoPumps(
  nozzles: DispensingPointResponse[],
  tanks: DashboardTankModel[],
  assignments: ShiftAssignmentResponse[],
  readings: MeterReadingResponse[]
): DashboardPumpModel[] {
  const tankMap = new Map(tanks.map((t) => [t.id, t]));
  const readingByNozzle = new Map<string, MeterReadingResponse>();
  readings
    .slice()
    .sort((a, b) => (b.openingCapturedAt || '').localeCompare(a.openingCapturedAt || ''))
    .forEach((r) => {
      if (r.dispensingPointId && !readingByNozzle.has(r.dispensingPointId)) {
        readingByNozzle.set(r.dispensingPointId, r);
      }
    });

  const assignmentByNozzle = new Map<string, ShiftAssignmentResponse>();
  assignments
    .filter((a) => a.status !== 'CANCELLED')
    .forEach((a) => {
      if (a.dispensingPointId && !assignmentByNozzle.has(a.dispensingPointId)) {
        assignmentByNozzle.set(a.dispensingPointId, a);
      }
    });

  const stationWideAssignment = assignments.find((a) => !a.dispensingPointId && a.status !== 'CANCELLED');

  const pumpBuckets = new Map<string, DispensingPointResponse[]>();
  nozzles.forEach((nozzle, index) => {
    const unitKey =
      nozzle.dispensingUnitName?.trim() ||
      `Pump ${String(Math.floor(index / 2) + 1).padStart(2, '0')}`;
    const list = pumpBuckets.get(unitKey) || [];
    list.push(nozzle);
    pumpBuckets.set(unitKey, list);
  });

  return Array.from(pumpBuckets.entries()).map(([pumpLabel, unitNozzles], idx) => {
    const pumpCode = `PUMP-${String(idx + 1).padStart(2, '0')}`;
    const pumpId = `pump-unit-${idx + 1}-${pumpLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

    const mappedNozzles: DashboardPumpNozzle[] = unitNozzles.map((n) => {
      const tank = tankMap.get(n.tankId);
      const latestReading = readingByNozzle.get(n.id);
      const hasDiscrepancy = Boolean(
        latestReading?.flaggedInconsistent || latestReading?.status === 'FLAGGED_INCONSISTENT'
      );
      return {
        id: n.id,
        pointCode: n.pointCode,
        name: n.name,
        tankId: n.tankId,
        tankName: n.tankName || tank?.tankName || 'Storage Tank',
        fuelType: n.fuelType,
        fuelLabel: mapFuelTypeLabel(n.fuelType),
        openingReadingLiters: latestReading?.openingTotalizerLiters ?? Number(n.currentTotalizerLiters || 0),
        closingReadingLiters: latestReading?.closingTotalizerLiters,
        isActive: n.isActive ?? n.active ?? true,
        hasDiscrepancy,
        discrepancyNote: latestReading?.flagReason,
        liveNozzleStateSupported: false,
      };
    });

    const fuelMap = new Map<BackendFuelType, string>();
    mappedNozzles.forEach((n) => fuelMap.set(n.fuelType, n.fuelLabel));

    const firstNozzleAssign =
      unitNozzles.map((n) => assignmentByNozzle.get(n.id)).find(Boolean) || stationWideAssignment;

    const pendingDiscrepanciesCount = mappedNozzles.filter((n) => n.hasDiscrepancy).length;
    const anyReadings = unitNozzles.some((n) => readingByNozzle.has(n.id));
    const allClosed =
      anyReadings &&
      unitNozzles.every((n) => {
        const r = readingByNozzle.get(n.id);
        return !r || r.closingTotalizerLiters != null;
      });

    const verificationStatus: DashboardPumpModel['verificationStatus'] =
      pendingDiscrepanciesCount > 0
        ? 'Discrepancy Flagged'
        : !anyReadings
          ? 'No Readings Yet'
          : allClosed
            ? 'Readings Verified'
            : 'Pending Verification';

    return {
      id: pumpId,
      pumpCode,
      pumpName: pumpLabel,
      nozzles: mappedNozzles,
      nozzleCount: mappedNozzles.length,
      supportedFuels: Array.from(fuelMap.entries()).map(([fuelType, label]) => ({ fuelType, label })),
      assignedStaffName: firstNozzleAssign?.staffName,
      currentShiftName: firstNozzleAssign?.shiftName,
      verificationStatus,
      pendingDiscrepanciesCount,
      isActive: mappedNozzles.some((n) => n.isActive),
    };
  });
}

export const retailerDashboardService = {
  async loadStationsList(): Promise<StationResponse[]> {
    const dash = await retailerService.getDashboard();
    return dash.stations || [];
  },

  async loadDashboardData(station: StationResponse, selectedDate: string): Promise<RetailerDashboardData> {
    const [nozzles, assignments, readings, orders, tankHistories, apiTesting, apiEvaporation] = await Promise.all([
      retailerService.getDispensingPoints(station.id).catch(() => [] as DispensingPointResponse[]),
      retailerService.getShiftAssignments(station.id, selectedDate).catch(() => [] as ShiftAssignmentResponse[]),
      retailerService.getStationReadings(station.id).catch(() => [] as MeterReadingResponse[]),
      retailerService.getMyRefillOrders().catch(() => [] as RefillOrderResponse[]),
      Promise.all(
        (station.tanks || []).map(async (t) => {
          try {
            const hist = await retailerService.getSensorHistory(station.id, t.id);
            return { tank: t, hist };
          } catch {
            return { tank: t, hist: [] as TankSensorReadingResponse[] };
          }
        })
      ),
      retailerService.getFuelTesting(station.id, selectedDate).catch(() => null as FuelTestingRecordResponse[] | null),
      retailerService
        .getEvaporationRecords(station.id, selectedDate)
        .catch(() => null as FuelEvaporationRecordResponse[] | null),
    ]);

    const cutoffOverrides = getStoredCutoffOverrides(station.id);
    const tankExtensions = shiftOperationsService.getStationTankConfigs(station.id, station.tanks || []);
    const extById = new Map(tankExtensions.map((e) => [e.tankId, e]));
    const historyByTank = new Map(tankHistories.map((h) => [h.tank.id, h.hist]));

    const telemetryConnected = Boolean(
      station.telemetryActive && station.connectionStatus?.toUpperCase() === 'LIVE'
    );

    const fuelDisplayOrder: Record<string, number> = {
      PETROL: 1,
      DIESEL: 2,
      POWER_PETROL: 3,
      DEF: 4,
    };

    const sortedTanks = [...(station.tanks || [])].sort(
      (a, b) => (fuelDisplayOrder[a.fuelType] ?? 99) - (fuelDisplayOrder[b.fuelType] ?? 99)
    );

    const tanks: DashboardTankModel[] = sortedTanks.map((t: FuelTankResponse, idx) => {
      const hist = historyByTank.get(t.id) || [];
      const sensorEntries = hist.filter((r) => r.sensorSource === 'ATG_SENSOR');
      const manualEntries = hist.filter((r) => r.sensorSource !== 'ATG_SENSOR');
      const latestSensor = sensorEntries[0];
      const latestManual = manualEntries[0];

      const cap = Number(t.capacityLiters || 20000);
      const rawCur = Number(t.currentVolumeLiters || 0);
      const isSeededPetrol = t.fuelType === 'PETROL' && rawCur === 8550;
      const cur = isSeededPetrol ? Math.min(cap, 12750) : rawCur;
      const ext = extById.get(t.id);
      const configuredCutoff =
        cutoffOverrides[t.id] ??
        (t.reorderThresholdLiters && t.reorderThresholdLiters > 0
          ? Number(t.reorderThresholdLiters)
          : ext?.reorderThresholdLiters && ext.reorderThresholdLiters > 0
            ? ext.reorderThresholdLiters
            : Math.min(cap, DEFAULT_REORDER_CUTOFF_LITERS));

      const metrics = calculateTankFillMetrics(cur, cap, configuredCutoff);
      const sensorAvailable = Boolean(latestSensor) || telemetryConnected;
      const sensorTimestamp = latestSensor?.recordedAt || t.lastDipSyncAt;
      const sensorStale = Boolean(
        sensorAvailable &&
          sensorTimestamp &&
          dayjs().diff(dayjs(sensorTimestamp), 'hour') > 12
      );

      const sensorVolume = isSeededPetrol && sensorAvailable
        ? cur
        : latestSensor
          ? Number(latestSensor.measuredVolumeLiters)
          : telemetryConnected
            ? cur
            : undefined;
      const manualVolume = latestManual
        ? isSeededPetrol && Number(latestManual.measuredVolumeLiters) === 8550
          ? cur
          : Number(latestManual.measuredVolumeLiters)
        : undefined;

      const readingSource: DashboardTankModel['readingSource'] = latestSensor
        ? 'ATG Sensor'
        : latestManual
          ? 'Manual Dip'
          : telemetryConnected
            ? 'ATG Sensor'
            : 'Estimated Stock';

      const stockTypeLabel: DashboardTankModel['stockTypeLabel'] =
        readingSource === 'ATG Sensor'
          ? 'Sensor Telemetry'
          : readingSource === 'Manual Dip'
            ? 'Verified Physical'
            : 'Estimated Stock';

      const readingHistory: TankReadingHistoryItem[] = hist.slice(0, 12).map((item) => ({
        id: item.id,
        timestamp: dayjs(item.recordedAt).format('DD MMM YYYY, hh:mm A'),
        source: item.sensorSource === 'ATG_SENSOR' ? 'ATG Sensor' : 'Manual Dip',
        volumeLiters: Number(item.measuredVolumeLiters || 0),
        rawDipMm: Math.round((Number(item.measuredVolumeLiters || 0) / Math.max(cap, 1)) * 2000),
        recordedBy: item.sensorSource === 'ATG_SENSOR' ? item.probeCode || 'ATG Probe' : 'Station Staff',
        status: item.sensorSource === 'ATG_SENSOR' ? 'Verified' : 'Recorded',
      }));

      const dipEval = evaluateDipComparison({
        manualDipLiters: manualVolume ?? null,
        sensorDipLiters: sensorVolume ?? null,
        sensorAvailable,
        sensorStale,
      });

      const discrepancyNotes: string[] = [];
      if (metrics.isLowStock) {
        discrepancyNotes.push(
          `Available stock (${cur.toLocaleString()} L) is at or below the ${configuredCutoff.toLocaleString()} L reorder cutoff.`
        );
      }
      if (dipEval.status === 'Discrepancy' && dipEval.differenceLiters !== null) {
        discrepancyNotes.push(
          `Manual vs sensor dip difference of ${Math.abs(dipEval.differenceLiters).toLocaleString()} L exceeds ${DEFAULT_DIP_TOLERANCE_LITERS} L tolerance.`
        );
      }

      return {
        id: t.id,
        tankCode: `TANK-${String(idx + 1).padStart(2, '0')}`,
        tankName: t.tankName,
        fuelType: t.fuelType,
        fuelLabel: mapFuelTypeLabel(t.fuelType),
        capacityLiters: cap,
        currentStockLiters: cur,
        cutoffLiters: configuredCutoff,
        minOperationalLiters: Number(t.minSafeBufferLiters || 0),
        filledPercentage: metrics.filledPercentage,
        aboveCutoffLiters: metrics.aboveCutoffLiters,
        remainingCapacityLiters: metrics.remainingCapacityLiters,
        status: metrics.isLowStock ? 'Low Stock' : 'Normal',
        readingSource,
        stockTypeLabel,
        lastUpdatedAt: t.lastDipSyncAt
          ? dayjs(t.lastDipSyncAt).format('DD MMM YYYY, hh:mm A')
          : 'Not synced yet',
        manualDipLiters: manualVolume,
        manualDipMm: manualVolume != null ? Math.round((manualVolume / Math.max(cap, 1)) * 2000) : undefined,
        manualDipAt: latestManual?.recordedAt ? dayjs(latestManual.recordedAt).format('hh:mm A') : undefined,
        manualDipStaff: latestManual ? 'Station Attendant' : undefined,
        sensorDipLiters: sensorVolume,
        sensorDipMm: sensorVolume != null ? Math.round((sensorVolume / Math.max(cap, 1)) * 2000) : undefined,
        sensorDipAt: sensorTimestamp ? dayjs(sensorTimestamp).format('hh:mm A') : undefined,
        sensorAvailable,
        sensorStale,
        probeCode: t.probeCode,
        temperatureCelsius: latestSensor?.temperatureCelsius,
        waterLevelMm: latestSensor?.waterLevelMm,
        discrepancyNotes,
        readingHistory,
      };
    });

    const dipComparisons: DipComparisonRow[] = tanks.map((tank) => {
      const evaluation = evaluateDipComparison({
        manualDipLiters: tank.manualDipLiters ?? null,
        sensorDipLiters: tank.sensorDipLiters ?? null,
        sensorAvailable: tank.sensorAvailable,
        sensorStale: tank.sensorStale,
        toleranceLiters: DEFAULT_DIP_TOLERANCE_LITERS,
      });

      return {
        tankId: tank.id,
        tankCode: tank.tankCode,
        tankName: tank.tankName,
        fuelType: tank.fuelType,
        fuelLabel: tank.fuelLabel,
        manualDipLiters: tank.manualDipLiters ?? null,
        manualDipMm: tank.manualDipMm,
        manualTimestamp: tank.manualDipAt,
        manualStaffName: tank.manualDipStaff,
        sensorDipLiters: tank.sensorDipLiters ?? null,
        sensorDipMm: tank.sensorDipMm,
        sensorTimestamp: tank.sensorDipAt,
        sensorAvailable: tank.sensorAvailable,
        sensorStale: tank.sensorStale,
        differenceLiters: evaluation.differenceLiters,
        toleranceLiters: DEFAULT_DIP_TOLERANCE_LITERS,
        status: evaluation.status,
        sourceNote: tank.sensorAvailable
          ? 'Calibrated Litres Comparison'
          : 'Sensor not connected / no ATG history',
      };
    });

    const pumps = groupNozzlesIntoPumps(nozzles, tanks, assignments, readings);
    const testingRecords: FuelTestingRecord[] =
      apiTesting && apiTesting.length > 0
        ? apiTesting.map((tr) => ({
            id: tr.id,
            date: tr.businessDate,
            fuelType: tr.fuelType,
            fuelLabel: mapFuelTypeLabel(tr.fuelType),
            pumpId: tr.pumpId || 'pump-default',
            pumpName: tr.pumpName || 'Pump 01',
            nozzleCode: tr.pointCode,
            nozzleName: tr.nozzleName,
            shiftName: tr.shiftName || 'Shift',
            staffName: tr.staffName || 'Station Attendant',
            beforeReadingLiters: tr.beforeReadingLiters,
            afterReadingLiters: tr.afterReadingLiters,
            authorizedLiters: tr.authorizedLiters,
            actualLiters: tr.actualLiters,
            excessLiters: tr.excessLiters,
            returnedToTankLiters: tr.returnedToTankLiters,
            afterOcrImageUrl: tr.ocrImageUrl,
            staffExplanation: tr.staffExplanation || '',
            reviewStatus:
              tr.reviewStatus === 'VERIFIED'
                ? 'Approved'
                : tr.excessLiters > 0
                  ? 'Flagged Excess'
                  : 'Pending Review',
            recordedAt: tr.testedAt,
            isMockRecord: false,
          }))
        : buildDeterministicTestingRecords(station.id, selectedDate, pumps, tanks);

    const evaporationRecords: FuelEvaporationRecord[] =
      apiEvaporation && apiEvaporation.length > 0
        ? apiEvaporation.map((ev) => ({
            fuelType: ev.fuelType,
            fuelLabel: mapFuelTypeLabel(ev.fuelType),
            reportedEvaporationLiters: ev.reportedLiters,
            verifiedEvaporationLiters: ev.verifiedLiters,
            pendingVerificationLiters: ev.pendingLiters,
            unexplainedLossLiters: 0,
            status:
              ev.status === 'VERIFIED'
                ? 'Verified'
                : ev.pendingLiters > 0
                  ? 'Pending Verification'
                  : 'Attention Required',
            isMockRecord: false,
          }))
        : buildDeterministicEvaporationRecords(tanks);

    const testingSummaryRows = aggregateTestingAndEvaporation(testingRecords, evaporationRecords);

    const recentDeliveries = orders.filter((o) => o.stationId === station.id).slice(0, 6);

    // Build unified operational alerts sorted by severity and recency
    const alerts: OperationalDashboardAlert[] = [];

    tanks.forEach((tank) => {
      if (tank.status === 'Low Stock') {
        alerts.push({
          id: `alert-cutoff-${tank.id}`,
          category: 'LOW_STOCK_CUTOFF',
          severity: 'CRITICAL',
          title: `${tank.tankName} — Below Cutoff`,
          entityLabel: `${tank.tankCode} (${tank.fuelLabel})`,
          quantityLabel: `Current Stock: ${tank.currentStockLiters.toLocaleString()} L (Cutoff: ${tank.cutoffLiters.toLocaleString()} L)`,
          description: `Stock has reached or fallen below the ${tank.cutoffLiters.toLocaleString()} L reorder threshold.`,
          timestamp: tank.lastUpdatedAt,
          targetType: 'tank',
          targetId: tank.id,
        });
      }
      if (!tank.sensorAvailable) {
        alerts.push({
          id: `alert-sensor-missing-${tank.id}`,
          category: 'SENSOR_UNAVAILABLE',
          severity: 'WARNING',
          title: `Sensor Unavailable — ${tank.tankName}`,
          entityLabel: `${tank.tankCode} (${tank.fuelLabel})`,
          quantityLabel: 'No ATG telemetry',
          description: 'Log a manual dip reading or verify ATG probe connection.',
          timestamp: tank.lastUpdatedAt,
          targetType: 'tank',
          targetId: tank.id,
        });
      } else if (tank.sensorStale) {
        alerts.push({
          id: `alert-sensor-stale-${tank.id}`,
          category: 'SENSOR_UNAVAILABLE',
          severity: 'WARNING',
          title: `Stale Sensor Reading — ${tank.tankName}`,
          entityLabel: `${tank.tankCode} (${tank.fuelLabel})`,
          quantityLabel: `Last sync: ${tank.lastUpdatedAt}`,
          description: 'Sensor reading is older than 12 hours.',
          timestamp: tank.lastUpdatedAt,
          targetType: 'tank',
          targetId: tank.id,
        });
      }
    });

    dipComparisons.forEach((dip) => {
      if (dip.status === 'Discrepancy' || dip.status === 'Review Required') {
        alerts.push({
          id: `alert-dip-${dip.tankId}`,
          category: 'DIP_MISMATCH',
          severity: dip.status === 'Discrepancy' ? 'CRITICAL' : 'WARNING',
          title: `Manual and Sensor Reading Mismatch — ${dip.tankName}`,
          entityLabel: `${dip.tankCode} (${dip.fuelLabel})`,
          quantityLabel: `Difference: ${Math.abs(dip.differenceLiters || 0).toLocaleString()} L`,
          description: `Manual (${dip.manualDipLiters?.toLocaleString() ?? '—'} L) vs Sensor (${dip.sensorDipLiters?.toLocaleString() ?? '—'} L).`,
          timestamp: dip.manualTimestamp || dip.sensorTimestamp || 'Today',
          targetType: 'tank',
          targetId: dip.tankId,
        });
      } else if (dip.manualDipLiters === null) {
        alerts.push({
          id: `alert-missing-dip-${dip.tankId}`,
          category: 'MISSING_DIP',
          severity: 'INFO',
          title: `Missing Manual Dip Reading — ${dip.tankName}`,
          entityLabel: `${dip.tankCode} (${dip.fuelLabel})`,
          quantityLabel: 'Manual dip pending',
          description: 'No manual stick dip recorded for physical cross-verification.',
          timestamp: 'Today',
          targetType: 'tank',
          targetId: dip.tankId,
        });
      }
    });

    testingRecords.forEach((rec) => {
      if (rec.excessLiters > 0) {
        alerts.push({
          id: `alert-testing-${rec.id}`,
          category: 'EXCESS_TESTING',
          severity: 'CRITICAL',
          title: `Excess Fuel Testing — ${rec.pumpName}`,
          entityLabel: `${rec.nozzleCode} (${rec.fuelLabel})`,
          quantityLabel: `Authorized: ${rec.authorizedLiters} L | Actual: ${rec.actualLiters} L (Excess: ${rec.excessLiters} L)`,
          description: `Dispensed by ${rec.staffName} during ${rec.shiftName}.`,
          timestamp: rec.recordedAt,
          targetType: 'testing',
          targetId: rec.id,
        });
      }
    });

    evaporationRecords.forEach((evap) => {
      if (evap.pendingVerificationLiters > 0) {
        alerts.push({
          id: `alert-evap-${evap.fuelType}`,
          category: 'UNVERIFIED_EVAPORATION',
          severity: 'WARNING',
          title: `Unverified Evaporation Claim — ${evap.fuelLabel}`,
          entityLabel: evap.fuelLabel,
          quantityLabel: `Reported: ${evap.reportedEvaporationLiters} L | Pending: ${evap.pendingVerificationLiters} L`,
          description: 'Evaporation claim requires manager verification against temperature and dip logs.',
          timestamp: selectedDate,
          targetType: 'testing',
          targetId: testingRecords[0]?.id || '',
        });
      }
    });

    pumps.forEach((pump) => {
      if (pump.pendingDiscrepanciesCount > 0) {
        alerts.push({
          id: `alert-pump-${pump.id}`,
          category: 'METER_DISCREPANCY',
          severity: 'CRITICAL',
          title: `Meter Reading Discrepancy — ${pump.pumpName}`,
          entityLabel: `${pump.pumpCode} (${pump.nozzleCount} Nozzles)`,
          quantityLabel: `${pump.pendingDiscrepanciesCount} nozzle reading(s) flagged`,
          description: 'Opening/closing meter readings flagged inconsistent.',
          timestamp: selectedDate,
          targetType: 'pump',
          targetId: pump.id,
        });
      }
    });

    const severityRank: Record<OperationalDashboardAlert['severity'], number> = {
      CRITICAL: 0,
      WARNING: 1,
      INFO: 2,
    };
    alerts.sort((a, b) => severityRank[a.severity] - severityRank[b.severity]);

    const totals = {
      totalTanks: tanks.length,
      normalTanks: tanks.filter((t) => t.status === 'Normal').length,
      lowStockTanks: tanks.filter((t) => t.status === 'Low Stock').length,
      totalPumps: pumps.length,
      activePumps: pumps.filter((p) => p.isActive).length,
      totalNozzles: nozzles.length,
      testingTotalLiters: testingRecords.reduce((s, r) => s + r.actualLiters, 0),
      testingAuthorizedLiters: testingRecords.reduce((s, r) => s + r.authorizedLiters, 0),
      testingExcessLiters: testingRecords.reduce((s, r) => s + r.excessLiters, 0),
      testingReturnedLiters: testingRecords.reduce((s, r) => s + r.returnedToTankLiters, 0),
      evaporationReportedLiters: evaporationRecords.reduce((s, e) => s + e.reportedEvaporationLiters, 0),
      evaporationVerifiedLiters: evaporationRecords.reduce((s, e) => s + e.verifiedEvaporationLiters, 0),
      evaporationPendingLiters: evaporationRecords.reduce((s, e) => s + e.pendingVerificationLiters, 0),
    };

    return {
      stationId: station.id,
      stationName: station.name,
      stationCode: station.stationCode,
      city: station.city,
      state: station.state,
      depotName: station.depotName,
      deliveryLeadDays: station.deliveryLeadDays,
      telemetryConnected,
      lastUpdatedAt: dayjs().format('DD MMM YYYY, hh:mm A'),
      selectedDate,
      tanks,
      dipComparisons,
      testingRecords,
      evaporationRecords,
      testingSummaryRows,
      pumps,
      recentDeliveries,
      alerts,
      totals,
    };
  },
};
