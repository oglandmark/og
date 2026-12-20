import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const ONBOARDING_COMPLETED_KEY = '@og-landmark/onboarding-completed-v1';
const PREVIEW_RESET_PARAM = 'resetOnboardingPreview';
const ONBOARDING_STORAGE_READ_TIMEOUT_MS = 5_000;

async function resetOnboardingForLocalPreview(): Promise<void> {
  if (!__DEV__ || Platform.OS !== 'web' || typeof window === 'undefined') return;

  const url = new URL(window.location.href);
  if (url.searchParams.get(PREVIEW_RESET_PARAM) !== '1') return;

  try {
    await AsyncStorage.removeItem(ONBOARDING_COMPLETED_KEY);
  } finally {
    url.searchParams.delete(PREVIEW_RESET_PARAM);
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
  }
}

export async function getOnboardingCompletion(): Promise<boolean> {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    await resetOnboardingForLocalPreview();
    return await Promise.race([
      AsyncStorage.getItem(ONBOARDING_COMPLETED_KEY).then((value) => value === 'true'),
      new Promise<boolean>((resolve) => {
        timeout = setTimeout(() => resolve(true), ONBOARDING_STORAGE_READ_TIMEOUT_MS);
      }),
    ]);
  } finally {
    if (timeout) clearTimeout(timeout);
  }
}

export async function markOnboardingComplete(): Promise<void> {
  await AsyncStorage.setItem(ONBOARDING_COMPLETED_KEY, 'true');
}
