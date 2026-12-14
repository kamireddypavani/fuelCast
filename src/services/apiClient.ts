// src/services/apiClient.ts
import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import type { ApiResponse, JwtResponse } from '../types/api';

export const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, '') ||
  'http://localhost:8084/api/fuelcast';

export const ACCESS_TOKEN_KEY = 'fc_access_token';
export const REFRESH_TOKEN_KEY = 'fc_refresh_token';
export const TENANT_ID_KEY = 'fc_tenant_id';
export const USER_SESSION_KEY = 'fc_user_session';

export const getAccessToken = (): string | null => {
  try {
    return localStorage.getItem(ACCESS_TOKEN_KEY);
  } catch {
    return null;
  }
};

export const getRefreshToken = (): string | null => {
  try {
    return localStorage.getItem(REFRESH_TOKEN_KEY);
  } catch {
    return null;
  }
};

export const getTenantId = (): string | null => {
  try {
    return localStorage.getItem(TENANT_ID_KEY);
  } catch {
    return null;
  }
};

export const saveAuthTokens = (jwt: JwtResponse): void => {
  try {
    localStorage.setItem(ACCESS_TOKEN_KEY, jwt.accessToken);
    localStorage.setItem(REFRESH_TOKEN_KEY, jwt.refreshToken);
    if (jwt.tenantId) {
      localStorage.setItem(TENANT_ID_KEY, jwt.tenantId);
    }
  } catch {
    // ignore storage errors
  }
};

export const clearAuthStorage = (): void => {
  try {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    localStorage.removeItem(TENANT_ID_KEY);
    localStorage.removeItem(USER_SESSION_KEY);
    localStorage.removeItem('fc_role');
    localStorage.removeItem('token');
  } catch {
    // ignore
  }
};

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 20000,
});

// Attach Bearer token and X-Tenant-Id on every outgoing request
apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = getAccessToken();
  const tenantId = getTenantId();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  if (tenantId && !config.headers['X-Tenant-Id']) {
    config.headers['X-Tenant-Id'] = tenantId;
  }
  return config;
});

// Refresh token rotation on 401
let isRefreshing = false;
let failedQueue: Array<{
  resolve: (token: string | null) => void;
  reject: (err: unknown) => void;
}> = [];

const processQueue = (error: unknown, token: string | null = null) => {
  failedQueue.forEach((p) => {
    if (error) {
      p.reject(error);
    } else {
      p.resolve(token);
    }
  });
  failedQueue = [];
};

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    if (!originalRequest || error.response?.status !== 401 || originalRequest._retry) {
      return Promise.reject(error);
    }

    // Do not attempt refresh for auth endpoints themselves
    const url = originalRequest.url || '';
    if (url.includes('/auth/login') || url.includes('/auth/refresh')) {
      return Promise.reject(error);
    }

    const refreshToken = getRefreshToken();
    if (!refreshToken) {
      clearAuthStorage();
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
      return Promise.reject(error);
    }

    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        failedQueue.push({
          resolve: (newToken) => {
            if (newToken) {
              originalRequest.headers.Authorization = `Bearer ${newToken}`;
            }
            resolve(apiClient(originalRequest));
          },
          reject,
        });
      });
    }

    originalRequest._retry = true;
    isRefreshing = true;

    try {
      const res = await axios.post<ApiResponse<JwtResponse>>(
        `${API_BASE_URL}/auth/refresh`,
        { refreshToken },
        { headers: { 'Content-Type': 'application/json' } }
      );
      const jwt = res.data.data;
      saveAuthTokens(jwt);
      processQueue(null, jwt.accessToken);
      originalRequest.headers.Authorization = `Bearer ${jwt.accessToken}`;
      return apiClient(originalRequest);
    } catch (refreshErr) {
      processQueue(refreshErr, null);
      clearAuthStorage();
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
      return Promise.reject(refreshErr);
    } finally {
      isRefreshing = false;
    }
  }
);

export function getApiErrorMessage(err: unknown, fallback = 'Request failed'): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { message?: string; error?: string } | undefined;
    if (data?.message) return data.message;
    if (data?.error) return data.error;
    if (err.code === 'ERR_NETWORK') {
      return `Cannot connect to backend at ${API_BASE_URL}. Please ensure the backend server is running.`;
    }
    return err.message || fallback;
  }
  if (err instanceof Error) return err.message;
  return fallback;
}

export async function unwrap<T>(request: Promise<{ data: ApiResponse<T> }>): Promise<T> {
  const response = await request;
  return response.data.data;
}

