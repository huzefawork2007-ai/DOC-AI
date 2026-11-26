/**
 * Centralized API Client — Robust HTTP Client with JWT Token Lifecycle & Mutex Refresh
 */

import { ApiErrorObject, TokenResponse, UserResponse } from '../types';

export class ApiError extends Error {
  public readonly code: string;
  public readonly statusCode: number;
  public readonly requestId?: string;
  public readonly details?: Record<string, any>;

  constructor(errorObj: ApiErrorObject) {
    super(errorObj.message);
    this.name = 'ApiError';
    this.code = errorObj.code;
    this.statusCode = errorObj.status_code || 500;
    this.requestId = errorObj.request_id;
    this.details = errorObj.details;
  }
}

export type AuthStateListener = (user: UserResponse | null) => void;

class ApiClient {
  private baseUrl: string;
  private accessToken: string | null = null;
  private readonly REFRESH_TOKEN_KEY = 'docai_session_refresh_token';
  private refreshPromise: Promise<string> | null = null;
  private authListeners: Set<AuthStateListener> = new Set();
  private currentUser: UserResponse | null = null;

  constructor() {
    const envBase = import.meta.env.VITE_API_BASE_URL;
    if (envBase && (envBase.startsWith('http://') || envBase.startsWith('https://'))) {
      this.baseUrl = envBase;
    } else if (envBase && envBase.trim() !== '') {
      this.baseUrl = envBase.startsWith('/') ? envBase : `/${envBase}`;
    } else {
      this.baseUrl = '/api/v1';
    }
  }

  public setBaseUrl(url: string) {
    this.baseUrl = url;
  }

  public getBaseUrl(): string {
    return this.baseUrl;
  }

  // Auth State Subscription
  public onAuthStateChanged(listener: AuthStateListener): () => void {
    this.authListeners.add(listener);
    listener(this.currentUser);
    return () => this.authListeners.delete(listener);
  }

  private notifyAuthListeners(user: UserResponse | null) {
    this.currentUser = user;
    this.authListeners.forEach((listener) => listener(user));
  }

  public getCurrentUser(): UserResponse | null {
    return this.currentUser;
  }

  public setCurrentUser(user: UserResponse | null) {
    this.notifyAuthListeners(user);
  }

  // Token Management
  public setTokens(accessToken: string, refreshToken: string) {
    this.accessToken = accessToken;
    try {
      sessionStorage.setItem(this.REFRESH_TOKEN_KEY, refreshToken);
    } catch {
      // Storage access may be restricted
    }
  }

  public getAccessToken(): string | null {
    return this.accessToken;
  }

  public getRefreshToken(): string | null {
    try {
      return sessionStorage.getItem(this.REFRESH_TOKEN_KEY);
    } catch {
      return null;
    }
  }

  public clearTokens() {
    this.accessToken = null;
    try {
      sessionStorage.removeItem(this.REFRESH_TOKEN_KEY);
    } catch {
      // Ignore
    }
    this.notifyAuthListeners(null);
  }

  public isAuthenticated(): boolean {
    return !!this.accessToken || !!this.getRefreshToken();
  }

