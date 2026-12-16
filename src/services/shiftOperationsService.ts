// src/services/shiftOperationsService.ts
// Supplementary service layer for Shift Management capabilities not yet exposed by backend endpoints.
// All mock/local-persisted data is isolated here so it can be replaced seamlessly with backend API calls.

import { retailerService, type ShiftConfigPayload } from './retailerService';
import { staffService } from './staffService';
import type {
  BackendFuelType,
  FuelTankResponse,
  ShiftConfigResponse,
} from '../types/api';
import type {
  FuelPriceConfig,
  HandoverExtendedRecord,
  ShiftPaymentCollection,
  TankConfigExtension,
} from '../types/shift';

const STORAGE_KEYS = {
  SHIFT_ACTIVE_OVERRIDES: 'fc_shift_active_overrides_v1',
  TANK_EXTENSIONS: 'fc_tank_extensions_v1',
  FUEL_PRICES: 'fc_station_fuel_prices_v1',
  PAYMENT_COLLECTIONS: 'fc_shift_payment_collections_v1',
  HANDOVER_DETAILS: 'fc_handover_extended_details_v1',
};

const DEFAULT_FUEL_PRICES: FuelPriceConfig[] = [
  { fuelType: 'PETROL', label: 'Petrol (MS)', pricePerLiter: 104.2 },
  { fuelType: 'POWER_PETROL', label: 'XP95 / Speed Petrol', pricePerLiter: 111.5 },
  { fuelType: 'DIESEL', label: 'Diesel (HSD)', pricePerLiter: 92.4 },
  { fuelType: 'DEF', label: 'DEF (AdBlue)', pricePerLiter: 58.0 },
];

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export interface ExtendedShiftConfigPayload extends ShiftConfigPayload {
  isActive?: boolean;
}

