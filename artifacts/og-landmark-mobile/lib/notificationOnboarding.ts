export type NotificationIntroEligibility = {
  isLoggedIn: boolean;
  isHome: boolean;
  platform: string;
  registrationEligible: boolean;
  hasSeen: boolean;
  permissionGranted: boolean;
  permissionSupported: boolean;
};

export function notificationIntroEligibilityStorageKey(userId: string | number): string {
  return `@og-landmark/notification-intro-eligible:${userId}`;
}

export function notificationIntroStorageKey(userId: string | number): string {
  return `@og-landmark/notification-intro-seen:${userId}`;
}

export function shouldShowNotificationIntro({
  isLoggedIn,
  isHome,
  platform,
  registrationEligible,
  hasSeen,
  permissionGranted,
  permissionSupported,
}: NotificationIntroEligibility): boolean {
  return isLoggedIn
    && isHome
    && platform !== 'web'
    && registrationEligible
    && !hasSeen
    && !permissionGranted
    && permissionSupported;
}
