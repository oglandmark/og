export type NotificationIntroEligibility = {
  isLoggedIn: boolean;
  isHome: boolean;
  platform: string;
  hasSeen: boolean;
  permissionGranted: boolean;
  permissionSupported: boolean;
};

export function notificationIntroStorageKey(userId: string | number): string {
  return `@og-landmark/notification-intro-seen:${userId}`;
}

export function shouldShowNotificationIntro({
  isLoggedIn,
  isHome,
  platform,
  hasSeen,
  permissionGranted,
  permissionSupported,
}: NotificationIntroEligibility): boolean {
  return isLoggedIn
    && isHome
    && platform !== 'web'
    && !hasSeen
    && !permissionGranted
    && permissionSupported;
}
