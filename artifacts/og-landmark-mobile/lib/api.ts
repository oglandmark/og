/**
 * OG Landmark — Centralized API Client
 * -------------------------------------
 * Replit preview uses its workspace API; published builds use the live website.
 *
 * All requests include the auth token stored in AsyncStorage.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Image, Platform } from 'react-native';
import { File } from 'expo-file-system';
import { fetch as expoFetch } from 'expo/fetch';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import {
  LIVE_API_BASE,
  getPreviewLiveProxyPath,
  resolveAuthenticatedApiBase,
  resolveSocialAuthApiBase,
  shouldFallbackUnauthenticatedReadToLive,
} from './apiBase';
import {
  normalizePropertyMedia,
  resolveMediaUrl as resolveMediaUrlForBase,
} from './propertyMedia';
import { normalizeNotificationPage } from './notificationData';
import type {
  AppNotification,
  NotificationCategory,
  NotificationPage,
  NotificationPreferences,
} from './notificationData';
export type {
  AppNotification,
  NotificationCategory,
  NotificationPage,
  NotificationPreferences,
} from './notificationData';

// ─── Base URL ──────────────────────────────────────────────────────────────────
// Keep public catalogue and ordinary data requests on the published API.
// Preview social-auth sessions use their issuing API for authenticated requests.
export const API_BASE = LIVE_API_BASE;
export const SOCIAL_AUTH_API_BASE = resolveSocialAuthApiBase(
  process.env.EXPO_PUBLIC_LOCAL_AUTH_API_BASE,
);
const PROPERTY_FEED_API_BASE = API_BASE;

export function resolveMediaUrl(value?: string | null): string | undefined {
  return resolveMediaUrlForBase(value, API_BASE);
}

function normalizeApiProperty(property: ApiProperty, apiBase = API_BASE): ApiProperty {
  return normalizePropertyMedia(property, apiBase);
}

const TOKEN_KEY = '@og-landmark/api-token';
const TOKEN_API_BASE_KEY = '@og-landmark/api-token-base';

// ─── Token helpers ─────────────────────────────────────────────────────────────
export async function getToken(): Promise<string | null> {
  return AsyncStorage.getItem(TOKEN_KEY).catch(() => null);
}
export async function setToken(token: string): Promise<void> {
  await setTokenForApi(token, API_BASE);
}
async function setTokenForApi(token: string, apiBase: string): Promise<void> {
  await AsyncStorage.setItem(TOKEN_API_BASE_KEY, apiBase);
  await AsyncStorage.setItem(TOKEN_KEY, token);
}
export async function clearToken(): Promise<void> {
  await Promise.all([
    AsyncStorage.removeItem(TOKEN_KEY),
    AsyncStorage.removeItem(TOKEN_API_BASE_KEY),
  ]).catch(() => undefined);
}

async function getTokenApiBase(): Promise<string> {
  return (await AsyncStorage.getItem(TOKEN_API_BASE_KEY).catch(() => null)) || API_BASE;
}

// ─── Core fetch wrapper ────────────────────────────────────────────────────────
const FETCH_TIMEOUT_MS       = 45_000; // 45s — handles slow mobile connections
const AUTH_FETCH_TIMEOUT_MS  = 60_000; // 60s — login/register on slow networks
const SESSION_FETCH_TIMEOUT_MS = 10_000;

export class ApiRequestError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.code = code;
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  withAuth = true,
  timeoutMs = FETCH_TIMEOUT_MS,
  apiBase = API_BASE,
  allowPreviewLiveFallback = true,
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  let authToken: string | null = null;
  if (withAuth) {
    authToken = await getToken();
    if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
  }
  const sessionApiBase = withAuth && authToken && apiBase === API_BASE
    ? await getTokenApiBase()
    : null;
  const requestBase = resolveAuthenticatedApiBase(
    apiBase,
    sessionApiBase,
    Boolean(withAuth && authToken),
  );

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const requestInit: RequestInit = {
      ...options,
      headers,
      signal: controller.signal,
    };
    let res = await fetch(`${requestBase}${path}`, requestInit);
    if (allowPreviewLiveFallback && shouldFallbackUnauthenticatedReadToLive(
      requestBase,
      options.method || 'GET',
      withAuth,
      res.status,
    )) {
      const previewProxyPath = getPreviewLiveProxyPath(path);
      if (previewProxyPath) {
        res = await fetch(`${requestBase}${previewProxyPath}`, requestInit);
      }
    }
    clearTimeout(timer);
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok) {
      const err = contentType.includes('json')
        ? await res.json().catch(() => ({ error: res.statusText }))
        : { error: res.status === 405
          ? 'This action is not available on the server yet.'
          : `The server returned an unexpected page (HTTP ${res.status}).` };
      const message = typeof err === 'object' && err !== null
        ? (err as { error?: string; message?: string; detail?: string }).error
          || (err as { message?: string }).message
          || (err as { detail?: string }).detail
        : undefined;
      throw new ApiRequestError(
        message || `HTTP ${res.status}`,
        res.status,
        typeof err === 'object' && err !== null ? (err as { code?: string }).code : undefined,
      );
    }
    if (res.status === 204) return undefined as T;
    if (!contentType.includes('json')) {
      throw new ApiRequestError(
        `The server returned a page instead of API data (HTTP ${res.status}).`,
        res.status,
      );
    }
    return res.json() as Promise<T>;
  } catch (e: unknown) {
    clearTimeout(timer);
    if (e instanceof Error && e.name === 'AbortError') {
      throw new Error('Unable to connect to the server. Please check your internet connection and try again.');
    }
    throw e;
  }
}

const apiFetch = apiRequest;

async function propertyFeedFetch<T>(
  path: string,
  localPreviewCatalog = true,
): Promise<{ data: T; apiBase: string }> {
  const previewProxyPath = !localPreviewCatalog && API_BASE !== LIVE_API_BASE
    ? getPreviewLiveProxyPath(path)
    : undefined;
  const requestBase = localPreviewCatalog || previewProxyPath
    ? PROPERTY_FEED_API_BASE
    : LIVE_API_BASE;
  return {
    data: await apiRequest<T>(
      previewProxyPath ?? path,
      {},
      false,
      FETCH_TIMEOUT_MS,
      requestBase,
      !localPreviewCatalog,
    ),
    apiBase: requestBase,
  };
}

// Multipart fetch (for file uploads). Media uploads get a longer timeout than
// normal JSON requests because a phone may be sending a large video over a
// slower mobile connection.
async function apiUpload<T>(path: string, form: FormData, timeoutMs = 180_000): Promise<T> {
  const token = await getToken();
  const requestBase = token ? await getTokenApiBase() : API_BASE;
  const headers: Record<string, string> = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await expoFetch(`${requestBase}${path}`, {
      method: 'POST',
      body: form,
      headers,
      signal: controller.signal,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: res.statusText }));
      const message = typeof err === 'object' && err !== null
        ? (err as { error?: string; message?: string; detail?: string }).error
          || (err as { message?: string }).message
          || (err as { detail?: string }).detail
        : undefined;
      throw new ApiRequestError(
        message || `HTTP ${res.status}`,
        res.status,
        typeof err === 'object' && err !== null ? (err as { code?: string }).code : undefined,
      );
    }
    return res.json();
  } catch (error: unknown) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('Media upload timed out. Please check your connection and try again.');
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

function getImageDimensions(uri: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    Image.getSize(uri, (width, height) => resolve({ width, height }), reject);
  });
}

async function imageUploadFile(uri: string, filename = 'photo.jpg'): Promise<{ file: File; filename: string }> {
  let uploadFile: File | undefined;
  try {
    const { width, height } = await getImageDimensions(uri);
    // Hostinger/PHP deployments can have a lower request-size limit than the
    // API's nominal 20 MiB cap. Keep ordinary property photos small enough for
    // shared-host multipart limits, with one lower-size retry for detailed
    // camera images that still exceed the target.
    const variants = [
      { maxEdge: 1600, quality: 0.68 },
      { maxEdge: 1280, quality: 0.5 },
    ];
    const maxUploadBytes = 1.5 * 1024 * 1024;

    for (const variant of variants) {
      const scale = Math.min(1, variant.maxEdge / Math.max(width, height));
      const actions = scale < 1
        ? [{ resize: { width: Math.round(width * scale), height: Math.round(height * scale) } }]
        : [];
      // Re-encode gallery photos as JPEG so HEIC/HEIF/AVIF and camera-specific
      // extensions never reach the API as unsupported raw upload types.
      const normalized = await manipulateAsync(uri, actions, {
        compress: variant.quality,
        format: SaveFormat.JPEG,
      });
      uploadFile = new File(normalized.uri);
      if (uploadFile.size == null || uploadFile.size <= maxUploadBytes) break;
    }
  } catch {
    throw new Error('This photo could not be converted. Try choosing a JPG, PNG, or another photo from your gallery.');
  }
  if (!uploadFile) {
    throw new Error('This photo could not be prepared for upload. Please choose it again.');
  }
  if (uploadFile.size != null && uploadFile.size > 1.5 * 1024 * 1024) {
    throw new Error('This photo is too large to upload. Choose a smaller photo and try again.');
  }
  const baseName = filename.replace(/\.[^.]*$/, '').replace(/[^a-z0-9_-]/gi, '_') || 'photo';
  return { file: uploadFile, filename: `${baseName}.jpg` };
}

// ─── Inquiry & Appointment submission ─────────────────────────────────────────

export type InquiryPayload = {
  propertyId: number;
  propertyTitle: string;
  clientName: string;
  email?: string;
  phone: string;
  message: string;
  sellerId?: number;
  buyerId?: number;
  agentId?: number;
};

export type AppointmentPayload = {
  propertyId: number;
  propertyTitle: string;
  propertyAddress: string;
  buyerId?: number;
  buyerName: string;
  sellerId?: number;
  agentId?: number;
  date: string;   // YYYY-MM-DD
  time: string;   // HH:mm, as required by the Laravel API
  type: 'Site Visit' | 'Video Call';
};

export async function submitInquiry(payload: InquiryPayload) {
  return apiFetch<{ id: number }>('/api/inquiries', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function bookAppointment(payload: AppointmentPayload) {
  return apiFetch<{ id: number }>('/api/appointments', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

// Server scopes these to the authenticated user — no buyer_id param needed
export async function getMyInquiries() {
  return apiFetch<unknown[]>('/api/inquiries');
}

export async function getMyAppointments() {
  return apiFetch<unknown[]>('/api/appointments');
}

// ─── Health ────────────────────────────────────────────────────────────────────
export async function checkHealth(): Promise<{ status: string }> {
  return apiFetch('/api/health', {}, false);
}

// ─── Auth ──────────────────────────────────────────────────────────────────────
export type ApiUser = {
  id: number;
  name: string;
  username?: string;
  email: string;
  phone: string;
  role: string;
  status?: string;
  pushToken?: string;
  verificationStatus?: string;
  joinedDate?: string;
  city?: string;
  agencyName?: string;
  companyName?: string;
  authProvider?: string;
  facebookId?: string;
  googleId?: string;
  appleId?: string;
  avatarUrl?: string;
  profilePhoto?: string | null;
  coverPhoto?: string | null;
  agentCoverUploadEnabled?: boolean;
};

// Server returns { user, token } on success (no `success` field)
export type LoginResponse = {
  user: ApiUser;
  token: string;
  // Agent-pending path returns { pending: true, message } instead
  pending?: boolean;
  message?: string;
};

export type SocialAuthPayload = {
  provider: 'google' | 'apple';
  idToken?: string;
  ticket?: string;
  nonce?: string;
  displayName?: string;
  phone?: string;
  termsAccepted?: boolean;
};

export type SocialAuthResponse = {
  user?: ApiUser;
  token?: string;
  profileCompletionRequired?: boolean;
  identity?: { name?: string | null; email?: string | null };
  error?: string;
};

export type SocialOAuthStartResponse = {
  authorizationUrl: string;
  redirectUri: string;
};

export type RegistrationResponse = LoginResponse | {
  verificationRequired: true;
  email: string;
  pending?: boolean;
  message?: string;
};

export async function verifyRegistrationEmail(email: string, otp: string): Promise<LoginResponse> {
  const res = await apiFetch<LoginResponse>('/api/auth/verify-email', {
    method: 'POST',
    body: JSON.stringify({ email: email.trim().toLowerCase(), otp }),
  }, false, AUTH_FETCH_TIMEOUT_MS);
  if (res.token) await setToken(res.token);
  return res;
}

export async function resendRegistrationEmail(email: string): Promise<{ message?: string }> {
  return apiFetch<{ message?: string }>('/api/auth/resend-verification', {
    method: 'POST',
    body: JSON.stringify({ email: email.trim().toLowerCase() }),
  }, false, AUTH_FETCH_TIMEOUT_MS);
}

export async function loginWithAPI(identifier: string, password: string): Promise<LoginResponse> {
  const res = await apiFetch<LoginResponse>('/api/auth/login', {
    method: 'POST',
    // `identifier` is the current contract. Keep `email` as an alias for
    // older Hostinger deployments that still read req.body.email.
    body: JSON.stringify({ identifier, email: identifier, password }),
  }, false, AUTH_FETCH_TIMEOUT_MS);
  if (res.token) await setToken(res.token);
  return res;
}

export async function logoutAPI(): Promise<void> {
  try {
    await apiFetch<{ success: boolean }>('/api/auth/logout', { method: 'POST' }, true, 10_000);
  } finally {
    await clearToken();
  }
}

export async function loginWithSocial(
  payload: SocialAuthPayload,
): Promise<SocialAuthResponse> {
  const response = await apiFetch<SocialAuthResponse>('/api/auth/social', {
    method: 'POST',
    body: JSON.stringify(payload),
  }, false, AUTH_FETCH_TIMEOUT_MS, SOCIAL_AUTH_API_BASE, false);
  if (response.user && response.token) {
    await setTokenForApi(response.token, SOCIAL_AUTH_API_BASE);
  }
  return response;
}

export async function startGoogleOAuth(
  clientId: string,
  returnUri: string,
): Promise<SocialOAuthStartResponse> {
  return apiFetch<SocialOAuthStartResponse>('/api/auth/google/start', {
    method: 'POST',
    body: JSON.stringify({ clientId, returnUri }),
  }, false, AUTH_FETCH_TIMEOUT_MS, SOCIAL_AUTH_API_BASE, false);
}

export async function startAppleOAuth(returnUri?: string): Promise<SocialOAuthStartResponse> {
  return apiFetch<SocialOAuthStartResponse>('/api/auth/apple/start', {
    method: 'POST',
    ...(returnUri ? { body: JSON.stringify({ returnUri }) } : {}),
  }, false, AUTH_FETCH_TIMEOUT_MS, SOCIAL_AUTH_API_BASE, false);
}

export async function registerWithAPI(payload: {
  name: string; username?: string; email?: string; password: string; phone: string; role: string;
  confirmPassword?: string; agencyName?: string; companyName?: string; city?: string;
}): Promise<RegistrationResponse> {
  const parts = payload.name.trim().split(' ');
  const firstName = parts[0] ?? payload.name;
  const lastName = parts.slice(1).join(' ');
  const res = await apiFetch<LoginResponse>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({
      firstName,
      lastName,
      username: payload.username,
      email: payload.email || undefined,
      phone: payload.phone.trim(),
      password: payload.password,
      confirmPassword: payload.confirmPassword ?? payload.password,
      // Older production validators accept Buyer/Seller even though public
      // accounts are normalized to User by the current API.
      role: 'Buyer',
      city: payload.city,
      specialization: payload.agencyName || payload.companyName,
    }),
  }, false, AUTH_FETCH_TIMEOUT_MS);
  if (res.token) await setToken(res.token);
  return res;
}

export async function getMe(): Promise<ApiUser> {
  return apiFetch<ApiUser>('/api/auth/me', {}, true, SESSION_FETCH_TIMEOUT_MS);
}

export async function requestPasswordReset(email: string): Promise<{ success: boolean; message?: string; smtpOff?: boolean }> {
  return apiFetch('/api/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  }, false, AUTH_FETCH_TIMEOUT_MS);
}

export async function verifyPasswordResetCode(email: string, code: string): Promise<{ success: boolean }> {
  return apiFetch('/api/auth/verify-reset-code', {
    method: 'POST',
    body: JSON.stringify({ email, code }),
  }, false, AUTH_FETCH_TIMEOUT_MS);
}

export async function confirmPasswordReset(email: string, code: string, newPassword: string): Promise<{ success: boolean; message?: string }> {
  return apiFetch('/api/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({ email, code, newPassword }),
  }, false, AUTH_FETCH_TIMEOUT_MS);
}

export async function updateUser(userId: string, payload: Partial<{
  name: string; phone: string; email: string; agencyName: string; companyName: string; city: string;
  profilePhoto: string | null; coverPhoto: string | null;
}>): Promise<ApiUser> {
  return apiFetch<ApiUser>(`/api/users/${userId}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function deleteMyAccount(userId: string): Promise<void> {
  // Identity is derived from the bearer token; never trust a client supplied ID.
  await apiFetch('/api/account', { method: 'DELETE' });
}

export async function updatePushToken(
  userId: number,
  pushToken: string,
  device?: { deviceId?: string; platform?: 'ios' | 'android'; appVersion?: string },
): Promise<void> {
  await apiFetch(`/api/users/${userId}/push-token`, {
    method: 'PATCH',
    body: JSON.stringify({
      pushToken,
      deviceId: device?.deviceId ?? 'unknown-device',
      platform: device?.platform,
      appVersion: device?.appVersion,
    }),
  });
}

export async function deactivatePushToken(userId: number, deviceId: string): Promise<void> {
  await apiFetch(`/api/users/${userId}/push-token`, {
    method: 'PATCH',
    body: JSON.stringify({ enabled: false, deviceId }),
  });
}

// ─── Properties ────────────────────────────────────────────────────────────────
export type ApiProperty = {
  id: number;
  title: string;
  type: string;
  status: string;
  approvalStatus?: string;
  listingStatus?: string;
  price: number;
  area: number;
  areaUnit: string;
  bedrooms: number;
  bathrooms: number;
  city: string;
  district?: string;
  tehsil?: string;
  locality?: string;
  province?: string;
  country?: string;
  postalCode?: string;
  address: string;
  description: string;
  images: string[];
  coverImage?: string | null;
  videoUrl?: string | null;
  amenities?: string[];
  featured?: boolean;
  recommended?: boolean;
  views?: number;
  inquiryCount?: number;
  agentId?: number;
  sellerId?: number;
  sellerName?: string;
  sellerPhone?: string;
  createdAt?: string;
  tags?: string[];
  features?: string[];
  documents?: string[];
  ownershipStatus?: string;
  isNegotiable?: boolean;
  propertyDetails?: Record<string, unknown>;
  location?: {
    latitude?: number | null;
    longitude?: number | null;
    city?: string;
    district?: string;
    tehsil?: string;
    locality?: string;
    areaLabel?: string;
    streetAddress?: string;
    address?: string;
    province?: string;
    country?: string;
    postalCode?: string;
    source?: string;
    accuracy?: number | null;
    placeId?: string | null;
  };
  media?: {
    images?: Array<{ url: string; propertyId?: number; type?: string }>;
    videos?: Array<{ url: string; propertyId?: number; type?: string }>;
    documents?: Array<{ name?: string; url?: string; propertyId?: number; type?: string }>;
  };
  reviewHistory?: Array<{
    action: string; reason?: string; by?: number; byName?: string;
    fromStatus?: string | null; toStatus?: string; createdAt?: string;
  }>;
  rejectionReason?: string | null;
  changeRequest?: string | null;
  reviewedAt?: string;
  lat?: number;
  lng?: number;
  /** Present only on results returned by a nearby-distance query. */
  distanceKm?: number;
  propertyScore?: {
    location: number; construction: number; investment: number;
    amenities: number; futureGrowth: number; overall: number;
  };
};

