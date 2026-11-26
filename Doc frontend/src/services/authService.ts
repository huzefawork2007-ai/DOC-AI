/**
 * Authentication Service — User Registration, Login, Session Lifecycle & Verification
 */

import { apiClient } from './apiClient';
import { TokenResponse, UserResponse } from '../types';

export interface UserLoginPayload {
  email: string;
  password: string;
}

export interface UserRegisterPayload {
  email: string;
  password: string;
  full_name: string;
  phone?: string;
  dob?: string;
  gender?: string;
  role?: string;
}

export const AuthService = {
  async login(credentials: UserLoginPayload): Promise<TokenResponse> {
    const data: TokenResponse = await apiClient.post('/auth/login', credentials);
    apiClient.setTokens(data.access_token, data.refresh_token);
    // Hydrate current user
    const me = await this.getMe();
    apiClient.setCurrentUser(me);
    return data;
  },

  async register(payload: UserRegisterPayload): Promise<UserResponse> {
    const data: UserResponse = await apiClient.post('/auth/register', {
      email: payload.email.toLowerCase(),
      password: payload.password,
      full_name: payload.full_name,
      phone: payload.phone,
      dob: payload.dob || undefined,
      gender: payload.gender || undefined,
      role: (payload.role || 'PATIENT').toUpperCase(),
    });
    return data;
  },

  async getMe(): Promise<UserResponse> {
    const user: UserResponse = await apiClient.get('/auth/me');
    apiClient.setCurrentUser(user);
    return user;
  },

  async logout(): Promise<void> {
    try {
      await apiClient.post('/auth/logout');
    } catch {
      // Best-effort logout
    } finally {
      apiClient.clearTokens();
    }
  },

  getCurrentUser(): UserResponse | null {
    return apiClient.getCurrentUser();
  },

  isAuthenticated(): boolean {
    return apiClient.isAuthenticated();
  },
};
