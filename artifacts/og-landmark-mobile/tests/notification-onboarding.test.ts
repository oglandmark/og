import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  notificationIntroStorageKey,
  shouldShowNotificationIntro,
} from '../lib/notificationOnboarding';

const firstLoginOnHome = {
  isLoggedIn: true,
  isHome: true,
  platform: 'ios',
  hasSeen: false,
  permissionGranted: false,
  permissionSupported: true,
};

test('notification intro is eligible after a signed-in user reaches Home for the first time', () => {
  assert.equal(shouldShowNotificationIntro(firstLoginOnHome), true);
});

test('notification intro does not show again after the user responds', () => {
  assert.equal(shouldShowNotificationIntro({ ...firstLoginOnHome, hasSeen: true }), false);
});

test('notification intro requires Home, a signed-in user, and a supported native permission API', () => {
  assert.equal(shouldShowNotificationIntro({ ...firstLoginOnHome, isLoggedIn: false }), false);
  assert.equal(shouldShowNotificationIntro({ ...firstLoginOnHome, isHome: false }), false);
  assert.equal(shouldShowNotificationIntro({ ...firstLoginOnHome, platform: 'web' }), false);
  assert.equal(shouldShowNotificationIntro({ ...firstLoginOnHome, permissionSupported: false }), false);
});

test('notification intro skips users who already granted permission', () => {
  assert.equal(shouldShowNotificationIntro({ ...firstLoginOnHome, permissionGranted: true }), false);
});

test('notification intro dismissal is stored separately per signed-in account', () => {
  assert.equal(
    notificationIntroStorageKey(42),
    '@og-landmark/notification-intro-seen:42',
  );
});