// Geographic query params (all optional, backwards compatible):
//  • Map bounds — supply all four to filter by a viewport rectangle.
//  • Nearby distance — supply lat + lng + radiusKm to filter by distance;
//    results are sorted nearest-first and each carries a `distanceKm` field.
export type MapBounds = {
  minLat: number; maxLat: number; minLng: number; maxLng: number;
};
export type NearbyQuery = {
  lat: number; lng: number; radiusKm: number;
};

export type PropertiesFilter = {
  type?: string; city?: string; status?: string; purpose?: string;
  minPrice?: number; maxPrice?: number; minBeds?: number;
  featured?: boolean; search?: string; limit?: number; offset?: number;
  sort?: 'latest';
  // ── Geographic filters (optional) ─────────────────────────────────────
  // Map bounds
  minLat?: number; maxLat?: number; minLng?: number; maxLng?: number;
  // Nearby distance
  lat?: number; lng?: number; radiusKm?: number;
};

export type PropertyPage = {
  items: ApiProperty[];
  total: number;
  offset: number;
  limit: number;
  hasMore: boolean;
};

export async function getProperties(filters: PropertiesFilter = {}): Promise<ApiProperty[]> {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([k, v]) => { if (v !== undefined) params.set(k, String(v)); });
  const qs = params.toString();
  const { data: properties, apiBase } = await propertyFeedFetch<ApiProperty[]>(`/api/properties${qs ? `?${qs}` : ''}`);
  return properties.map((property) => normalizeApiProperty(property, apiBase));
}

