import React, { useEffect } from 'react';
import { AppState, Platform, View } from 'react-native';
import { setAudioModeAsync } from 'expo-audio';
import type { NotificationResponse } from 'expo-notifications';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { BrandedAlertHost } from '@/components/BrandedAlertHost';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter';
import { PlayfairDisplay_500Medium, PlayfairDisplay_600SemiBold } from '@expo-google-fonts/playfair-display';
import { useFonts, type FontSource } from 'expo-font';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { LocalizedText as Text } from '@/components/LocalizedText';
import { StartupSplash } from '@/components/StartupSplash';
import { SavedProvider } from '@/context/SavedContext';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { DemoPropertyVisibilityProvider } from '@/context/DemoPropertyVisibilityContext';
import { LanguageProvider, useLanguage } from '@/context/LanguageContext';
import { useColors } from '@/hooks/useColors';
import {
  configurePushNotifications,
  clearLastNotificationResponse,
  getNotificationData,
  hasNotificationPermission,
  registerPushTokenForUser,
  subscribeToNotificationResponses,
} from '@/lib/pushNotifications';
import { markNotificationRead } from '@/lib/api';
import { getOnboardingCompletion } from '@/lib/onboarding';

SplashScreen.preventAutoHideAsync();
const queryClient = new QueryClient();
const STARTUP_SPLASH_DURATION_MS = 3_000;

function RootLayoutNav({ fontsReady }: { fontsReady: boolean }) {
  const colors = useColors();
  const { isRTL } = useLanguage();
  const { isLoggedIn, isLoading, user } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const [navigationReady, setNavigationReady] = React.useState(false);
  const [splashReady, setSplashReady] = React.useState(false);
  const [splashDurationElapsed, setSplashDurationElapsed] = React.useState(false);
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = React.useState<boolean | null>(null);
  const startupRouteHandled = React.useRef(false);
  const handledNotificationResponses = React.useRef(new Set<string>());
  const webDirectionProps = Platform.OS === 'web'
    ? ({ dir: isRTL ? 'rtl' : 'ltr' } as any)
    : {};

  const handleSplashReady = React.useCallback(() => setSplashReady(true), []);

  useEffect(() => {
    if (!splashReady) return;
    const splashTimer = setTimeout(
      () => setSplashDurationElapsed(true),
      STARTUP_SPLASH_DURATION_MS,
    );
    return () => clearTimeout(splashTimer);
  }, [splashReady]);

  useEffect(() => {
    let mounted = true;
    getOnboardingCompletion()
      .then((completed) => {
        if (mounted) setHasCompletedOnboarding(completed);
      })
      .catch((error: unknown) => {
        console.warn('[onboarding] Could not read completion status.', error);
        if (mounted) setHasCompletedOnboarding(true);
      });

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    let unsubscribe: () => void = () => {};
    const handleNotificationResponse = (response: NotificationResponse) => {
      const responseId = response.notification.request.identifier;
      if (handledNotificationResponses.current.has(responseId)) return;
      handledNotificationResponses.current.add(responseId);
      clearLastNotificationResponse().catch((error: unknown) => {
        console.warn('[push] Could not clear the handled notification response.', error);
      });

      const data = getNotificationData(response.notification);
      if (data.notificationId) {
        void markNotificationRead(String(data.notificationId)).catch(() => undefined);
      }
      const deepLink = typeof data.deepLink === 'string' ? data.deepLink : '';
      const propertyId = data.propertyId;

      if (deepLink.startsWith('/property/')) {
        router.push(deepLink as any);
      } else if (deepLink.startsWith('/project/')) {
        router.push(deepLink as any);
      } else if (deepLink.startsWith('/announcements/')) {
        router.push(deepLink as any);
      } else if (deepLink.startsWith('/agent/') || deepLink.startsWith('/admin/')) {
        router.push(deepLink as any);
      } else if (deepLink.startsWith('/my-properties')) {
        router.push(deepLink as any);
      } else if (deepLink.startsWith('/(tabs)/') || deepLink.startsWith('/settings/')) {
        router.push(deepLink as any);
      } else if (propertyId !== undefined && propertyId !== null && String(propertyId)) {
        router.push({
          pathname: '/property/[id]',
          params: { id: String(propertyId) },
        });
      } else {
        router.push('/notifications');
      }
    };

    const idleTask = requestIdleCallback(() => {
      void configurePushNotifications().catch((error: unknown) => {
        console.warn('[push] Could not configure push notifications.', error);
      });

      if (Platform.OS === 'web') return;
      subscribeToNotificationResponses(handleNotificationResponse)
        .then((cleanup) => {
          if (mounted) unsubscribe = cleanup;
          else cleanup();
        })
        .catch((error: unknown) => {
          console.warn('[push] Could not subscribe to notification responses.', error);
        });
    });

    return () => {
      mounted = false;
      cancelIdleCallback(idleTask);
      unsubscribe();
    };
  }, [router]);

  useEffect(() => {
    if (!user?.id || Platform.OS === 'web') return;
    let mounted = true;

    const syncPushTokenIfAllowed = async () => {
      try {
        // Push permission is opt-in. Never interrupt the main app flow with a
        // permission prompt or an error alert during startup.
        if (!(await hasNotificationPermission())) return;
        const result = await registerPushTokenForUser(user.id);
        if (!mounted) return;
        if (result.status !== 'registered' && result.status !== 'unsupported') {
          console.warn('[push] Push token was not registered.', result.status);
        }
      } catch (error: unknown) {
        console.warn('[push] Could not sync the existing notification permission.', error);
      }
    };

    const idleTask = requestIdleCallback(() => {
      void syncPushTokenIfAllowed();
    });

    const appStateSubscription = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active') return;
      void syncPushTokenIfAllowed();
    });

    return () => {
      mounted = false;
      cancelIdleCallback(idleTask);
      appStateSubscription.remove();
    };
  }, [user?.id]);

  useEffect(() => {
    if (isLoading || hasCompletedOnboarding === null) return;
    let navigationTimer: ReturnType<typeof setTimeout> | undefined;
    const finishNavigation = () => {
      navigationTimer = setTimeout(() => setNavigationReady(true), 120);
    };
    const inOnboarding = segments[0] === 'onboarding';
    const inAuth = segments[0] === '(auth)';
    const inAdmin = segments[0] === 'admin';
    const inKnownRoute = [
      '(tabs)', '(auth)', 'property', 'project', 'settings', 'agent',
        'post', 'admin', 'tools', 'notifications', 'announcements', 'my-properties',
    ].includes(segments[0] ?? '');

    if (inOnboarding) {
      startupRouteHandled.current = true;
      if (hasCompletedOnboarding) {
        router.replace('/(tabs)');
        finishNavigation();
      } else {
        setNavigationReady(true);
      }
      return () => {
        if (navigationTimer) clearTimeout(navigationTimer);
      };
    }

    if (!startupRouteHandled.current) {
      startupRouteHandled.current = true;
      const isHomeEntry = segments[0] === '(tabs)' || !inKnownRoute;
      if (!hasCompletedOnboarding && !inAuth && !inAdmin && isHomeEntry) {
        router.replace('/onboarding');
        finishNavigation();
        return () => {
          if (navigationTimer) clearTimeout(navigationTimer);
        };
      }
    }

    if (isLoggedIn && inAuth) {
      // Keep authenticated users out of login and reset-password screens.
      router.replace('/(tabs)');
      finishNavigation();
    } else if (inAdmin && (!isLoggedIn || user?.role !== 'admin')) {
      // Admin screens are never reachable by an unauthenticated user or by
      // a normal buyer/agent account, even if they manually enter the route.
      router.replace(isLoggedIn ? '/(tabs)' : '/(auth)/login');
      finishNavigation();
    } else if (!inKnownRoute) {
      // Once the first-run route is handled, unknown routes open Home.
      router.replace('/(tabs)');
      finishNavigation();
    } else {
      setNavigationReady(true);
    }

    return () => {
      if (navigationTimer) clearTimeout(navigationTimer);
    };
  }, [hasCompletedOnboarding, isLoggedIn, isLoading, segments, router, user?.role]);

  return (
    <View {...webDirectionProps} style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
        animation: Platform.OS === 'ios' ? 'slide_from_right' : 'none',
      }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="my-properties" options={{ headerShown: false }} />
        <Stack.Screen name="tools" options={{ headerShown: false }} />
        <Stack.Screen name="admin" options={{ headerShown: false }} />
        <Stack.Screen name="property/[id]" options={{ presentation: 'card' }} />
        <Stack.Screen name="project/[id]" options={{ presentation: 'card' }} />
        <Stack.Screen name="(auth)" options={{ presentation: 'card' }} />
        <Stack.Screen name="onboarding" options={{ headerShown: false, gestureEnabled: false }} />
      </Stack>
      {(isLoading || !navigationReady || !splashReady || !splashDurationElapsed) && (
        <StartupSplash
          colors={colors}
          overlay
          onSplashReady={handleSplashReady}
        />
      )}
      <BrandedAlertHost />
    </View>
  );
}