  // Mutex Token Refresh Single-Flight
  private async refreshAccessToken(): Promise<string> {
    if (this.refreshPromise) {
      return this.refreshPromise;
    }

    const refreshToken = this.getRefreshToken();
    if (!refreshToken) {
      this.clearTokens();
      throw new ApiError({
        code: 'AUTHENTICATION_REQUIRED',
        message: 'No active session or refresh token available.',
        status_code: 401,
      });
    }

    this.refreshPromise = (async () => {
      try {
        const response = await fetch(`${this.baseUrl}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh_token: refreshToken }),
        });

        if (!response.ok) {
          const errorJson = await this.parseErrorResponse(response);
          this.clearTokens();
          throw new ApiError(errorJson);
        }

        const tokenData: TokenResponse = await response.json();
        this.setTokens(tokenData.access_token, tokenData.refresh_token);
        return tokenData.access_token;
      } finally {
        this.refreshPromise = null;
      }
    })();

    return this.refreshPromise;
  }

  // Error Response Normalizer
  private async parseErrorResponse(response: Response): Promise<ApiErrorObject> {
    const status = response.status;
    const reqId = response.headers.get('X-Request-ID') || undefined;

    try {
      const data = await response.json();
      if (data && data.error) {
        return {
          code: data.error.code || 'API_ERROR',
          message: data.error.message || response.statusText || 'An API error occurred.',
          request_id: data.error.request_id || reqId,
          details: data.error.details,
          status_code: status,
        };
      }
      if (data && data.detail) {
        return {
          code: status === 401 ? 'AUTHENTICATION_FAILED' : status === 403 ? 'PERMISSION_DENIED' : 'VALIDATION_ERROR',
          message: typeof data.detail === 'string' ? data.detail : JSON.stringify(data.detail),
          request_id: reqId,
          status_code: status,
        };
      }
    } catch {
      // Non-JSON response
    }

    const defaultMessages: Record<number, { code: string; message: string }> = {
      401: { code: 'UNAUTHORIZED', message: 'Authentication required or session expired.' },
      403: { code: 'FORBIDDEN', message: 'You do not have permission to perform this action.' },
      404: { code: 'NOT_FOUND', message: 'The requested resource could not be found.' },
      409: { code: 'CONFLICT', message: 'Resource conflict or concurrent state change.' },
      422: { code: 'VALIDATION_ERROR', message: 'The request body contained validation errors.' },
      500: { code: 'INTERNAL_SERVER_ERROR', message: 'An internal server error occurred.' },
    };

    const fallback = defaultMessages[status] || { code: 'HTTP_ERROR', message: `Request failed with HTTP status ${status}` };

    return {
      code: fallback.code,
      message: fallback.message,
      request_id: reqId,
      status_code: status,
    };
  }

  // Main HTTP Execution Method
  public async request<T = any>(
    endpoint: string,
    options: RequestInit = {},
    retryOnAuthFailure: boolean = true
  ): Promise<T> {
    const url = endpoint.startsWith('http') ? endpoint : `${this.baseUrl}${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;

    const headers = new Headers(options.headers || {});
    if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
      headers.set('Content-Type', 'application/json');
    }

    // Attach Bearer Access Token
    if (this.accessToken) {
      headers.set('Authorization', `Bearer ${this.accessToken}`);
    } else if (this.getRefreshToken() && retryOnAuthFailure && !endpoint.includes('/auth/')) {
      try {
        const freshToken = await this.refreshAccessToken();
        headers.set('Authorization', `Bearer ${freshToken}`);
      } catch {
        // Continue unauthenticated if refresh fails
      }
    }

    const response = await fetch(url, {
      ...options,
      headers,
    });

    // Handle 401 Unauthorized with single-flight mutex retry
    if (response.status === 401 && retryOnAuthFailure && !endpoint.includes('/auth/login') && !endpoint.includes('/auth/register') && !endpoint.includes('/auth/refresh')) {
      try {
        const freshToken = await this.refreshAccessToken();
        headers.set('Authorization', `Bearer ${freshToken}`);
        return await this.request<T>(endpoint, { ...options, headers }, false);
      } catch (refreshErr) {
        throw refreshErr instanceof ApiError ? refreshErr : new ApiError({
          code: 'AUTHENTICATION_EXPIRED',
          message: 'Session has expired. Please log in again.',
          status_code: 401,
        });
      }
    }

    if (!response.ok) {
      const errorObj = await this.parseErrorResponse(response);
      throw new ApiError(errorObj);
    }

    if (response.status === 204) {
      return null as T;
    }

    return (await response.json()) as T;
  }

  // Convenience Verb Wrappers
  public get<T = any>(endpoint: string, headers?: HeadersInit): Promise<T> {
    return this.request<T>(endpoint, { method: 'GET', headers });
  }

  public post<T = any>(endpoint: string, body?: any, headers?: HeadersInit): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'POST',
      body: body instanceof FormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
      headers,
    });
  }

  public patch<T = any>(endpoint: string, body?: any, headers?: HeadersInit): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'PATCH',
      body: body instanceof FormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
      headers,
    });
  }

  public put<T = any>(endpoint: string, body?: any, headers?: HeadersInit): Promise<T> {
    return this.request<T>(endpoint, {
      method: 'PUT',
      body: body instanceof FormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
      headers,
    });
  }

  public delete<T = any>(endpoint: string, headers?: HeadersInit): Promise<T> {
    return this.request<T>(endpoint, { method: 'DELETE', headers });
  }
}

export const apiClient = new ApiClient();
