import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import {
  useSafeAreaInsets as useNativeSafeAreaInsets,
  type EdgeInsets,
} from 'react-native-safe-area-context';

const ZERO_INSETS: EdgeInsets = { top: 0, right: 0, bottom: 0, left: 0 };

function readWebSafeAreaInsets(): EdgeInsets {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return ZERO_INSETS;
  }

  const probe = document.createElement('div');
  probe.style.cssText = [
    'position:fixed',
    'visibility:hidden',
    'pointer-events:none',
    'width:0',
    'height:0',
    'padding-top:env(safe-area-inset-top, 0px)',
    'padding-right:env(safe-area-inset-right, 0px)',
    'padding-bottom:env(safe-area-inset-bottom, 0px)',
    'padding-left:env(safe-area-inset-left, 0px)',
  ].join(';');
  document.documentElement.appendChild(probe);

  const computed = window.getComputedStyle(probe);
  const asPixels = (value: string) => {
    const pixels = Number.parseFloat(value);
    return Number.isFinite(pixels) ? pixels : 0;
  };
  const insets = {
    top: asPixels(computed.paddingTop),
    right: asPixels(computed.paddingRight),
    bottom: asPixels(computed.paddingBottom),
    left: asPixels(computed.paddingLeft),
  };
  probe.remove();
  return insets;
}

/**
 * Keep native safe-area measurements from the provider. Expo Router no longer
 * exposes web measurements through that provider, so read the browser's CSS
 * safe-area environment values after hydration instead.
 */
export function useSafeAreaInsets(): EdgeInsets {
  const nativeInsets = useNativeSafeAreaInsets();
  const [webInsets, setWebInsets] = useState<EdgeInsets>(ZERO_INSETS);

  useEffect(() => {
    if (Platform.OS !== 'web') return;

    const updateInsets = () => setWebInsets(readWebSafeAreaInsets());
    updateInsets();
    window.addEventListener('resize', updateInsets);
    window.addEventListener('orientationchange', updateInsets);

    return () => {
      window.removeEventListener('resize', updateInsets);
      window.removeEventListener('orientationchange', updateInsets);
    };
  }, []);

  return Platform.OS === 'web' ? webInsets : nativeInsets;
}