function DirectionalApp({ fontsReady }: { fontsReady: boolean }) {
  const { isRTL } = useLanguage();
  const webDirectionProps = Platform.OS === 'web'
    ? ({ dir: isRTL ? 'rtl' : 'ltr' } as any)
    : {};
  return (
    <View {...webDirectionProps} style={{ flex: 1 }}>
      <RootLayoutNav fontsReady={fontsReady} />
    </View>
  );
}

export default function RootLayout() {
  // Load bundled fonts on native and web so previews use the same brand
  // typography. The animated splash uses a system fallback while they load.
  const fontDefinitions: Record<string, FontSource> = {
    Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold,
    PlayfairDisplay_500Medium, PlayfairDisplay_600SemiBold,
  };
  const [fontsLoaded] = useFonts(fontDefinitions);

  // ── Set audio session ONCE at app startup so videos play with sound
  // even when iOS silent switch is off or no explicit user interaction yet.
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const idleTask = requestIdleCallback(() => {
      setAudioModeAsync({
        playsInSilentMode: true, // ignore iOS silent/mute switch
        allowsRecording: false,
        shouldPlayInBackground: false,
      }).catch(() => undefined);
    });
    return () => cancelIdleCallback(idleTask);
  }, []);
  return (
    <>
      <StatusBar style="dark" />
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <ErrorBoundary>
          <QueryClientProvider client={queryClient}>
            <LanguageProvider>
              <AuthProvider>
                <DemoPropertyVisibilityProvider>
                  <SavedProvider>
                    <GestureHandlerRootView style={{ flex: 1 }}>
                      <KeyboardProvider>
                        <DirectionalApp fontsReady={fontsLoaded} />
                      </KeyboardProvider>
                    </GestureHandlerRootView>
                  </SavedProvider>
                </DemoPropertyVisibilityProvider>
              </AuthProvider>
            </LanguageProvider>
          </QueryClientProvider>
        </ErrorBoundary>
      </SafeAreaProvider>
    </>
  );
}
