import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  ApiRequestError,
  type SocialAuthPayload,
  adminOtpLogin,
  adminVerify,
  clearToken,
  getMe,
  getToken,
  loginWithAPI,
  loginWithSocial,
  logoutAPI,
  registerWithAPI,
  resendRegistrationEmail,
  verifyRegistrationEmail,
  resolveMediaUrl,
  setToken,
} from '@/lib/api';
import { clearLocalAccountData } from '@/lib/accountCleanup';
import { deactivatePushTokenForUser } from '@/lib/pushNotifications';
import { notificationIntroEligibilityStorageKey } from '@/lib/notificationOnboarding';

// `buyer` remains accepted only for cached sessions from older app versions.
export type Role = 'user' | 'buyer' | 'agent' | 'developer' | 'admin';

export type User = {
  id: string;
  name: string;
  username?: string;
  email: string;
  phone: string;
  role: Role;
  accountType?: 'user';
  city?: string;
  area?: string;
  purpose?: string;
  agencyName?: string;
  yearsExperience?: string;
  specializations?: string[];
  areasServed?: string[];
  companyName?: string;
  companyType?: string;
  registrationNo?: string;
  ntn?: string;
  address?: string;
  socialLink?: string;
  establishedYear?: string;
  businessAreas?: string[];
  website?: string;
  representativeName?: string;
  designation?: string;
  verificationStatus: 'pending' | 'verified' | 'rejected';
  joinedAt: string;
  authProvider?: string;
  googleId?: string;
  appleId?: string;
  avatarUrl?: string;
  profilePhoto?: string | null;
  coverPhoto?: string | null;
  agentCoverUploadEnabled?: boolean;
};

