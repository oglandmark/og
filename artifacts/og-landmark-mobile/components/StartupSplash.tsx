import React, { useCallback, useEffect, useRef } from 'react';
import { Image, Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import Svg, { Path, Rect } from 'react-native-svg';
import { useColors } from '@/hooks/useColors';

const splashLogo = require('@/assets/images/og-landmark-official-full-white.png');

export function StartupSplash({
  colors,
  overlay = false,
  onSplashReady,
}: {
  colors: ReturnType<typeof useColors>;
  overlay?: boolean;
  onSplashReady?: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const readyReported = useRef(false);
  const layoutReady = useRef(false);
  const logoReady = useRef(false);
  const nativeSplashHidePromise = useRef<Promise<void> | null>(null);
  const panelWidth = Math.min(width * 0.78, height * 0.36, 380);
  const logoWidth = panelWidth * 0.72;

  const hideNativeSplash = useCallback(() => {
    if (!nativeSplashHidePromise.current) {
      nativeSplashHidePromise.current = SplashScreen.hideAsync().catch(() => undefined);
    }
    return nativeSplashHidePromise.current;
  }, []);

  const reportSplashReady = useCallback(() => {
    if (readyReported.current || !layoutReady.current || !logoReady.current) return;
    readyReported.current = true;
    void hideNativeSplash().then(() => onSplashReady?.());
  }, [hideNativeSplash, onSplashReady]);
  const handleRootLayout = useCallback(() => {
    layoutReady.current = true;
    reportSplashReady();
  }, [reportSplashReady]);
  const handleLogoLoadEnd = useCallback(() => {
    logoReady.current = true;
    reportSplashReady();
  }, [reportSplashReady]);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    let active = true;
    let restoreNavigationBar: (() => void) | null = null;

    // Keep this native module out of the app's eager import graph. If it is
    // unavailable in a Play build, the startup splash must still render.
    void import('expo-navigation-bar')
      .then(async ({ setVisibilityAsync }) => {
        if (!active) return;
        try {
          await setVisibilityAsync('hidden');
          restoreNavigationBar = () => {
            try {
              void setVisibilityAsync('visible').catch(() => undefined);
            } catch {
              // The navigation bar is best-effort; never block app startup.
            }
          };
          if (!active) restoreNavigationBar();
        } catch {
          // Unsupported device/navigation mode must not prevent app startup.
        }
      })
      .catch(() => undefined);

    return () => {
      active = false;
      restoreNavigationBar?.();
    };
  }, []);

  const rootStyle = [
    styles.root,
    overlay && styles.overlay,
    { backgroundColor: colors.splashBackground },
  ];

  return (
    <View onLayout={handleRootLayout} style={rootStyle}>
      <StatusBar style="dark" hidden={Platform.OS !== 'web'} />
      <LinearGradient
        colors={[colors.splashPanelTop, colors.splashPanelMid, colors.splashPanelBottom]}
        locations={[0, 0.44, 1]}
        style={[
          styles.panel,
          {
            width: panelWidth,
            height: panelWidth * 2.16,
            borderRadius: panelWidth * 0.095,
            shadowColor: colors.splashPanelBottom,
          },
        ]}
      >
        <Svg
          pointerEvents="none"
          viewBox="0 0 320 692"
          preserveAspectRatio="none"
          style={styles.blueprint}
        >
          <Path
            d="M0 365h55v-68h43v-94h30v-70l32-34 32 34v70h30v95h43v67h22 M0 510h320 M74 297v68h24v-68z M130 203v-70l30-32 30 32v70 M224 365v-98h54v98 M0 452h50v-64h47v-23 M278 452h42"
            fill="none"
            stroke={colors.splashBackground}
            strokeOpacity={0.09}
            strokeWidth={1.5}
          />
          <Rect
            x="144"
            y="263"
            width="38"
            height="102"
            fill="none"
            stroke={colors.splashBackground}
            strokeOpacity={0.08}
            strokeWidth={1.5}
          />
          <Path
            d="M163 0v98 M0 585h92v-54h49v54h38v-34h60v34h81"
            fill="none"
            stroke={colors.splashBackground}
            strokeOpacity={0.07}
            strokeWidth={1.5}
          />
        </Svg>
        <Image
          source={splashLogo}
          resizeMode="contain"
          onLoadEnd={handleLogoLoadEnd}
          accessibilityLabel="OG Landmark logo"
          style={{ width: logoWidth, height: logoWidth * 847 / 1147 }}
        />
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  panel: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    elevation: 7,
    shadowOpacity: 0.18,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 12 },
  },
  blueprint: {
    ...StyleSheet.absoluteFill,
  },
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 200,
    elevation: 200,
  },
});
