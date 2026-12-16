// src/services/staffManagementService.ts
import dayjs from 'dayjs';
import { retailerService } from './retailerService';
import { shiftOperationsService } from './shiftOperationsService';
import { nozzleManagementService } from './nozzleManagementService';
import { calculateShiftDurationMinutes, formatTime12h, isOvernightShift } from '../utils/shiftCalculations';
import {
  checkDutyAssignmentConflicts,
  formatWhatsAppNumber,
  getInitials,
  parsePhoneParts,
} from '../utils/shiftTimeline';
import type {
  BackendShiftStatus,
  MeterReadingResponse,
  ShiftAssignmentResponse,
  ShiftConfigResponse,
  ShiftHandoverResponse,
  StaffProfileResponse,
} from '../types/api';
import type {
  DutyAssignmentFormPayload,
  DutyAssignmentItem,
  DutyStatus,
  OperationalVerificationStatus,
  ShiftConfigFormPayload,
  ShiftConfigurationItem,
  StaffActivityItem,
  StaffDirectoryItem,
  StaffFormPayload,
  StaffWorkspaceSnapshot,
} from '../types/staffManagement';

const PREFERRED_SHIFT_ID_KEY = 'fc_staff_preferred_shift_ids_v1';

function readPreferredShiftMap(): Record<string, string> {
  try {
    const raw = localStorage.getItem(PREFERRED_SHIFT_ID_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function writePreferredShiftId(staffId: string, shiftId: string): void {
  try {
    const map = readPreferredShiftMap();
    map[staffId] = shiftId;
    localStorage.setItem(PREFERRED_SHIFT_ID_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

function splitFullName(fullName: string): { firstName: string; lastName?: string } {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) {
    return { firstName: parts[0] || 'Staff' };
  }
  return {
    firstName: parts[0],
    lastName: parts.slice(1).join(' '),
  };
}

function mapAssignmentVerificationStatus(
  assignment: ShiftAssignmentResponse,
  readings: MeterReadingResponse[],
  handovers: ShiftHandoverResponse[]
): OperationalVerificationStatus {
  const linkedReadings = readings.filter((r) => r.shiftAssignmentId === assignment.id);
  const linkedHandovers = handovers.filter(
    (h) => h.outgoingShiftAssignmentId === assignment.id || h.incomingShiftAssignmentId === assignment.id
  );

  if (linkedHandovers.some((h) => h.status === 'DISCREPANCY') || linkedReadings.some((r) => r.flaggedInconsistent)) {
    return 'Under Review';
  }
  if (linkedHandovers.some((h) => h.status === 'PENDING')) {
    return 'Handover Pending';
  }
  if (assignment.status === 'COMPLETED') {
    return 'Completed';
  }
  if (assignment.status === 'ACTIVE') {
    if (linkedReadings.length === 0) return 'Opening Reading Pending';
    const allHaveOpening = linkedReadings.every((r) => r.openingTotalizerLiters != null);
    const anyMissingClosing = linkedReadings.some((r) => r.closingTotalizerLiters == null);
    if (!allHaveOpening) return 'Opening Verification Pending';
    if (anyMissingClosing) return 'In Progress';
    return 'Closing Reading Pending';
  }
  return 'Scheduled';
}

function deriveStaffDutyStatus(
  staff: StaffProfileResponse,
  todayAssignments: ShiftAssignmentResponse[],
  readings: MeterReadingResponse[],
  handovers: ShiftHandoverResponse[]
): {
  dutyStatus: DutyStatus;
  hasActiveOrPending: boolean;
  openingVerificationStatus: string;
  currentShiftStatusLabel: string;
  handoverStatusLabel: string;
} {
  const myToday = todayAssignments.filter(
    (a) => a.staffProfileId === staff.id && a.status !== 'CANCELLED'
  );
  const activeAssign = myToday.find((a) => a.status === 'ACTIVE');
  const scheduledAssign = myToday.find((a) => a.status === 'SCHEDULED');

  const pendingHandover = handovers.find(
    (h) =>
      (h.outgoingStaffProfileId === staff.id || h.incomingStaffProfileId === staff.id) &&
      (h.status === 'PENDING' || h.status === 'DISCREPANCY')
  );

  const activeReadings = activeAssign
    ? readings.filter((r) => r.shiftAssignmentId === activeAssign.id)
    : [];

  let dutyStatus: DutyStatus = 'Off Duty';
  if (pendingHandover) {
    dutyStatus = 'Handover Pending';
  } else if (activeAssign) {
    const hasOpening = activeReadings.some((r) => r.openingTotalizerLiters != null);
    dutyStatus = hasOpening ? 'On Duty' : 'Opening Verification Pending';
  } else if (scheduledAssign) {
    dutyStatus = 'Scheduled';
  }

  const openingVerificationStatus = !activeAssign
    ? scheduledAssign
      ? 'Awaiting Shift Start'
      : 'No Active Shift'
    : activeReadings.some((r) => r.openingTotalizerLiters != null)
      ? activeReadings.some((r) => r.flaggedInconsistent)
        ? 'Discrepancy Flagged'
        : 'Verified'
      : 'Pending Opening Verification';

  const currentShiftStatusLabel = activeAssign
    ? 'In Progress'
    : scheduledAssign
      ? 'Scheduled'
      : myToday.some((a) => a.status === 'COMPLETED')
        ? 'Completed Today'
        : 'Off Duty';

  const handoverStatusLabel = pendingHandover
    ? pendingHandover.status === 'DISCREPANCY'
      ? 'Discrepancy Reported'
      : 'Handover Pending'
    : 'Clear';

  return {
    dutyStatus,
    hasActiveOrPending: Boolean(activeAssign || pendingHandover),
    openingVerificationStatus,
    currentShiftStatusLabel,
    handoverStatusLabel,
  };
}

function buildStaffActivities(
  staff: StaffProfileResponse,
  assignments: ShiftAssignmentResponse[],
  readings: MeterReadingResponse[],
  handovers: ShiftHandoverResponse[]
): StaffActivityItem[] {
  const items: StaffActivityItem[] = [];

  assignments
    .filter((a) => a.staffProfileId === staff.id)
    .forEach((a) => {
      if (a.actualStartAt) {
        items.push({
          id: `act-start-${a.id}`,
          timestamp: dayjs(a.actualStartAt).format('DD MMM, hh:mm A'),
          title: `Shift started — ${a.shiftName}`,
          description: a.dispensingPointName ? `Nozzle: ${a.dispensingPointName}` : 'Station shift duty',
          statusColor: 'blue',
        });
      }
      if (a.actualEndAt) {
        items.push({
          id: `act-end-${a.id}`,
          timestamp: dayjs(a.actualEndAt).format('DD MMM, hh:mm A'),
          title: `Shift completed — ${a.shiftName}`,
          description: a.dispensingPointName ? `Nozzle: ${a.dispensingPointName}` : 'Station shift duty',
          statusColor: 'green',
        });
      }
    });

  readings
    .filter((r) => r.submittedByUserId === staff.userId)
    .forEach((r) => {
      if (r.openingCapturedAt) {
        items.push({
          id: `act-open-${r.id}`,
          timestamp: dayjs(r.openingCapturedAt).format('DD MMM, hh:mm A'),
          title: `Opening meter reading submitted (${Number(r.openingTotalizerLiters || 0).toLocaleString()} L)`,
          description: `${r.dispensingPointName || 'Nozzle'}${r.openingOcrValue != null ? ' • OCR verified' : ''}`,
          statusColor: r.flaggedInconsistent ? 'red' : 'green',
        });
      }
      if (r.closingCapturedAt) {
        items.push({
          id: `act-close-${r.id}`,
          timestamp: dayjs(r.closingCapturedAt).format('DD MMM, hh:mm A'),
          title: `Closing meter reading submitted (${Number(r.closingTotalizerLiters || 0).toLocaleString()} L)`,
          description: `${r.dispensingPointName || 'Nozzle'}${r.consumedLiters != null ? ` • Dispensed: ${r.consumedLiters} L` : ''}`,
          statusColor: r.flaggedInconsistent ? 'red' : 'green',
        });
      }
    });

  handovers
    .filter((h) => h.outgoingStaffProfileId === staff.id || h.incomingStaffProfileId === staff.id)
    .forEach((h) => {
      if (h.completedAt) {
        items.push({
          id: `act-ho-done-${h.id}`,
          timestamp: dayjs(h.completedAt).format('DD MMM, hh:mm A'),
          title: `Shift handover completed — ${h.dispensingPointCode}`,
          description: `${h.outgoingShiftName} → ${h.incomingShiftName}`,
          statusColor: 'green',
        });
      } else if (h.status === 'DISCREPANCY') {
        items.push({
          id: `act-ho-disc-${h.id}`,
          timestamp: dayjs(h.discrepancyRaisedAt || h.createdAt).format('DD MMM, hh:mm A'),
          title: `Handover discrepancy flagged — ${h.dispensingPointCode}`,
          description: h.discrepancyReason || 'Reading mismatch reported',
          statusColor: 'red',
        });
      }
    });

  return items.slice(0, 12);
}

export const staffManagementService = {
  async getStationShiftsOnly(stationId: string): Promise<ShiftConfigurationItem[]> {
    const raw = await retailerService.getShiftConfigs(stationId);
    const merged = shiftOperationsService.mergeShiftConfigs(raw);
    return merged.map((cfg) => ({
      id: cfg.id,
      stationId: cfg.stationId,
      name: cfg.name,
      shiftType: cfg.shiftType,
      startTime: cfg.startTime,
      endTime: cfg.endTime,
      durationMinutes: calculateShiftDurationMinutes(cfg.startTime, cfg.endTime),
      isOvernight: isOvernightShift(cfg.startTime, cfg.endTime) || Boolean(cfg.isOvernight ?? cfg.overnight),
      isActive: cfg.isActive ?? cfg.active ?? true,
      preferredStaffCount: 0,
    }));
  },

  async loadWorkspace(stationId: string, rosterDate: string): Promise<StaffWorkspaceSnapshot> {
    const todayStr = dayjs().format('YYYY-MM-DD');
    const [
      stations,
      rawStaff,
      rawConfigs,
      rosterAssignments,
      todayAssignments,
      readings,
      handovers,
      nozzleWorkspace,
    ] = await Promise.all([
      retailerService.getStations(),
      retailerService.getStaffList({ stationId }),
      retailerService.getShiftConfigs(stationId),
      retailerService.getShiftAssignments(stationId, rosterDate),
      rosterDate === todayStr
        ? Promise.resolve([] as ShiftAssignmentResponse[])
        : retailerService.getShiftAssignments(stationId, todayStr),
      retailerService.getStationReadings(stationId).catch(() => [] as MeterReadingResponse[]),
      retailerService.getStationHandovers(stationId).catch(() => [] as ShiftHandoverResponse[]),
      nozzleManagementService.loadStationWorkspace(stationId),
    ]);

    const station = stations.find((s) => s.id === stationId) || stations[0];
    const effectiveTodayAssignments = rosterDate === todayStr ? rosterAssignments : todayAssignments;
    const mergedConfigs = shiftOperationsService.mergeShiftConfigs(rawConfigs);
    const preferredShiftMap = readPreferredShiftMap();

    const shifts: ShiftConfigurationItem[] = mergedConfigs.map((cfg: ShiftConfigResponse) => {
      const prefCount = rawStaff.filter((st) => {
        const storedId = preferredShiftMap[st.id];
        if (storedId) return storedId === cfg.id;
        return st.preferredShiftType === cfg.shiftType;
      }).length;

      return {
        id: cfg.id,
        stationId: cfg.stationId,
        name: cfg.name,
        shiftType: cfg.shiftType,
        startTime: cfg.startTime,
        endTime: cfg.endTime,
        durationMinutes: calculateShiftDurationMinutes(cfg.startTime, cfg.endTime),
        isOvernight: isOvernightShift(cfg.startTime, cfg.endTime) || Boolean(cfg.isOvernight ?? cfg.overnight),
        isActive: cfg.isActive ?? cfg.active ?? true,
        preferredStaffCount: prefCount,
      };
    });

    const shiftById = new Map(shifts.map((s) => [s.id, s]));
    const nozzles = nozzleWorkspace?.nozzles || [];
    const pumps = nozzleWorkspace?.pumps || [];
    const nozzleById = new Map(nozzles.map((n) => [n.id, n]));

    const staffItems: StaffDirectoryItem[] = rawStaff.map((st) => {
      const storedShiftId = preferredShiftMap[st.id];
      const matchedShift =
        (storedShiftId && shiftById.get(storedShiftId)) ||
        shifts.find((s) => s.shiftType === st.preferredShiftType && s.isActive) ||
        shifts.find((s) => s.shiftType === st.preferredShiftType);

      const { countryCode, phone } = parsePhoneParts(st.phoneNumber);
      const dutyMeta = deriveStaffDutyStatus(st, effectiveTodayAssignments, readings, handovers);

      const activeOrScheduledToday = effectiveTodayAssignments.filter(
        (a) => a.staffProfileId === st.id && (a.status === 'ACTIVE' || a.status === 'SCHEDULED')
      );

      const pumpSet = new Set<string>();
      const nozzleLabels: string[] = [];
      activeOrScheduledToday.forEach((a) => {
        if (a.dispensingPointId) {
          const n = nozzleById.get(a.dispensingPointId);
          if (n) {
            pumpSet.add(n.pumpName);
            nozzleLabels.push(`${n.pointCode} (${n.fuelLabel})`);
          } else if (a.dispensingPointName) {
            nozzleLabels.push(a.dispensingPointName);
          }
        }
      });

      const primaryAssign = activeOrScheduledToday.find((a) => a.status === 'ACTIVE') || activeOrScheduledToday[0];
      const primaryShift = primaryAssign ? shiftById.get(primaryAssign.shiftConfigId) : undefined;

      return {
        id: st.id,
        userId: st.userId,
        stationId: st.stationId,
        stationName: st.stationName || station?.name || '',
        employeeCode: st.employeeCode,
        fullName: st.fullName,
        firstName: st.firstName,
        lastName: st.lastName,
        countryCode,
        phoneNumber: phone,
        formattedWhatsApp: phone ? formatWhatsAppNumber(countryCode, phone) : 'Not provided',
        preferredShiftType: st.preferredShiftType,
        preferredShiftId: matchedShift?.id,
        preferredShiftName: matchedShift?.name || st.preferredShiftType,
        preferredShiftTimings: matchedShift
          ? `${formatTime12h(matchedShift.startTime)} – ${formatTime12h(matchedShift.endTime)}`
          : 'Not configured',
        isActive: st.isActive ?? st.active ?? true,
        dutyStatus: dutyMeta.dutyStatus,
        hasActiveShiftOrPendingHandover: dutyMeta.hasActiveOrPending,
        currentPumpNames: Array.from(pumpSet),
        currentNozzleLabels: nozzleLabels,
        todayShiftName: primaryAssign?.shiftName,
        todayShiftTimings: primaryShift
          ? `${formatTime12h(primaryShift.startTime)} – ${formatTime12h(primaryShift.endTime)}`
          : primaryAssign
            ? `${dayjs(primaryAssign.scheduledStartAt).format('hh:mm A')} – ${dayjs(primaryAssign.scheduledEndAt).format('hh:mm A')}`
            : undefined,
        openingVerificationStatus: dutyMeta.openingVerificationStatus,
        currentShiftStatusLabel: dutyMeta.currentShiftStatusLabel,
        handoverStatusLabel: dutyMeta.handoverStatusLabel,
        activities: buildStaffActivities(st, effectiveTodayAssignments, readings, handovers),
      };
    });

    const staffById = new Map(staffItems.map((s) => [s.id, s]));

    const mappedAssignments: DutyAssignmentItem[] = rosterAssignments
      .filter((a) => a.status !== 'CANCELLED')
      .map((a) => {
        const cfg = shiftById.get(a.shiftConfigId);
        const st = staffById.get(a.staffProfileId);
        const nozzle = a.dispensingPointId ? nozzleById.get(a.dispensingPointId) : undefined;
        const defaultPump = pumps[0];

        return {
          id: a.id,
          stationId: a.stationId,
          shiftDate: a.shiftDate,
          shiftConfigId: a.shiftConfigId,
          shiftName: cfg?.name || a.shiftName,
          shiftType: cfg?.shiftType || a.shiftType,
          shiftTimings: cfg
            ? `${formatTime12h(cfg.startTime)} – ${formatTime12h(cfg.endTime)}`
            : `${dayjs(a.scheduledStartAt).format('hh:mm A')} – ${dayjs(a.scheduledEndAt).format('hh:mm A')}`,
          isOvernight: cfg?.isOvernight ?? Boolean(a.isOvernight ?? a.overnight),
          staffProfileId: a.staffProfileId,
          staffName: st?.fullName || a.staffName,
          staffInitials: getInitials(st?.fullName || a.staffName),
          staffActive: st?.isActive ?? true,
          pumpId: nozzle?.pumpId || defaultPump?.id || 'station-pump',
          pumpName: nozzle?.pumpName || defaultPump?.pumpName || 'Station-wide',
          pumpCode: nozzle?.pumpCode || defaultPump?.pumpCode || 'STN',
          dispensingPointId: a.dispensingPointId,
          nozzleCode: nozzle?.pointCode,
          nozzleName: nozzle?.name || a.dispensingPointName,
          fuelType: nozzle?.fuelType,
          fuelLabel: nozzle?.fuelLabel,
          backendStatus: a.status,
          operationalStatus: mapAssignmentVerificationStatus(a, readings, handovers),
          hasConflict: false,
          notes: a.notes,
          scheduledStartAt: a.scheduledStartAt,
          scheduledEndAt: a.scheduledEndAt,
        };
      });

    // Annotate any existing schedule conflicts from backend data
    mappedAssignments.forEach((item) => {
      const cfg = shiftById.get(item.shiftConfigId);
      if (!cfg) return;
      const { staffConflicts, nozzleConflicts } = checkDutyAssignmentConflicts({
        shiftDate: item.shiftDate,
        shiftConfig: cfg,
        staffProfileId: item.staffProfileId,
        nozzleIds: item.dispensingPointId ? [item.dispensingPointId] : [],
        existingAssignments: mappedAssignments,
        shiftConfigs: shifts,
        excludeAssignmentId: item.id,
      });
      if (staffConflicts.length > 0 || nozzleConflicts.length > 0) {
        item.hasConflict = true;
        item.conflictMessage =
          nozzleConflicts.length > 0
            ? `Nozzle ${item.nozzleCode || ''} double-assigned`
            : `${item.staffName} assigned to overlapping shift`;
      }
    });

    return {
      stationId: station?.id || stationId,
      stationName: station?.name || '',
      staff: staffItems,
      shifts,
      pumps,
      nozzles,
      assignments: mappedAssignments,
    };
  },

  async onboardStaff(payload: StaffFormPayload, existingStaff: StaffDirectoryItem[]): Promise<void> {
    const cleanDigits = payload.phoneNumber.replace(/\D/g, '');
    if (cleanDigits.length < 7 || cleanDigits.length > 15) {
      throw new Error('Enter a valid WhatsApp phone number (7 to 15 digits).');
    }
    const duplicatePhone = existingStaff.some(
      (s) => s.phoneNumber === cleanDigits && s.countryCode === payload.countryCode
    );
    if (duplicatePhone) {
      throw new Error('A staff member with this WhatsApp number is already onboarded.');
    }

    const { firstName, lastName } = splitFullName(payload.fullName);
    const formattedPhone = `${payload.countryCode} ${cleanDigits}`;
    const generatedLogin = `staff.${cleanDigits}@fuelcast.local`;

    const created = await retailerService.onboardStaff({
      stationId: payload.stationId,
      firstName,
      lastName,
      email: generatedLogin,
      phoneNumber: formattedPhone,
      designation: 'Pump Attendant',
      preferredShiftType: payload.preferredShiftType,
      sendActivationEmail: false,
    });

    writePreferredShiftId(created.id, payload.preferredShiftId);
  },

  async updateStaff(
    staff: StaffDirectoryItem,
    payload: StaffFormPayload,
    existingStaff: StaffDirectoryItem[]
  ): Promise<void> {
    const cleanDigits = payload.phoneNumber.replace(/\D/g, '');
    if (cleanDigits.length < 7 || cleanDigits.length > 15) {
      throw new Error('Enter a valid WhatsApp phone number.');
    }
    const duplicatePhone = existingStaff.some(
      (s) => s.id !== staff.id && s.phoneNumber === cleanDigits && s.countryCode === payload.countryCode
    );
    if (duplicatePhone) {
      throw new Error('Another staff member already uses this WhatsApp number.');
    }

    if (staff.stationId !== payload.stationId && staff.hasActiveShiftOrPendingHandover) {
      throw new Error('Cannot transfer station while staff has an active shift or incomplete handover.');
    }

    const { firstName, lastName } = splitFullName(payload.fullName);
    await retailerService.updateStaff(staff.id, {
      stationId: payload.stationId,
      firstName,
      lastName,
      phoneNumber: `${payload.countryCode} ${cleanDigits}`,
      preferredShiftType: payload.preferredShiftType,
    });

    writePreferredShiftId(staff.id, payload.preferredShiftId);
  },

  async toggleStaffStatus(staff: StaffDirectoryItem, nextActive: boolean): Promise<void> {
    if (!nextActive && staff.hasActiveShiftOrPendingHandover) {
      throw new Error(
        `Cannot deactivate ${staff.fullName} while they have an ongoing shift or incomplete handover.`
      );
    }
    await retailerService.updateStaffStatus(staff.id, nextActive);
  },

  async saveShiftConfig(
    stationId: string,
    payload: ShiftConfigFormPayload,
    existingShifts: ShiftConfigurationItem[],
    editingShift: ShiftConfigurationItem | null
  ): Promise<{ persistedActive: boolean }> {
    const nameNorm = payload.name.trim().toLowerCase();
    const duplicateName = existingShifts.some(
      (s) => s.id !== editingShift?.id && s.name.trim().toLowerCase() === nameNorm
    );
    if (duplicateName) {
      throw new Error(`Shift name "${payload.name}" already exists for this station.`);
    }

    if (payload.startTime === payload.endTime) {
      throw new Error('Start time and end time cannot be identical (zero-duration shift).');
    }

    let persistedActive = true;

    if (editingShift) {
      const updated = await retailerService.updateShiftConfig(stationId, editingShift.id, {
        name: payload.name.trim(),
        shiftType: payload.shiftType,
        startTime: payload.startTime,
        endTime: payload.endTime,
      });
      if (payload.isActive !== editingShift.isActive) {
        const res = await shiftOperationsService.toggleShiftConfigStatus(stationId, updated, payload.isActive);
        persistedActive = res.persistedToBackend;
      }
    } else {
      const created = await retailerService.createShiftConfig(stationId, {
        name: payload.name.trim(),
        shiftType: payload.shiftType,
        startTime: payload.startTime,
        endTime: payload.endTime,
      });
      if (!payload.isActive) {
        const res = await shiftOperationsService.toggleShiftConfigStatus(stationId, created, false);
        persistedActive = res.persistedToBackend;
      }
    }

    return { persistedActive };
  },

  async toggleShiftActive(
    stationId: string,
    shift: ShiftConfigurationItem,
    nextActive: boolean
  ): Promise<{ persistedToBackend: boolean }> {
    return shiftOperationsService.toggleShiftConfigStatus(
      stationId,
      {
        id: shift.id,
        stationId: shift.stationId,
        name: shift.name,
        shiftType: shift.shiftType,
        startTime: shift.startTime,
        endTime: shift.endTime,
        isActive: shift.isActive,
      },
      nextActive
    );
  },

  async saveDutyAssignment(
    stationId: string,
    payload: DutyAssignmentFormPayload,
    snapshot: StaffWorkspaceSnapshot,
    editingAssignment: DutyAssignmentItem | null
  ): Promise<void> {
    const shiftConfig = snapshot.shifts.find((s) => s.id === payload.shiftConfigId);
    if (!shiftConfig || !shiftConfig.isActive) {
      throw new Error('Please select an active shift configuration.');
    }

    const staff = snapshot.staff.find((s) => s.id === payload.staffProfileId);
    if (!staff || !staff.isActive) {
      throw new Error('Inactive staff cannot be assigned to shifts.');
    }

    const selectedPumps = snapshot.pumps.filter((p) => payload.pumpIds.includes(p.id));
    if (selectedPumps.length === 0 || selectedPumps.some((p) => !p.isActive)) {
      throw new Error('Selected pump(s) must be active.');
    }

    if (payload.nozzleIds.length === 0) {
      throw new Error('Select at least one active nozzle for this duty assignment.');
    }

    const activePumpNozzles = selectedPumps.flatMap((p) => p.nozzles);
    if (!payload.nozzleIds.every((id) => activePumpNozzles.some((n) => n.id === id && n.isActive))) {
      throw new Error('Only active nozzles belonging to the selected active pump(s) can be assigned.');
    }

    // Fetch target date assignments if different from loaded date
    const existingRaw = await retailerService.getShiftAssignments(stationId, payload.shiftDate);
    const existingOnDate: DutyAssignmentItem[] = existingRaw
      .filter((a) => a.status !== 'CANCELLED')
      .map((a) => ({
        id: a.id,
        stationId: a.stationId,
        shiftDate: a.shiftDate,
        shiftConfigId: a.shiftConfigId,
        shiftName: a.shiftName,
        shiftType: a.shiftType,
        shiftTimings: '',
        isOvernight: Boolean(a.isOvernight ?? a.overnight),
        staffProfileId: a.staffProfileId,
        staffName: a.staffName,
        staffInitials: getInitials(a.staffName),
        staffActive: true,
        pumpId: payload.pumpIds[0] || 'pump',
        pumpName: '',
        pumpCode: '',
        dispensingPointId: a.dispensingPointId,
        backendStatus: a.status,
        operationalStatus: 'Scheduled',
        hasConflict: false,
        scheduledStartAt: a.scheduledStartAt,
        scheduledEndAt: a.scheduledEndAt,
      }));

    const { staffConflicts, nozzleConflicts } = checkDutyAssignmentConflicts({
      shiftDate: payload.shiftDate,
      shiftConfig,
      staffProfileId: payload.staffProfileId,
      nozzleIds: payload.nozzleIds,
      existingAssignments: existingOnDate,
      shiftConfigs: snapshot.shifts,
      excludeAssignmentId: editingAssignment?.id,
    });

    if (staffConflicts.length > 0) {
      throw new Error(
        `${staff.fullName} already has an overlapping assignment (${staffConflicts[0].shiftName}) on ${payload.shiftDate}.`
      );
    }
    if (nozzleConflicts.length > 0) {
      throw new Error(
        `Selected nozzle is already assigned to ${nozzleConflicts[0].staffName} during overlapping shift timings.`
      );
    }

    if (editingAssignment) {
      if (editingAssignment.backendStatus === 'COMPLETED') {
        throw new Error('Completed shift assignments cannot be modified.');
      }
      if (editingAssignment.backendStatus === 'ACTIVE') {
        throw new Error('Ongoing shift assignments cannot be reassigned here.');
      }
      await retailerService.updateShiftStatus(editingAssignment.id, 'CANCELLED');
    }

    await Promise.all(
      payload.nozzleIds.map((nozzleId) =>
        retailerService.createShiftAssignment({
          stationId,
          shiftConfigId: payload.shiftConfigId,
          staffProfileId: payload.staffProfileId,
          dispensingPointId: nozzleId,
          shiftDate: payload.shiftDate,
          notes: payload.notes,
        })
      )
    );
  },

  async cancelDutyAssignment(assignment: DutyAssignmentItem): Promise<void> {
    if (assignment.backendStatus === 'COMPLETED') {
      throw new Error('Completed shift assignments cannot be modified.');
    }
    if (assignment.backendStatus === 'ACTIVE') {
      throw new Error('Ongoing shift assignments cannot be cancelled.');
    }
    await retailerService.updateShiftStatus(assignment.id, 'CANCELLED' as BackendShiftStatus);
  },
};