/** Fetch one bounded page without loading the whole catalogue into memory. */
export async function getPropertiesPage(filters: PropertiesFilter = {}): Promise<PropertyPage> {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([k, v]) => { if (v !== undefined) params.set(k, String(v)); });
  params.set('response', 'page');
  const qs = params.toString();
  const { data: response, apiBase } = await propertyFeedFetch<PropertyPage | ApiProperty[]>(`/api/properties?${qs}`);
  if (Array.isArray(response)) {
    const offset = Number(filters.offset ?? 0);
    const limit = Number(filters.limit ?? response.length);
    return {
      items: response.map((property) => normalizeApiProperty(property, apiBase)),
      total: offset + response.length,
      offset,
      limit,
      hasMore: false,
    };
  }
  return {
    ...response,
    items: response.items.map((property) => normalizeApiProperty(property, apiBase)),
  };
}

/**
 * Fetch properties whose coordinates fall inside a map viewport rectangle.
 * Extra filters (type, city, price, etc.) may be combined via `extra`.
 */
export async function getPropertiesInBounds(
  bounds: MapBounds,
  extra: Omit<PropertiesFilter, 'minLat' | 'maxLat' | 'minLng' | 'maxLng' | 'lat' | 'lng' | 'radiusKm'> = {},
): Promise<ApiProperty[]> {
  return getProperties({ ...extra, ...bounds });
}

