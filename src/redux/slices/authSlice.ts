// src/redux/slices/authSlice.ts
import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import {
  clearAuthStorage,
  getAccessToken,
  USER_SESSION_KEY,
} from '../../services/apiClient';
import { mapBackendRole } from '../../services/mappers';
import type { JwtResponse, ModuleResponse, UserResponse } from '../../types/api';

export type UserRole = 'ADMIN' | 'DISTRIBUTOR' | 'DEALER' | 'STAFF';

export interface UserSession {
  id: string;
  name: string;
  email: string;
  title: string;
  role: UserRole;
  backendRole?: string;
  tenantId?: string;
  distributorId?: string | null;
  retailerId?: string | null;
  assignedStationId?: string | null;
  isBunkManager?: boolean;
  tenantName?: string;
  stationName?: string;
  pumpId?: string;
  modules?: ModuleResponse[];
  permissions?: string[];
}

export const PRESET_USERS: Record<UserRole, UserSession> = {
  ADMIN: {
    id: 'usr-admin-1',
    name: 'Aditya Reddy',
    email: 'aditya.reddy@fuelcast.in',
    title: 'Platform Super Admin',
    role: 'ADMIN',
    backendRole: 'ADMIN',
    tenantName: 'FuelCast SaaS Global',
  },
  DISTRIBUTOR: {
    id: 'usr-dist-1',
    name: 'Anil Varma',
    email: 'anil.varma@krishnapetroleum.in',
    title: 'Regional Distributor',
    role: 'DISTRIBUTOR',
    backendRole: 'DISTRIBUTOR',
    tenantName: 'Krishna Petroleum Logistics',
  },
  DEALER: {
    id: 'usr-dealer-1',
    name: 'Ramesh Sharma',
    email: 'ramesh@sharmafuels.in',
    title: 'Station Retailer',
    role: 'DEALER',
    backendRole: 'RETAILER',
    tenantName: 'Sharma Fuels Enterprise',
    stationName: 'Sharma Fuels (Benz Circle)',
  },
  STAFF: {
    id: 'usr-staff-1',
    name: 'Station Staff',
    email: 'ravi.staff@sharmafuels.in',
    title: 'Station Staff',
    role: 'STAFF',
    backendRole: 'STAFF',
    tenantName: 'Station Shift Portal',
  },
};

interface AuthState {
  isAuthenticated: boolean;
  user: UserSession | null;
}

const loadStoredSession = (): AuthState => {
  const token = getAccessToken();
  if (!token) {
    return { isAuthenticated: false, user: null };
  }
  try {
    const raw = localStorage.getItem(USER_SESSION_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as UserSession;
      if (parsed && parsed.role) {
        return { isAuthenticated: true, user: parsed };
      }
    }
    const r = localStorage.getItem('fc_role') as UserRole;
    if (r && PRESET_USERS[r]) {
      return { isAuthenticated: true, user: PRESET_USERS[r] };
    }
  } catch {
    // ignore
  }
  return { isAuthenticated: true, user: PRESET_USERS.DEALER };
};

const persistSession = (session: UserSession) => {
  try {
    localStorage.setItem(USER_SESSION_KEY, JSON.stringify(session));
    localStorage.setItem('fc_role', session.role);
  } catch {
    // ignore
  }
};

export function jwtToUserSession(jwt: JwtResponse): UserSession {
  const mappedRole = mapBackendRole(jwt.role);
  const title =
    mappedRole === 'ADMIN'
      ? 'Platform Super Admin'
      : mappedRole === 'DISTRIBUTOR'
        ? 'Regional Distributor'
        : jwt.role?.toUpperCase() === 'STAFF'
          ? 'Station Staff'
          : 'Station Retailer';

  return {
    id: jwt.userId,
    name: jwt.fullName || jwt.username,
    email: jwt.username,
    title,
    role: mappedRole,
    backendRole: jwt.role,
    tenantId: jwt.tenantId,
    distributorId: jwt.distributorId,
    retailerId: jwt.retailerId,
    assignedStationId: jwt.assignedStationId,
    isBunkManager: Boolean(jwt.isBunkManager),
    tenantName:
      mappedRole === 'ADMIN'
        ? 'FuelCast SaaS Global'
        : mappedRole === 'DISTRIBUTOR'
          ? 'Distributor Network'
          : mappedRole === 'STAFF'
            ? jwt.isBunkManager
              ? 'Bunk Manager Portal'
              : 'Station Shift Portal'
            : 'Retailer Portal',
    pumpId: jwt.assignedStationId || undefined,
    modules: jwt.modules || [],
    permissions: jwt.permissions || [],
  };
}

export function userResponseToSession(u: UserResponse): UserSession {
  const mappedRole = mapBackendRole(u.role);
  const isBunkManager = Boolean(u.isBunkManager ?? u.bunkManager);
  const fullName = `${u.firstName || ''} ${u.lastName || ''}`.trim() || u.email;
  const title =
    mappedRole === 'ADMIN'
      ? 'Platform Super Admin'
      : mappedRole === 'DISTRIBUTOR'
        ? 'Regional Distributor'
        : mappedRole === 'STAFF'
          ? isBunkManager
            ? 'Bunk Manager'
            : 'Station Staff'
          : 'Station Retailer';

  return {
    id: u.id,
    name: fullName,
    email: u.email,
    title,
    role: mappedRole,
    backendRole: u.role,
    tenantId: u.tenantId,
    distributorId: u.distributorId,
    retailerId: u.retailerId,
    assignedStationId: u.assignedStationId,
    isBunkManager,
    tenantName:
      mappedRole === 'ADMIN'
        ? 'FuelCast SaaS Global'
        : mappedRole === 'DISTRIBUTOR'
          ? 'Distributor Network'
          : mappedRole === 'STAFF'
            ? isBunkManager
              ? 'Bunk Manager Portal'
              : 'Station Shift Portal'
            : 'Retailer Portal',
    pumpId: u.assignedStationId || undefined,
    modules: u.modules || [],
    permissions: u.effectivePermissions || [],
  };
}

const initialState: AuthState = loadStoredSession();

export const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    switchRole: (state, action: PayloadAction<UserRole>) => {
      const role = action.payload;
      state.user = PRESET_USERS[role];
      state.isAuthenticated = true;
      persistSession(PRESET_USERS[role]);
    },
    loginAsUser: (state, action: PayloadAction<UserSession>) => {
      state.user = action.payload;
      state.isAuthenticated = true;
      persistSession(action.payload);
    },
    setUserModules: (state, action: PayloadAction<ModuleResponse[]>) => {
      if (state.user) {
        state.user = { ...state.user, modules: action.payload };
        persistSession(state.user);
      }
    },
    logout: (state) => {
      state.isAuthenticated = false;
      state.user = null;
      clearAuthStorage();
    },
  },
});

export const { switchRole, loginAsUser, setUserModules, logout } = authSlice.actions;
export default authSlice.reducer;
