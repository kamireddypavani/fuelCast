// src/services/authService.ts
import { apiClient, clearAuthStorage, getRefreshToken, saveAuthTokens, unwrap } from './apiClient';
import type { ApiResponse, JwtResponse, ModuleResponse, UserResponse } from '../types/api';

export const authService = {
  async login(userName: string, password: string): Promise<JwtResponse> {
    const jwt = await unwrap<JwtResponse>(
      apiClient.post<ApiResponse<JwtResponse>>('/auth/login', {
        userName: userName.trim(),
        password,
      })
    );
    saveAuthTokens(jwt);
    return jwt;
  },

  async logout(): Promise<void> {
    const refreshToken = getRefreshToken();
    try {
      if (refreshToken) {
        await apiClient.post('/auth/logout', { refreshToken });
      }
    } catch {
      // Best-effort revoke; always clear local storage
    } finally {
      clearAuthStorage();
    }
  },

  async getCurrentUser(): Promise<UserResponse> {
    return unwrap<UserResponse>(apiClient.get<ApiResponse<UserResponse>>('/users/get-user'));
  },

  async getMyModules(): Promise<ModuleResponse[]> {
    return unwrap<ModuleResponse[]>(apiClient.get<ApiResponse<ModuleResponse[]>>('/modules/my-modules'));
  },

  async sendForgotPasswordOtp(userName: string): Promise<string> {
    return unwrap<string>(
      apiClient.post<ApiResponse<string>>('/auth/otp', null, {
        params: { userName: userName.trim() },
      })
    );
  },

  async resetPasswordWithOtp(otp: string, newPassword: string, confirmPassword: string): Promise<string> {
    return unwrap<string>(
      apiClient.put<ApiResponse<string>>(
        '/auth/forget-password',
        { newPassword, confirmPassword },
        { params: { otp: otp.trim() } }
      )
    );
  },
};