/**
 * Fetch properties within `radiusKm` of a point, sorted nearest-first.
 * Each returned property includes a `distanceKm` field.
 * Extra filters may be combined via `extra`.
 */
export async function getNearbyProperties(
  nearby: NearbyQuery,
  extra: Omit<PropertiesFilter, 'minLat' | 'maxLat' | 'minLng' | 'maxLng' | 'lat' | 'lng' | 'radiusKm'> = {},
): Promise<ApiProperty[]> {
  return getProperties({ ...extra, ...nearby });
}

export async function getProperty(id: number): Promise<ApiProperty> {
  const { data, apiBase } = await propertyFeedFetch<ApiProperty>(`/api/properties/${id}`);
  return normalizeApiProperty(data, apiBase);
}

export async function incrementView(id: number): Promise<void> {
  await apiFetch(`/api/properties/${id}/views`, { method: 'PATCH' }, false).catch(() => undefined);
}

// ─── Saved properties ──────────────────────────────────────────────────────────
export async function getSaved(userId: number): Promise<number[]> {
  return apiFetch<number[]>(`/api/saved/${userId}`);
}

export async function toggleSavedAPI(userId: number, propertyId: number): Promise<{ saved: boolean }> {
  return apiFetch<{ saved: boolean }>(`/api/saved/${userId}/${propertyId}`, { method: 'POST' });
}

// ─── Notifications ─────────────────────────────────────────────────────────────
export async function getNotifications(
  _userId?: number,
  options: { page?: number; limit?: number; category?: NotificationCategory | 'all' } = {},
): Promise<NotificationPage> {
  const params = new URLSearchParams({
    page: String(options.page ?? 1),
    limit: String(options.limit ?? 25),
    category: options.category ?? 'all',
  });
  const response = await apiFetch<unknown>(`/api/notifications?${params.toString()}`);
  return normalizeNotificationPage(response, options);
}

export async function getNotificationUnreadCount(): Promise<number> {
  const result = await apiFetch<{ unreadCount: number }>('/api/notifications/unread-count');
  return result.unreadCount;
}

export async function markNotificationRead(id: number | string): Promise<void> {
  await apiFetch(`/api/notifications/${id}/read`, { method: 'PATCH' });
}

export async function markAllNotificationsRead(category: NotificationCategory | 'all' = 'all'): Promise<void> {
  await apiFetch('/api/notifications/mark-all-read', {
    method: 'PATCH',
    body: JSON.stringify({ category }),
  });
}

export async function deleteNotification(id: number | string): Promise<void> {
  await apiFetch(`/api/notifications/${id}`, { method: 'DELETE' });
}

export async function getNotificationPreferences(): Promise<NotificationPreferences> {
  return apiFetch<NotificationPreferences>('/api/notification-preferences');
}

export async function updateNotificationPreferences(
  preferences: Partial<NotificationPreferences>,
): Promise<NotificationPreferences> {
  return apiFetch<NotificationPreferences>('/api/notification-preferences', {
    method: 'PUT',
    body: JSON.stringify(preferences),
  });
}

export type AdminAnnouncement = {
  id: number;
  title: string;
  message: string;
  imageUrl?: string | null;
  type: 'general' | 'important' | 'system' | 'promotional';
  priority: 'NORMAL' | 'HIGH' | 'URGENT';
  audience: { role?: string; city?: string };
  scheduleAt?: string | null;
  expiresAt?: string | null;
  status: 'draft' | 'scheduled' | 'sent';
  createdAt: string;
  sentAt?: string | null;
  recipientCount?: number;
};

export async function getAdminAnnouncements(): Promise<AdminAnnouncement[]> {
  return apiFetch<AdminAnnouncement[]>('/api/admin/announcements');
}