type AuthContextValue = {
  user: User | null;
  role: Role | null;
  isLoggedIn: boolean;
  isLoading: boolean;
  isAdmin: boolean;
  login: (user: User) => Promise<void>;
  loginAPI: (identifier: string, password: string) => Promise<{ success: boolean; error?: string }>;
  loginSocial: (payload: SocialAuthPayload) => Promise<{
    success: boolean;
    error?: string;
    code?: string;
    profileCompletionRequired?: boolean;
    identity?: { name?: string | null; email?: string | null };
  }>;
  loginAdmin: (email: string, password: string) => Promise<{ success: boolean; error?: string; otpRequired?: boolean }>;
  verifyAdminOtp: (email: string, otp: string) => Promise<{ success: boolean; error?: string }>;
  registerAPI: (payload: {
    name: string; username?: string; email?: string; password: string; phone: string; role: Role;
    confirmPassword?: string; agencyName?: string; companyName?: string; city?: string;
  }) => Promise<{ success: boolean; error?: string; pendingApproval?: boolean; pendingMessage?: string; verificationRequired?: boolean; email?: string }>;
  verifySignupEmail: (email: string, otp: string) => Promise<{ success: boolean; error?: string }>;
  resendSignupEmail: (email: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);
const STORAGE_KEY = '@og-landmark/user-v2';

function mapRole(r: string, permissions: string[] = []): Role {
  const low = (r || '').toLowerCase();
  if (low === 'admin' || permissions.includes('admin')) return 'admin';
  if (low === 'agent' || permissions.includes('agent')) return 'agent';
  if (low === 'developer' || permissions.includes('developer')) return 'developer';
  return 'user';
}

function mapApiUser(apiU: {
  id: number;
  name: string;
  username?: string;
  email: string;
  phone?: string;
  role: string;
  permissions?: string[];
  city?: string;
  agencyName?: string;
  companyName?: string;
  verificationStatus?: string;
  approvalStatus?: string;
  joinedDate?: string;
  authProvider?: string;
  googleId?: string;
  appleId?: string;
  avatarUrl?: string;
  profilePhoto?: string | null;
  coverPhoto?: string | null;
  agentCoverUploadEnabled?: boolean;
}): User {
  const apiStatus = apiU.role.toLowerCase() === 'agent'
    ? apiU.approvalStatus ?? apiU.verificationStatus
    : apiU.verificationStatus ?? apiU.approvalStatus;
  const approval = String(apiStatus ?? '').trim().toLowerCase();
  const verificationStatus: User['verificationStatus'] = ['approved', 'verified'].includes(approval)
    ? 'verified'
    : approval === 'rejected'
      ? 'rejected'
      : 'pending';

  return {
    id: String(apiU.id),
    name: apiU.name,
    username: apiU.username,
    email: apiU.email,
    phone: apiU.phone || '',
    role: mapRole(apiU.role, (apiU.permissions ?? []).map((permission) => permission.toLowerCase())),
    accountType: 'user',
    city: apiU.city,
    agencyName: apiU.agencyName,
    companyName: apiU.companyName,
    verificationStatus,
    joinedAt: apiU.joinedDate || new Date().toISOString(),
    authProvider: apiU.authProvider,
    googleId: apiU.googleId,
    appleId: apiU.appleId,
    avatarUrl: apiU.avatarUrl,
    profilePhoto: resolveMediaUrl(apiU.profilePhoto) ?? null,
    coverPhoto: apiU.coverPhoto,
    agentCoverUploadEnabled: apiU.agentCoverUploadEnabled === true,
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    // Never keep the entire app behind the startup splash while a stale
    // session check waits on a slow or unreachable API. A cached identity is
    // safe to render while the server check finishes; protected requests still
    // enforce the token on the API side.
    const startupWatchdog = setTimeout(() => {
      if (mounted) setIsLoading(false);
    }, 2500);

    (async () => {
      const [raw, token] = await Promise.all([
        AsyncStorage.getItem(STORAGE_KEY).catch(() => null),
        getToken(),
      ]);

      if (mounted && raw) {
        try {
          setUser(JSON.parse(raw) as User);
        } catch {
          setUser(null);
        }
      }

      // Cached identity is enough to render the shell. Validate the token in
      // the background so a slow API cannot keep the native splash/spinner up.
      if (mounted) setIsLoading(false);

      if (!token) {
        await AsyncStorage.removeItem(STORAGE_KEY).catch(() => undefined);
        if (mounted) {
          setUser(null);
        }
        return;
      }
      try {
        const apiU = await getMe();
        if (!mounted) return;
        const restored = mapApiUser(apiU);
        setUser(restored);
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(restored)).catch(() => undefined);
      } catch (error: unknown) {
        // A 401 means the token is definitely invalid/expired. For a
        // temporary network failure, keep the local identity but protected
        // API calls will still fail until connectivity returns.
        if (error instanceof ApiRequestError && error.status === 401) {
          await clearToken();
          await AsyncStorage.removeItem(STORAGE_KEY).catch(() => undefined);
          if (mounted) setUser(null);
        } else if (mounted && raw) {
          try { setUser(JSON.parse(raw) as User); } catch { setUser(null); }
        }
      }
    })().catch(() => {
      if (mounted) {
        setUser(null);
        setIsLoading(false);
      }
    });
    return () => {
      mounted = false;
      clearTimeout(startupWatchdog);
    };
  }, []);

  const login = useCallback(async (newUser: User) => {
    setUser(newUser);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(newUser)).catch(() => undefined);
  }, []);

  const loginAPI = useCallback(async (
    identifier: string,
    password: string,
  ): Promise<{ success: boolean; error?: string }> => {
    try {
      const res = await loginWithAPI(identifier, password);
      if (!res.user) return { success: false, error: 'Invalid credentials' };
      const mapped = mapApiUser(res.user);
      await login(mapped);
      if (res.token) await setToken(res.token);
      return { success: true };
    } catch (err: unknown) {
      return { success: false, error: err instanceof Error ? err.message : 'Login failed' };
    }
  }, [login]);

  // ── Admin: step 1 — verify credentials, triggers OTP email ──────────────────
  const loginAdmin = useCallback(async (
    email: string,
    password: string,
  ): Promise<{ success: boolean; error?: string; otpRequired?: boolean }> => {
    try {
      const res = await adminVerify(email, password);
      if (res.token && res.user) {
        const mapped = { ...mapApiUser(res.user), role: 'admin' as const, verificationStatus: 'verified' as const };
        await login(mapped);
        await setToken(res.token);
        return { success: true, otpRequired: false };
      }
      if (res.success) return { success: true, otpRequired: true };
      return { success: false, error: 'Invalid admin credentials' };
    } catch (err: unknown) {
      return { success: false, error: err instanceof Error ? err.message : 'Verification failed' };
    }
  }, [login]);

  // ── Admin: step 2 — verify OTP, complete login ───────────────────────────────
  const verifyAdminOtp = useCallback(async (
    email: string,
    otp: string,
  ): Promise<{ success: boolean; error?: string }> => {
    try {
      const res = await adminOtpLogin(email, otp);
      if (!res.success || !res.user) return { success: false, error: 'OTP verification failed' };
      const mapped = { ...mapApiUser(res.user), role: 'admin' as const, verificationStatus: 'verified' as const };
      await login(mapped);
      if (res.token) await setToken(res.token);
      return { success: true };
    } catch (err: unknown) {
      return { success: false, error: err instanceof Error ? err.message : 'OTP failed' };
    }
  }, [login]);

  const loginSocial = useCallback(async (
    payload: SocialAuthPayload,
  ): Promise<{
    success: boolean;
    error?: string;
    code?: string;
    profileCompletionRequired?: boolean;
    identity?: { name?: string | null; email?: string | null };
  }> => {
    try {
      const res = await loginWithSocial(payload);
      if (res.profileCompletionRequired) {
        return {
          success: false,
          profileCompletionRequired: true,
          identity: res.identity,
        };
      }
      if (!res.user || !res.token) return { success: false, error: res.error ?? 'Social login failed' };
      const mapped = { ...mapApiUser(res.user), verificationStatus: 'verified' as const };
      if (res.isNewUser) {
        await AsyncStorage.setItem(
          notificationIntroEligibilityStorageKey(mapped.id),
          'eligible',
        ).catch(() => undefined);
      }
      await login(mapped);
      return { success: true };
    } catch (err: unknown) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Social login failed',
        code: err instanceof ApiRequestError ? err.code : undefined,
      };
    }
  }, [login]);

  const registerAPI = useCallback(async (payload: {
    name: string; username?: string; email?: string; password: string; phone: string; role: Role;
    confirmPassword?: string; agencyName?: string; companyName?: string; city?: string;
  }): Promise<{ success: boolean; error?: string; pendingApproval?: boolean; pendingMessage?: string; verificationRequired?: boolean; email?: string }> => {
    try {
      const res = await registerWithAPI({ ...payload, role: 'User' });
      if (res.pending) {
        return { success: true, pendingApproval: true, pendingMessage: res.message ?? 'Your account is under review.' };
      }
      if ('verificationRequired' in res && res.verificationRequired) {
        return { success: true, verificationRequired: true, email: res.email };
      }
      if (!('user' in res) || !res.user) return { success: false, error: 'Registration failed' };
      const mapped = {
        ...mapApiUser(res.user),
        phone: res.user.phone || payload.phone || '',
        role: 'user' as const,
        accountType: 'user' as const,
        city: res.user.city || payload.city,
        agencyName: payload.agencyName,
        companyName: payload.companyName,
        verificationStatus: 'pending' as const,
      };
      await AsyncStorage.setItem(
        notificationIntroEligibilityStorageKey(mapped.id),
        'eligible',
      ).catch(() => undefined);
      await login(mapped);
      if (res.token) await setToken(res.token);
      return { success: true };
    } catch (err: unknown) {
      return { success: false, error: err instanceof Error ? err.message : 'Registration failed' };
    }
  }, [login]);

  const verifySignupEmail = useCallback(async (email: string, otp: string) => {
    try {
      const res = await verifyRegistrationEmail(email, otp);
      const mapped = {
        ...mapApiUser(res.user),
        phone: res.user.phone || '',
        role: 'user' as const,
        accountType: 'user' as const,
        verificationStatus: 'verified' as const,
      };
      await AsyncStorage.setItem(
        notificationIntroEligibilityStorageKey(mapped.id),
        'eligible',
      ).catch(() => undefined);
      await login(mapped);
      if (res.token) await setToken(res.token);
      return { success: true };
    } catch (err: unknown) {
      return { success: false, error: err instanceof Error ? err.message : 'Verification failed' };
    }
  }, [login]);

  const resendSignupEmail = useCallback(async (email: string) => {
    try {
      await resendRegistrationEmail(email);
      return { success: true };
    } catch (err: unknown) {
      return { success: false, error: err instanceof Error ? err.message : 'Unable to resend code' };
    }
  }, []);

  const logout = useCallback(async () => {
    if (user?.id) {
      await deactivatePushTokenForUser(user.id).catch((error: unknown) => {
        console.warn('[push] Could not deactivate this device token before logout.', error);
      });
    }
    setUser(null);
    await Promise.all([
      AsyncStorage.removeItem(STORAGE_KEY).catch(() => undefined),
      logoutAPI().catch(() => clearToken()),
      clearLocalAccountData(),
    ]);
  }, [user?.id]);

  const value = useMemo(
    () => ({
      user,
      role: user?.role ?? null,
      isLoggedIn: !!user,
      isAdmin: user?.role === 'admin',
      isLoading,
      login, loginAPI, loginSocial, loginAdmin, verifyAdminOtp, registerAPI, verifySignupEmail, resendSignupEmail, logout,
    }),
    [user, isLoading, login, loginAPI, loginSocial, loginAdmin, verifyAdminOtp, registerAPI, verifySignupEmail, resendSignupEmail, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