export const shiftOperationsService = {
  // --- 1. Shift Config Active/Inactive State ---
  mergeShiftConfigs(configs: ShiftConfigResponse[]): ShiftConfigResponse[] {
    const overrides = readJson<Record<string, boolean>>(STORAGE_KEYS.SHIFT_ACTIVE_OVERRIDES, {});
    return configs.map((cfg) => {
      if (overrides[cfg.id] !== undefined) {
        return { ...cfg, isActive: overrides[cfg.id], active: overrides[cfg.id] };
      }
      return cfg;
    });
  },

  async toggleShiftConfigStatus(
    stationId: string,
    config: ShiftConfigResponse,
    nextActive: boolean
  ): Promise<{ persistedToBackend: boolean }> {
    const overrides = readJson<Record<string, boolean>>(STORAGE_KEYS.SHIFT_ACTIVE_OVERRIDES, {});
    try {
      const updated = await retailerService.updateShiftConfig(stationId, config.id, {
        name: config.name,
        shiftType: config.shiftType,
        startTime: config.startTime,
        endTime: config.endTime,
        isActive: nextActive,
      } as Partial<ShiftConfigPayload>);

      const backendHonored = (updated.isActive ?? updated.active) === nextActive;
      if (backendHonored) {
        delete overrides[config.id];
        writeJson(STORAGE_KEYS.SHIFT_ACTIVE_OVERRIDES, overrides);
        return { persistedToBackend: true };
      }
    } catch {
      // Fallback to local override below when backend DTO does not expose active toggle
    }

    overrides[config.id] = nextActive;
    writeJson(STORAGE_KEYS.SHIFT_ACTIVE_OVERRIDES, overrides);
    return { persistedToBackend: false };
  },

  // --- 2. Storage Tank Extensions (Reorder Threshold, Status, Custom Tanks) ---
  getStationTankConfigs(stationId: string, backendTanks: FuelTankResponse[]): TankConfigExtension[] {
    const allStored = readJson<Record<string, TankConfigExtension[]>>(STORAGE_KEYS.TANK_EXTENSIONS, {});
    const stationStored = allStored[stationId] || [];
    const storedMap = new Map(stationStored.map((t) => [t.tankId, t]));

    const merged: TankConfigExtension[] = backendTanks.map((bt) => {
      const ext = storedMap.get(bt.id);
      const minOp = ext?.minOperationalLiters ?? Number(bt.minSafeBufferLiters || 0);
      const defaultReorder = Math.min(
        Number(bt.capacityLiters || 0),
        Math.round(Math.max(minOp * 1.5, Number(bt.capacityLiters || 0) * 0.25))
      );
      return {
        tankId: bt.id,
        stationId,
        tankName: ext?.tankName ?? bt.tankName,
        fuelType: ext?.fuelType ?? bt.fuelType,
        capacityLiters: ext?.capacityLiters ?? Number(bt.capacityLiters || 0),
        currentVolumeLiters: Number(bt.currentVolumeLiters || 0),
        minOperationalLiters: minOp,
        reorderThresholdLiters: ext?.reorderThresholdLiters ?? defaultReorder,
        isActive: ext?.isActive ?? true,
        isLocalOnly: false,
        updatedAt: ext?.updatedAt ?? bt.lastDipSyncAt,
      };
    });

    // Include locally configured tanks not yet created via station creation
    const backendIds = new Set(backendTanks.map((b) => b.id));
    stationStored.forEach((ext) => {
      if (!backendIds.has(ext.tankId)) {
        merged.push({ ...ext, isLocalOnly: true });
      }
    });

    return merged;
  },

  saveTankExtension(stationId: string, config: TankConfigExtension): void {
    const allStored = readJson<Record<string, TankConfigExtension[]>>(STORAGE_KEYS.TANK_EXTENSIONS, {});
    const list = allStored[stationId] || [];
    const idx = list.findIndex((t) => t.tankId === config.tankId);
    const updatedItem: TankConfigExtension = {
      ...config,
      stationId,
      updatedAt: new Date().toISOString(),
    };
    if (idx >= 0) {
      list[idx] = updatedItem;
    } else {
      list.push(updatedItem);
    }
    allStored[stationId] = list;
    writeJson(STORAGE_KEYS.TANK_EXTENSIONS, allStored);
  },

  // --- 3. Fuel Prices ---
  getFuelPrices(stationId: string): FuelPriceConfig[] {
    const stored = readJson<Record<string, FuelPriceConfig[]>>(STORAGE_KEYS.FUEL_PRICES, {});
    const list = stored[stationId];
    if (!list || list.length === 0) {
      return DEFAULT_FUEL_PRICES.map((item) => ({ ...item }));
    }
    const byType = new Map(list.map((p) => [p.fuelType, p]));
    return DEFAULT_FUEL_PRICES.map((def) => byType.get(def.fuelType) || { ...def });
  },

  getFuelPriceMap(stationId: string): Record<BackendFuelType, number> {
    const prices = this.getFuelPrices(stationId);
    return prices.reduce(
      (acc, p) => {
        acc[p.fuelType] = p.pricePerLiter;
        return acc;
      },
      {
        PETROL: 104.2,
        POWER_PETROL: 111.5,
        DIESEL: 92.4,
        DEF: 58.0,
      } as Record<BackendFuelType, number>
    );
  },

  saveFuelPrices(stationId: string, prices: FuelPriceConfig[]): FuelPriceConfig[] {
    const stored = readJson<Record<string, FuelPriceConfig[]>>(STORAGE_KEYS.FUEL_PRICES, {});
    const now = new Date().toISOString();
    const normalized = prices.map((p) => ({ ...p, updatedAt: now }));
    stored[stationId] = normalized;
    writeJson(STORAGE_KEYS.FUEL_PRICES, stored);
    return normalized;
  },

  // --- 4. Payment Collection ---
  getPaymentCollections(stationId?: string, businessDate?: string): ShiftPaymentCollection[] {
    const all = readJson<ShiftPaymentCollection[]>(STORAGE_KEYS.PAYMENT_COLLECTIONS, []);
    return all.filter((item) => {
      if (stationId && item.stationId !== stationId) return false;
      if (businessDate && item.businessDate !== businessDate) return false;
      return true;
    });
  },

  getPaymentForShift(shiftAssignmentId: string): ShiftPaymentCollection | undefined {
    const all = readJson<ShiftPaymentCollection[]>(STORAGE_KEYS.PAYMENT_COLLECTIONS, []);
    return all.find((item) => item.shiftAssignmentId === shiftAssignmentId);
  },

  savePaymentCollection(
    record: Omit<ShiftPaymentCollection, 'id' | 'submittedAt' | 'persistedToBackend'>
  ): ShiftPaymentCollection {
    const all = readJson<ShiftPaymentCollection[]>(STORAGE_KEYS.PAYMENT_COLLECTIONS, []);
    const saved: ShiftPaymentCollection = {
      ...record,
      id: `pay-${record.shiftAssignmentId}`,
      submittedAt: new Date().toISOString(),
      persistedToBackend: false,
    };
    const idx = all.findIndex((p) => p.shiftAssignmentId === record.shiftAssignmentId);
    if (idx >= 0) {
      all[idx] = saved;
    } else {
      all.unshift(saved);
    }
    writeJson(STORAGE_KEYS.PAYMENT_COLLECTIONS, all);
    void staffService
      .submitShiftPayment(record.shiftAssignmentId, {
        cashAmount: record.cashAmount,
        upiAmount: record.upiAmount,
        cardAmount: record.cardAmount,
        expectedSalesAmount: record.expectedSalesAmount,
        remarks: record.remarks,
      })
      .catch(() => undefined);
    return saved;
  },

  // --- 5. Extended Handover Metadata (Payment breakdown, remarks, incoming verification) ---
  getHandoverDetailsMap(stationId?: string): Record<string, HandoverExtendedRecord> {
    const all = readJson<Record<string, HandoverExtendedRecord>>(STORAGE_KEYS.HANDOVER_DETAILS, {});
    if (!stationId) return all;
    const filtered: Record<string, HandoverExtendedRecord> = {};
    Object.entries(all).forEach(([id, val]) => {
      if (!val.stationId || val.stationId === stationId) {
        filtered[id] = val;
      }
    });
    return filtered;
  },

  saveHandoverDetails(handoverId: string, details: Omit<HandoverExtendedRecord, 'handoverId' | 'updatedAt'>): HandoverExtendedRecord {
    const all = readJson<Record<string, HandoverExtendedRecord>>(STORAGE_KEYS.HANDOVER_DETAILS, {});
    const existing = all[handoverId] || ({ handoverId } as HandoverExtendedRecord);
    const merged: HandoverExtendedRecord = {
      ...existing,
      ...details,
      handoverId,
      updatedAt: new Date().toISOString(),
    };
    all[handoverId] = merged;
    writeJson(STORAGE_KEYS.HANDOVER_DETAILS, all);
    return merged;
  },
};