export async function createAdminAnnouncement(payload: {
  title: string;
  message: string;
  imageUrl?: string;
  type: AdminAnnouncement['type'];
  priority: AdminAnnouncement['priority'];
  audience: { role?: string; city?: string };
  scheduleAt?: string | null;
  expiresAt?: string | null;
  sendNow?: boolean;
}): Promise<AdminAnnouncement> {
  return apiFetch<AdminAnnouncement>('/api/admin/announcements', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function sendAdminAnnouncement(id: number): Promise<AdminAnnouncement> {
  return apiFetch<AdminAnnouncement>(`/api/admin/announcements/${id}/send`, { method: 'POST' });
}

export async function getAnnouncement(id: number): Promise<AdminAnnouncement> {
  return apiFetch<AdminAnnouncement>(`/api/announcements/${id}`);
}

// ─── Banner slides (mobile home screen) ───────────────────────────────────────
export type BannerSlide = {
  id: number;
  type: 'image' | 'video';
  category?: string | null;
  imageUrl?: string;
  videoUrl?: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  cta: string;
  route: string;
  ctaParams: Record<string, string>;
  active: boolean;
  order: number;
};

export async function getBanners(): Promise<BannerSlide[]> {
  return apiFetch<BannerSlide[]>('/api/mobile/banners', {}, false);
}

export async function getAdminBanners(): Promise<BannerSlide[]> {
  return apiFetch<BannerSlide[]>('/api/mobile/banners/all');
}

// ─── Mobile settings ───────────────────────────────────────────────────────────
export type MobilePortalConfig = {
  title: string;
  overviewTitle?: string;
  quickActionsTitle?: string;
  recentLeadsTitle?: string;
  viewAllLeads?: string;
  totalLeadsLabel?: string;
  todayVisitsLabel?: string;
  upcomingVisitsLabel?: string;
  pendingTitle?: string;
  pendingSubtitle?: string;
  noLeadsTitle?: string;
  noLeadsSubtitle?: string;
  companyFallback?: string;
  inventoryTitle?: string;
  financialTitle?: string;
  recentProjectsTitle?: string;
  viewAllProjects?: string;
  promotionLabel?: string;
  promotionDescription?: string;
  noProjectsTitle?: string;
  noProjectsDescription?: string;
  createFirstProject?: string;
  showOverview?: boolean;
  showQuickActions?: boolean;
  showRecentLeads?: boolean;
  showInventory?: boolean;
  showFinancial?: boolean;
  showPromotion?: boolean;
  showRecentProjects?: boolean;
  statLabels?: Record<string, string>;
  statVisibility?: Record<string, boolean>;
  kpiLabels?: Record<string, string>;
  inventoryLabels?: Record<string, string>;
  financialLabels?: Record<string, string>;
  actionLabels?: Record<string, string>;
  actionVisibility?: Record<string, boolean>;
};

export type MobileContent = {
  global: {
    theme: Record<string, string>;
    screenVisibility: Record<string, boolean>;
    pushTemplates: { key: string; label: string; title: string; body: string }[];
  };
  homepage: {
    sections: Record<string, string>;
    browse: { enabled: boolean; showCategories: boolean; showTransactionSwitch: boolean };
    carousel: { intervalMs: number; videoMaxDurationMs: number; showDots: boolean; animationsEnabled: boolean };
    theme: { primary: string; action: string; overlayStart: string; overlayMiddle: string; overlayEnd: string };
    fallback: { imageUrl: string; videoUrl: string; eyebrow: string; title: string; subtitle: string; cta: string; route: string };
  };
  screens: {
    calculator: { title: string; subtitle: string; showUnitConverter: boolean; showPlotArea: boolean; showMoreTools: boolean };
    help: { heroTitle: string; heroSubtitle: string; faqs: { q: string; a: string }[] };
    onboarding: { buyerSlides: { icon: string; title: string; desc: string }[] };
    categories: Record<string, string>;
    navigation: Record<string, string>;
    profile: { title: string; subtitle: string; showRecentlyViewed: boolean; showSavedSearches: boolean };
    account: Record<string, string>;
    tools: Record<string, string>;
    portals: {
      agent: MobilePortalConfig;
      developer: MobilePortalConfig;
    };
  };
};

export type MobileSettings = {
  verificationBadgeEnabled: boolean;
  pushNotificationsEnabled: boolean;
  darkModeEnabled: boolean;
  maintenanceMode: boolean;
  showProjectComingSoonCard?: boolean;
  maintenanceMessage: string;
  appVersion: string;
  minAppVersion: string;
  content: MobileContent;
  hiddenDemoPropertyIds?: number[];
  deletedDemoPropertyIds?: number[];
  deletedDemoProjectIds?: string[];
};

const LOCAL_PREVIEW_WEB_API_BASE = String(process.env.EXPO_PUBLIC_LOCAL_WEB_API_BASE || '').replace(/\/+$/, '');

export async function getLocalPreviewWebApiData<T>(path: string): Promise<T | null> {
  if (!LOCAL_PREVIEW_WEB_API_BASE) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5_000);
  try {
    const response = await fetch(`${LOCAL_PREVIEW_WEB_API_BASE}${path}`, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!response.ok) return null;
    return await response.json() as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function getLocalPreviewProjectSettings(): Promise<Pick<MobileSettings, 'showProjectComingSoonCard'> | null> {
  return getLocalPreviewWebApiData<Pick<MobileSettings, 'showProjectComingSoonCard'>>('/mobile/settings');
}

export async function getMobileSettings(): Promise<MobileSettings> {
  return apiFetch<MobileSettings>('/api/mobile/settings', {}, false);
}

export async function setAdminDemoPropertiesHidden(
  ids: number[],
  hidden: boolean,
): Promise<number[]> {
  if (ids.length === 0) return [];
  const response = await apiFetch<{ hiddenDemoPropertyIds: number[] }>('/api/admin/demo-properties', {
    method: 'PATCH',
    body: JSON.stringify({ ids, hidden }),
  });
  return response.hiddenDemoPropertyIds;
}
export async function uploadImage(uri: string, filename = 'photo.jpg'): Promise<{ url: string }> {
  const form = new FormData();
  const uploadFile = await imageUploadFile(uri, filename);
  form.append('image', uploadFile.file, uploadFile.filename);
  const uploaded = await apiUpload<{ url: string }>('/api/upload/single', form);
  const url = resolveMediaUrl(uploaded.url);
  if (!url) throw new Error('The server did not return an uploaded photo URL.');
  return { ...uploaded, url };
}

export async function uploadVideo(uri: string, filename = 'video.mp4'): Promise<{ url: string }> {
  const form = new FormData();
  // Expo File implements Blob and can be streamed by expo/fetch. Passing the
  // older `{ uri, type, name }` React Native part throws on newer Android.
  form.append('video', new File(uri), filename);
  const uploaded = await apiUpload<{ url: string }>('/api/upload/video', form);
  const url = resolveMediaUrl(uploaded.url);
  if (!url) throw new Error('The server did not return an uploaded video URL.');
  return { ...uploaded, url };
}

function isUploadCompatibilityError(error: unknown): error is ApiRequestError {
  return error instanceof ApiRequestError
    // The legacy route uses the same media storage. Do not retry storage errors
    // or generic server failures: the same file can be written twice or fail twice.
    && ![
      'MEDIA_STORAGE_NOT_READY',
      'MEDIA_STORAGE_WRITE_FAILED',
      'UPLOAD_FILE_TOO_LARGE',
      'UPLOAD_FILE_INVALID',
      'UPLOAD_FORMAT_NOT_SUPPORTED',
    ].includes(error.code ?? '')
    && [400, 404, 415, 422].includes(error.status);
}

async function uploadImageToLegacyCollectionRoute(
  uri: string,
  filename: string,
): Promise<{ url: string }> {
  const form = new FormData();
  const uploadFile = await imageUploadFile(uri, filename);
  form.append('images', uploadFile.file, uploadFile.filename);
  const response = await apiUpload<{ urls?: string[]; url?: string }>('/api/upload', form);
  const url = response.urls?.[0] || response.url;
  if (!url) throw new Error('The server did not return an uploaded photo URL.');
  return { url: resolveMediaUrl(url) ?? url };
}

async function uploadListingImage(uri: string, filename: string): Promise<{ url: string }> {
  try {
    return await uploadImage(uri, filename);
  } catch (error: unknown) {
    // Older Hostinger deployments do not expose /api/upload/single, while
    // some Android multipart requests are rejected by that route. Retry the
    // same photo through the older collection endpoint as a one-file request.
    if (!isUploadCompatibilityError(error)) throw error;
    return uploadImageToLegacyCollectionRoute(uri, filename);
  }
}

export async function uploadMultipleImages(uris: string[]): Promise<string[]> {
  // Upload photos individually on mobile. A single multipart request containing
  // many Android content:// files is rejected by some deployed proxies/Multer
  // versions even though each file is valid. The server still receives the
  // same authenticated upload requests, but each request stays small and can
  // fall back to the legacy collection route.
  const uploaded: string[] = [];
  for (let index = 0; index < uris.length; index += 1) {
    const result = await uploadListingImage(uris[index], `photo_${index}.jpg`);
    uploaded.push(result.url);
  }
  return uploaded;
}

export async function uploadProfilePhoto(uri: string): Promise<{ url: string }> {
  const uploaded = await uploadImage(uri, `profile_${Date.now()}.jpg`);
  const saved = await apiFetch<{ url: string }>('/api/account/profile-photo', {
    method: 'PUT',
    body: JSON.stringify(uploaded),
  });
  const url = resolveMediaUrl(saved.url);
  if (!url) throw new Error('The server did not return a saved profile photo URL.');
  return { ...saved, url };
}

export async function uploadCoverPhoto(uri: string): Promise<{ url: string }> {
  const uploaded = await uploadImage(uri, `cover_${Date.now()}.jpg`);
  const saved = await apiFetch<{ url: string }>('/api/account/cover-photo', {
    method: 'PUT',
    body: JSON.stringify(uploaded),
  });
  const url = resolveMediaUrl(saved.url);
  if (!url) throw new Error('The server did not return a saved cover photo URL.');
  return { ...saved, url };
}

// ─── Properties CRUD (for agents / sellers posting listings) ──────────────────
export type CreatePropertyPayload = {
  title: string;
  type: string;
  status: string;
  listingStatus?: 'Active' | 'Pending' | 'Draft' | 'Paused' | 'Under Offer' | 'Sold' | 'Rented';
  price: number;
  area: number;
  areaUnit?: string;
  bedrooms?: number;
  bathrooms?: number;
  city: string;
  address?: string;
  description?: string;
  images?: string[];
  coverImage?: string | null;
  videoUrl?: string | null;
  amenities?: string[];
  lat?: number;
  lng?: number;
  tags?: string[];
  district?: string;
  tehsil?: string;
  locality?: string;
  province?: string;
  country?: string;
  postalCode?: string;
  placeId?: string;
  locationSource?: string;
  locationAccuracy?: number;
  features?: string[];
  documents?: string[];
  propertyDetails?: Record<string, unknown>;
  location?: ApiProperty['location'];
  media?: ApiProperty['media'];
  submissionState?: 'draft' | 'submitted';
};

export async function createProperty(payload: CreatePropertyPayload): Promise<ApiProperty> {
  const property = await apiFetch<ApiProperty>('/api/properties', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return normalizeApiProperty(property);
}

export async function updateProperty(id: number, payload: Partial<CreatePropertyPayload>): Promise<ApiProperty> {
  const property = await apiFetch<ApiProperty>(`/api/properties/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
  return normalizeApiProperty(property);
}

export async function updatePropertyListingStatus(
  id: number,
  listingStatus: NonNullable<CreatePropertyPayload['listingStatus']>,
): Promise<ApiProperty> {
  const property = await apiFetch<ApiProperty>(`/api/properties/${id}/listing-status`, {
    method: 'PATCH',
    body: JSON.stringify({ listingStatus }),
  });
  return normalizeApiProperty(property);
}

export async function deleteProperty(id: number): Promise<void> {
  await apiFetch(`/api/properties/${id}`, { method: 'DELETE' });
}

// Returns the logged-in user's own properties — ALL approval statuses (Pending/Active/Rejected)
export async function getMyProperties(): Promise<ApiProperty[]> {
  const properties = await apiFetch<ApiProperty[]>('/api/my-properties');
  return properties.map((property) => normalizeApiProperty(property));
}

// ─── Offers ───────────────────────────────────────────────────────────────────
export type ApiOffer = {
  id: number;
  propertyId: number;
  propertyTitle?: string;
  buyerName: string;
  buyerPhone: string;
  buyerEmail?: string;
  offerAmount: number;
  message?: string;
  status: 'pending' | 'accepted' | 'rejected' | 'countered';
  createdAt?: string;
};

export async function getOffers(propertyId?: number): Promise<ApiOffer[]> {
  const qs = propertyId ? `?propertyId=${propertyId}` : '';
  return apiFetch<ApiOffer[]>(`/api/offers${qs}`);
}

export async function createOffer(
  payload: Omit<ApiOffer, 'id' | 'status' | 'createdAt'>,
): Promise<ApiOffer> {
  return apiFetch<ApiOffer>('/api/offers', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateOffer(id: number, status: ApiOffer['status']): Promise<ApiOffer> {
  return apiFetch<ApiOffer>(`/api/offers/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export async function deleteOffer(id: number): Promise<void> {
  await apiFetch(`/api/offers/${id}`, { method: 'DELETE' });
}

// ─── Conversations & Messages ──────────────────────────────────────────────────
export type ApiConversation = {
  id: number;
  participants: number[];
  propertyId?: number;
  propertyTitle?: string;
  lastMessage?: string;
  lastMessageAt?: string;
  createdAt?: string;
  otherUserName?: string;
  otherUserPhone?: string;
};

export type ApiMessage = {
  id: number;
  conversationId: number;
  senderId: number;
  senderName?: string;
  text: string;
  createdAt: string;
};

export async function getConversations(): Promise<ApiConversation[]> {
  return apiFetch<ApiConversation[]>('/api/conversations');
}

export async function createConversation(payload: {
  participants: number[];
  propertyId?: number;
}): Promise<ApiConversation> {
  return apiFetch<ApiConversation>('/api/conversations', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function getMessages(conversationId: number): Promise<ApiMessage[]> {
  return apiFetch<ApiMessage[]>(`/api/conversations/${conversationId}/messages`);
}

export async function sendMessage(
  conversationId: number,
  payload: { senderId: number; text: string },
): Promise<ApiMessage> {
  return apiFetch<ApiMessage>(`/api/conversations/${conversationId}/messages`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function deleteConversation(id: number): Promise<void> {
  await apiFetch(`/api/conversations/${id}`, { method: 'DELETE' });
}

// ─── Blog ─────────────────────────────────────────────────────────────────────
export type ApiBlogPost = {
  id: number;
  title: string;
  slug?: string;
  excerpt?: string;
  content?: string;
  image?: string;
  author?: string;
  category?: string;
  tags?: string[];
  publishedAt?: string;
  createdAt?: string;
};

export async function getBlogPosts(
  params: { limit?: number; category?: string } = {},
): Promise<ApiBlogPost[]> {
  const qs = new URLSearchParams();
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.category) qs.set('category', params.category);
  return apiFetch<ApiBlogPost[]>(
    `/api/blog${qs.toString() ? `?${qs}` : ''}`,
    {},
    false,
  );
}

export async function getBlogPost(id: number): Promise<ApiBlogPost> {
  return apiFetch<ApiBlogPost>(`/api/blog/${id}`, {}, false);
}

// ─── Agents (public listing) ───────────────────────────────────────────────────
export type ApiAgent = {
  id: number | string;
  name: string;
  displayName?: string;
  phone?: string;
  email?: string;
  agency?: string;
  agencyName?: string;
  city?: string;
  specialization?: string;
  experience?: string;
  verificationStatus?: string;
  verified?: boolean;
  rating?: number;
  reviewCount?: number;
  years?: number;
  listings?: number;
  areas?: string[];
  color?: string;
  specialties?: string[];
  about?: string;
  photo?: string;
  profilePhoto?: string;
  coverPhoto?: string;
  createdAt?: string;
};

function resolveAgentPhoto(value?: string | null): string | undefined {
  return resolveMediaUrl(value);
}

export async function getAgents(
  params: { city?: string; limit?: number } = {},
): Promise<ApiAgent[]> {
  const qs = new URLSearchParams();
  if (params.city) qs.set('city', params.city);
  if (params.limit) qs.set('limit', String(params.limit));
  const { data: agents, apiBase } = await propertyFeedFetch<ApiAgent[]>(
    `/api/mobile-agents${qs.toString() ? `?${qs}` : ''}`,
    false,
  );
  return agents.map((agent) => ({
    ...agent,
    profilePhoto: resolveMediaUrlForBase(agent.profilePhoto || agent.photo, apiBase),
    photo: resolveMediaUrlForBase(agent.photo || agent.profilePhoto, apiBase),
    coverPhoto: resolveMediaUrlForBase(agent.coverPhoto, apiBase),
  }));
}

// ─── Admin operations ─────────────────────────────────────────────────────────
export type AdminStats = {
  totalProperties:  number;
  totalUsers:       number;
  totalAgents?:     number;
  totalInquiries?:  number;
  pendingApprovals?: number;
  activeListings?:  number;
  featuredListings?: number;
  pendingReports?:  number;
  totalReports?:    number;
  totalViews?:      number;
};

export async function getAdminStats(): Promise<AdminStats> {
  return apiFetch<AdminStats>('/api/admin/stats');
}

export type DeveloperAdminAnalytics = {
  projects: number;
  leads: number;
  units: number;
  generatedAt: string;
};

export async function getDeveloperAdminAnalytics(): Promise<DeveloperAdminAnalytics> {
  return apiFetch<DeveloperAdminAnalytics>('/api/admin/developer-analytics');
}

export async function getAdminProperties(
  params: { limit?: number; status?: string } = {},
): Promise<ApiProperty[]> {
  const qs = new URLSearchParams();
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.status) qs.set('status', params.status);
  const properties = await apiFetch<ApiProperty[]>(
    `/api/admin/properties${qs.toString() ? `?${qs}` : ''}`,
  );
  return properties.map((property) => normalizeApiProperty(property));
}

export async function verifyAdminProperty(id: number): Promise<void> {
  await apiFetch(`/api/admin/properties/${id}/verify`, { method: 'PATCH' });
}

export async function featureAdminProperty(id: number): Promise<void> {
  await apiFetch(`/api/admin/properties/${id}/feature`, { method: 'PATCH' });
}

export async function deleteAdminProperty(id: number): Promise<void> {
  await apiFetch(`/api/admin/properties/${id}`, { method: 'DELETE' });
}

export async function getAdminUsers(
  params: { limit?: number; role?: string } = {},
): Promise<ApiUser[]> {
  const qs = new URLSearchParams();
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.role) qs.set('role', params.role);
  return apiFetch<ApiUser[]>(
    `/api/admin/users${qs.toString() ? `?${qs}` : ''}`,
  );
}

export async function createAdminUser(payload: {
  name: string;
  email: string;
  phone?: string;
  city?: string;
  agencyName?: string;
  companyName?: string;
  password: string;
  role: 'User' | 'Agent' | 'Developer' | 'Admin';
}): Promise<ApiUser> {
  return apiFetch<ApiUser>('/api/users', { method: 'POST', body: JSON.stringify(payload) });
}

export async function updateAdminUser(
  userId: number,
  payload: Partial<Pick<ApiUser, 'name' | 'email' | 'phone' | 'city' | 'agencyName' | 'companyName' | 'status'>> & { password?: string },
): Promise<ApiUser> {
  return apiFetch<ApiUser>(`/api/users/${userId}`, { method: 'PUT', body: JSON.stringify(payload) });
}

export async function updateUserRole(userId: number, role: string): Promise<ApiUser> {
  return apiFetch<ApiUser>(`/api/admin/users/${userId}/role`, {
    method: 'PATCH',
    body: JSON.stringify({ role }),
  });
}

export async function setAgentCoverUploadAccess(userId: number, enabled: boolean): Promise<ApiUser> {
  return apiFetch<ApiUser>(`/api/admin/users/${userId}/agent-cover-access`, {
    method: 'PATCH',
    body: JSON.stringify({ enabled }),
  });
}

export async function deleteAdminUser(userId: number): Promise<void> {
  await apiFetch(`/api/admin/users/${userId}`, { method: 'DELETE' });
}

export type AgentAdminMessage = {
  id: string;
  senderId: number;
  senderRole: 'Agent' | 'Admin';
  senderName: string;
  text: string;
  createdAt: string;
};

export type AgentAdminThread = {
  id: string;
  agentUserId: number;
  agentName: string;
  agentEmail: string;
  messages: AgentAdminMessage[];
  lastMessage?: string;
  updatedAt: string;
  status: 'open' | 'closed';
};

export async function getAgentAdminThreads(): Promise<AgentAdminThread[]> {
  return apiFetch<AgentAdminThread[]>('/api/agent-admin-messages');
}

export async function sendAgentAdminMessage(text: string, threadId?: string): Promise<AgentAdminThread> {
  const path = threadId
    ? `/api/agent-admin-messages/${encodeURIComponent(threadId)}`
    : '/api/agent-admin-messages';
  return apiFetch<AgentAdminThread>(path, { method: 'POST', body: JSON.stringify({ text }) });
}

export type AgentProgressReport = {
  id: number;
  agentUserId: number;
  agentName: string;
  date: string;
  summary: string;
  leadsContacted: number;
  visitsCompleted: number;
  followUps: number;
  blockers: string;
  status: 'submitted' | 'reviewed' | 'needs_follow_up';
  adminNote?: string;
  submittedAt: string;
};

export async function getAgentProgressReports(): Promise<AgentProgressReport[]> {
  return apiFetch<AgentProgressReport[]>('/api/agent-progress');
}

export async function submitAgentProgressReport(report: Pick<
  AgentProgressReport,
  'date' | 'summary' | 'leadsContacted' | 'visitsCompleted' | 'followUps' | 'blockers'
>): Promise<AgentProgressReport> {
  return apiFetch<AgentProgressReport>('/api/agent-progress', {
    method: 'POST',
    body: JSON.stringify(report),
  });
}

export async function reviewAgentProgressReport(
  id: number,
  status: 'reviewed' | 'needs_follow_up',
  adminNote = '',
): Promise<AgentProgressReport> {
  return apiFetch<AgentProgressReport>(`/api/agent-progress/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ status, adminNote }),
  });
}

// ── Admin property actions ──────────────────────────────────────────────────
export async function approveProperty(id: number): Promise<void> {
  await apiFetch(`/api/properties/${id}/approve`, { method: 'PATCH' });
}
export async function rejectProperty(id: number, reason?: string): Promise<void> {
  await apiFetch(`/api/properties/${id}/reject`, {
    method: 'PATCH',
    body: JSON.stringify({ reason }),
  });
}
export async function requestPropertyChanges(id: number, reason: string): Promise<void> {
  await apiFetch(`/api/properties/${id}/request-changes`, {
    method: 'PATCH',
    body: JSON.stringify({ reason }),
  });
}
export async function resubmitProperty(id: number): Promise<void> {
  await apiFetch(`/api/properties/${id}/resubmit`, { method: 'PATCH' });
}
export type AdminPropertyReview = {
  property: ApiProperty;
  seller: { id: number; name?: string; role?: string; email?: string; phone?: string; agencyName?: string } | null;
  audit: ApiProperty['reviewHistory'];
};
export async function getAdminPropertyReview(id: number): Promise<AdminPropertyReview> {
  const review = await apiFetch<AdminPropertyReview>(`/api/admin/properties/${id}/review`);
  return { ...review, property: normalizeApiProperty(review.property) };
}
export async function toggleFeatureProperty(id: number, featured: boolean): Promise<void> {
  await apiFetch(`/api/admin/properties/${id}/feature`, {
    method: 'PATCH',
    body: JSON.stringify({ featured }),
  });
}

// ── Admin OTP login ──────────────────────────────────────────────────────────
export async function adminVerify(
  email: string, password: string,
): Promise<{ success: boolean; message?: string; user?: ApiUser; token?: string }> {
  return apiFetch('/api/auth/admin-verify', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  }, false);
}
export async function adminOtpLogin(
  email: string, otp: string,
): Promise<{ success: boolean; user?: ApiUser; token?: string }> {
  return apiFetch('/api/auth/admin-otp', {
    method: 'POST',
    body: JSON.stringify({ email, otp }),
  }, false);
}

// ── Admin reports ─────────────────────────────────────────────────────────────
export type AdminReport = {
  id: number; propertyId: number; reason: string; description?: string;
  status: 'Pending' | 'Resolved' | 'Dismissed';
  reportedAt: string; reporterName?: string;
};
export async function getAdminReports(status?: string): Promise<AdminReport[]> {
  const qs = status ? `?status=${status}` : '';
  return apiFetch<AdminReport[]>(`/api/admin/reports${qs}`);
}
export async function updateAdminReport(id: number, status: string, adminNote?: string): Promise<void> {
  await apiFetch(`/api/admin/reports/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ status, adminNote }),
  });
}

// ── Mobile settings ────────────────────────────────────────────────────────────
export async function updateMobileSettings(settings: Partial<MobileSettings>): Promise<void> {
  await apiFetch('/api/mobile/settings', {
    method: 'PUT',
    body: JSON.stringify(settings),
  });
}

// ── Broadcast push notification ────────────────────────────────────────────────
export async function sendBroadcastPush(
  title: string,
  body: string,
  data?: Record<string, string | number | boolean>,
): Promise<void> {
  await apiFetch('/api/mobile/push', {
    method: 'POST',
    body: JSON.stringify({ title, body, data }),
  });
}

// ── Admin banner management ────────────────────────────────────────────────────
export async function createBanner(payload: {
  category: 'homes' | 'commercial' | 'agriculture' | 'plots' | 'projects';
  title: string;
  subtitle?: string;
  eyebrow?: string;
  cta?: string;
  route?: string;
  ctaParams?: Record<string, string>;
  imageUrl: string;
}): Promise<{ success: boolean; banner?: BannerSlide }> {
  return apiFetch('/api/mobile/banners', {
    method: 'POST',
    body: JSON.stringify({ type: 'image', ...payload }),
  });
}
export async function deleteBanner(id: number): Promise<void> {
  await apiFetch(`/api/mobile/banners/${id}`, { method: 'DELETE' });
}
export async function toggleBanner(id: number): Promise<void> {
  await apiFetch(`/api/mobile/banners/${id}/toggle`, { method: 'PATCH' });
}
