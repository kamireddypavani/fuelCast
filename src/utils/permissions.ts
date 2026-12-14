// src/utils/permissions.ts
import type { UserSession } from '../redux/slices/authSlice';

export function hasPermission(user: UserSession | null | undefined, permissionKey: string): boolean {
  if (!user) return false;
  if (user.role === 'ADMIN' || user.backendRole?.toUpperCase() === 'ADMIN') return true;
  return (user.permissions || []).some((p) => p.toUpperCase() === permissionKey.toUpperCase());
}

export function hasModule(user: UserSession | null | undefined, moduleKey: string): boolean {
  if (!user) return false;
  if (user.role === 'ADMIN') return true;
  const mods = user.modules || [];
  if (mods.length > 0) {
    return mods.some(
      (m) => m.moduleKey?.toUpperCase() === moduleKey.toUpperCase() && (m.isActive ?? m.active ?? true)
    );
  }
  // Fallback: inspect effective permissions prefixed with `<MODULE_KEY>:`
  const prefix = `${moduleKey.toUpperCase()}:`;
  return (user.permissions || []).some((p) => p.toUpperCase().startsWith(prefix));
}

export function canApproveCorrections(user: UserSession | null | undefined): boolean {
  if (!user) return false;
  if (user.role === 'ADMIN' || user.role === 'DEALER') return true;
  return hasPermission(user, 'READING_CORRECTION:APPROVE');
}

