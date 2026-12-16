// src/utils/fuelColors.ts
import type { BackendFuelType } from '../types/api';

export function getFuelAccentColor(fuelType: BackendFuelType): string {
  switch (fuelType) {
    case 'PETROL':
      return '#16a34a';
    case 'POWER_PETROL':
      return '#7c3aed';
    case 'DEF':
      return '#0891b2';
    case 'DIESEL':
    default:
      return '#2563eb';
  }
}
