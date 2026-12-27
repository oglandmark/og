import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  notificationIntroEligibilityStorageKey,
  notificationIntroStorageKey,
  shouldShowNotificationIntro,
} from '../lib/notificationOnboarding';

const authContext = readFileSync(
  new URL('../context/AuthContext.tsx', import.meta.url).pathname,
  'utf8',
);
const rootLayout = readFileSync(
  new URL('../app/_layout.tsx', import.meta.url).pathname,
  'utf8',
);

const newlyRegisteredUserOnHome = {
  isLoggedIn: true,
  isHome: true,
  platform: 'ios',
  registrationEligible: true,
  hasSeen: false,
  permissionGranted: false,
  permissionSupported: true,
};

test('notification intro is eligible once after a new user registers and reaches Home', () => {
  assert.equal(shouldShowNotificationIntro(newlyRegisteredUserOnHome), true);
});

test('existing users do not see the intro on login', () => {
  assert.equal(
    shouldShowNotificationIntro({ ...newlyRegisteredUserOnHome, registrationEligible: false }),
    false,
  );
});

test('notification intro does not show again after it is consumed', () => {
  assert.equal(shouldShowNotificationIntro({ ...newlyRegisteredUserOnHome, hasSeen: true }), false);
});

test('notification intro requires Home, a signed-in user, and a supported native permission API', () => {
  assert.equal(shouldShowNotificationIntro({ ...newlyRegisteredUserOnHome, isLoggedIn: false }), false);
  assert.equal(shouldShowNotificationIntro({ ...newlyRegisteredUserOnHome, isHome: false }), false);
  assert.equal(shouldShowNotificationIntro({ ...newlyRegisteredUserOnHome, platform: 'web' }), false);
  assert.equal(shouldShowNotificationIntro({ ...newlyRegisteredUserOnHome, permissionSupported: false }), false);
});

test('notification intro skips users who already granted permission', () => {
  assert.equal(shouldShowNotificationIntro({ ...newlyRegisteredUserOnHome, permissionGranted: true }), false);
});

test('notification intro dismissal is stored separately per signed-in account', () => {
  assert.equal(
    notificationIntroEligibilityStorageKey(42),
    '@og-landmark/notification-intro-eligible:42',
  );
  assert.equal(
    notificationIntroStorageKey(42),
    '@og-landmark/notification-intro-seen:42',
  );
});

test('new registrations arm the intro, which is consumed before display', () => {
  assert.equal(
    (authContext.match(/notificationIntroEligibilityStorageKey\(mapped\.id\)/g) ?? []).length,
    3,
  );
  assert.match(
    authContext,
    /if \(res\.isNewUser\) \{[\s\S]*?notificationIntroEligibilityStorageKey\(mapped\.id\)/,
  );
  assert.match(rootLayout, /AsyncStorage\.getItem\(eligibilityKey\)/);
  assert.match(rootLayout, /registrationEligible,/);
  assert.match(
    rootLayout,
    /if \(shouldShow\) \{[\s\S]*?setItem\(storageKey, 'seen'\)[\s\S]*?removeItem\(eligibilityKey\)[\s\S]*?setNotificationIntroVisible\(true\)/,
  );
});
