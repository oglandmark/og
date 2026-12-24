import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { normalizeNotificationPage } from '../lib/notificationData';
import { resolveNotificationDestination } from '../lib/notificationNavigation';

const server = readFileSync(new URL('../../og-landmark-web/server.js', import.meta.url), 'utf8');
const api = readFileSync(new URL('../lib/api.ts', import.meta.url), 'utf8');
const center = readFileSync(new URL('../app/notifications.tsx', import.meta.url), 'utf8');
const notificationNavigation = readFileSync(new URL('../lib/notificationNavigation.ts', import.meta.url), 'utf8');
const home = readFileSync(new URL('../app/(tabs)/index.tsx', import.meta.url), 'utf8');
const bell = readFileSync(new URL('../components/NotificationBell.tsx', import.meta.url), 'utf8');
const push = readFileSync(new URL('../lib/pushNotifications.ts', import.meta.url), 'utf8');
const profile = readFileSync(new URL('../app/(tabs)/profile.tsx', import.meta.url), 'utf8');
const preferences = readFileSync(new URL('../app/settings/notifications.tsx', import.meta.url), 'utf8');
const layout = readFileSync(new URL('../app/_layout.tsx', import.meta.url), 'utf8');
const pushPopup = readFileSync(new URL('../components/PushNotificationPopup.tsx', import.meta.url), 'utf8');
const laravelUser = readFileSync(new URL('../../api-server/laravel/app/Http/Controllers/Api/UserDashboardController.php', import.meta.url), 'utf8');
const laravelAdmin = readFileSync(new URL('../../api-server/laravel/app/Http/Controllers/Api/AdminController.php', import.meta.url), 'utf8');
const laravelRoutes = readFileSync(new URL('../../api-server/laravel/routes/api.php', import.meta.url), 'utf8');
const laravelTemplates = readFileSync(new URL('../../api-server/laravel/app/Services/OfficialPushNotificationTemplates.php', import.meta.url), 'utf8');
const laravelDigests = readFileSync(new URL('../../api-server/laravel/app/Services/ScheduledNotificationDigestService.php', import.meta.url), 'utf8');
const laravelConsole = readFileSync(new URL('../../api-server/laravel/routes/console.php', import.meta.url), 'utf8');

test('notification APIs are user scoped and support durable read/delete state', () => {
  assert.ok(server.includes("app.get('/api/notifications', requireAuth"));
  assert.match(server, /notificationCategoryForItem/);
  assert.match(server, /category: notificationCategoryForItem\(n\)/);
  assert.match(server, /Number\(n\.recipientUserId \?\? n\.userId\) === req\.currentUser\.id/);
  assert.match(server, /userDeletedAt: null/);
  assert.match(server, /notificationId/);
  assert.match(server, /eventKey/);
});

test('property and project events use preference-aware notification delivery', () => {
  assert.match(server, /usersForPropertyAlert/);
  assert.match(server, /usersForProjectAlert/);
  assert.match(server, /notificationPreferenceEnabled/);
  assert.match(server, /NEW_PROJECT/);
  assert.match(server, /PROPERTY_APPROVED/);
});

test('mobile notification contract includes pagination, preferences and deep links', () => {
  assert.match(api, /getNotificationUnreadCount/);
  assert.match(api, /markAllNotificationsRead/);
  assert.match(api, /updateNotificationPreferences/);
  assert.match(api, /normalizeNotificationPage\(response, options\)/);
  assert.match(center, /onEndReached/);
  assert.doesNotMatch(center, /markNotificationAsRead/);
  assert.match(notificationNavigation, /detailDestination\('property'/);
  assert.match(notificationNavigation, /announcementMatch/);
});

test('notification center accepts Laravel array responses and paginates safely', () => {
  const result = normalizeNotificationPage([
    { id: 11, userId: 7, message: 'Older property update', category: 'properties', read: true },
    { id: 12, userId: 7, message: 'New project update', category: 'projects', read: false },
    { id: 13, userId: 7, message: 'New property update', category: 'properties', read: false },
  ], { page: 1, limit: 1, category: 'properties' });

  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].notificationId, '11');
  assert.equal(result.items[0].title, 'Older property update');
  assert.equal(result.items[0].body, 'Older property update');
  assert.equal(result.total, 2);
  assert.equal(result.hasMore, true);
  assert.equal(result.unreadCount, 1);

  const paginated = normalizeNotificationPage({
    items: [
      { id: 14, title: 'Account update', category: 'account', isRead: false },
      { id: 15, title: 'Project update', category: 'projects', isRead: false },
    ],
    page: 3,
    limit: 10,
    total: 23,
    hasMore: true,
    unreadCount: 4,
  }, { page: 3, limit: 10, category: 'account' });
  assert.equal(paginated.page, 3);
  assert.deepEqual(paginated.items.map((item) => item.category), ['account']);
  assert.equal(paginated.total, 1);
  assert.equal(paginated.unreadCount, 1);

  const normalizedProperties = normalizeNotificationPage([
    { id: 16, title: 'Property submitted', type: 'PROPERTY_SUBMITTED', category: 'account' },
    { id: 20, title: 'Property update', category: 'Properties' },
    { id: 17, title: 'Visit update', category: 'visits' },
  ], { category: 'properties' });
  assert.equal(normalizedProperties.items.length, 2);
  assert.deepEqual(normalizedProperties.items.map((item) => item.category), ['properties', 'properties']);

  const allCategories = normalizeNotificationPage([
    { id: 18, title: 'Property update', category: 'properties' },
    { id: 19, title: 'Visit update', category: 'visits' },
  ], { category: 'all' });
  assert.equal(allCategories.items.length, 2);
});

test('notification taps resolve only to supported screens and prefer owner destinations', () => {
  assert.equal(
    resolveNotificationDestination({
      deepLink: '/my-properties',
      entityType: 'property',
      propertyId: 42,
    }),
    '/my-properties',
  );
  assert.equal(resolveNotificationDestination({ deepLink: '/(tabs)/home' }), '/(tabs)');
  assert.equal(resolveNotificationDestination({ deepLink: '/settings/profile' }), '/(tabs)/profile');
  assert.deepEqual(
    resolveNotificationDestination({ deepLink: '/property/42', propertyId: 7 }),
    { pathname: '/property/[id]', params: { id: '42' } },
  );
  assert.deepEqual(
    resolveNotificationDestination({ entityType: 'project', entityId: 19 }),
    { pathname: '/project/[id]', params: { id: '19' } },
  );
  assert.equal(resolveNotificationDestination({ deepLink: '/settings/profile-does-not-exist' }), null);
  assert.equal(resolveNotificationDestination({ deepLink: '/notifications' }), null);
});

test('notification center preserves data on failures and syncs read and delete counts', () => {
  assert.match(center, /setLoadError\(true\)/);
  assert.match(center, /notifications-retry-empty/);
  assert.match(center, /notifications-retry-banner/);
  assert.match(center, /setActionError\('Could not delete this notification/);
  assert.doesNotMatch(center, /setActionError\('Could not update this notification/);
  assert.match(center, /setUnreadCount\(\(value\) => Math\.max\(0, value - 1\)\)/);
  assert.match(center, /invalidateQueries\(\{ queryKey: \['notification-unread-count'\] \}\)/);
  assert.match(center, /notification-mark-all-read/);
  assert.match(center, /cardMain/);
  assert.doesNotMatch(center, /View ↗|View details/);
  assert.match(center, /notification-card-\$\{notificationKey\}/);
  assert.doesNotMatch(center, /markNotificationRead/);
  assert.doesNotMatch(center, /<Pressable[\s\S]{0,160}notification-card-/);
  assert.match(center, /<View\s+testID=\{`notification-card-\$\{notificationKey\}`\}/);
  assert.match(center, /<View style=\{styles\.cardMain\}>/);
  assert.match(center, /refreshControl=\{Platform\.OS === 'web' \? undefined/);
});

test('notification settings restore failed saves and explain digest delivery times', () => {
  assert.match(preferences, /useFocusEffect/);
  assert.match(preferences, /Could not load preferences/);
  assert.match(preferences, /setPreferences\(previous\)/);
  assert.match(preferences, /Your previous setting has been restored/);
  assert.match(preferences, /notification-preferences-save-error/);
  assert.match(preferences, /Daily updates arrive at 9:00am/);
  assert.match(preferences, /Weekly updates arrive Monday at 9:00am, Asia\/Karachi time/);
});

test('Laravel schedules daily and weekly digests without resending failed or delivered batches', () => {
  assert.match(laravelDigests, /Asia\/Karachi/);
  assert.match(laravelDigests, /setTime\(9, 0\)/);
  assert.match(laravelDigests, /pushDigestSentAt/);
  assert.match(laravelDigests, /pushDigestBatchId/);
  assert.match(laravelDigests, /deepLink' => '\/notifications'/);
  assert.match(laravelConsole, /ScheduledNotificationDigestService/);
  assert.match(laravelConsole, /everyMinute\(\)/);
});

test('home notification bell and notification center remain accessible to guests', () => {
  assert.match(home, /<NotificationBell compact \/>/);
  assert.match(home, /testID="home-discovery-top"[\s\S]*?<NotificationBell compact \/>/);
  assert.match(bell, /inverse \? colors\.splashWhite : colors\.action/);
  assert.match(bell, /!inverse && !compact && glassControlStyle/);
  assert.match(bell, /borderWidth: inverse \|\| compact \? 0 : 1/);
  assert.match(bell, /width: compact \? 44 : 42/);
  assert.match(bell, /height: compact \? 44 : 42/);
  assert.match(bell, /size=\{compact \? 22 : 19\}/);
  assert.doesNotMatch(home, /backgroundColor: colors\.surfaceTint, borderRadius: 13/);
  assert.match(bell, /router\.push\('\/notifications' as any\)/);
  assert.match(center, /Sign in to view notifications/);
  assert.match(center, /notification-sign-in/);
});

test('Home badge shows a branded unread count and refreshes after notifications arrive', () => {
  assert.match(bell, /queryKey: \['notification-unread-count', userId\]/);
  assert.match(bell, /AppState\.addEventListener/);
  assert.match(bell, /refetchInterval: isLoggedIn && userId \? 30_000 : false/);
  assert.match(bell, /colors\.marketplaceGold/);
  assert.match(bell, /colors\.splashWhite/);
  assert.match(bell, /unread > 99 \? '99\+' : unread/);
  assert.match(layout, /invalidateQueries\(\{ queryKey: \['notification-unread-count'\] \}\)/);
});

test('foreground pushes use the branded popup and retain system handling in the background', () => {
  assert.match(push, /shouldShowAlert: false/);
  assert.match(push, /shouldShowBanner: false/);
  assert.match(push, /addNotificationReceivedListener/);
  assert.match(push, /\['visits', 'OG Landmark — Visits'/);
  assert.match(push, /\['messages', 'OG Landmark — Messages'/);
  assert.match(push, /Properties/);
  assert.match(push, /Announcements/);
  assert.match(layout, /subscribeToReceivedNotifications/);
  assert.match(layout, /<PushNotificationPopup/);
  assert.match(pushPopup, /OG LANDMARK/);
  assert.match(pushPopup, /push-notification-open/);
  assert.match(pushPopup, /push-notification-dismiss/);
  assert.match(center, /load\(1, true, false\)/);
});

test('Profile exposes notification controls for visits and messages', () => {
  assert.match(profile, /<NotificationSettingsPanel/);
  assert.match(profile, /profile-enable-notifications/);
  assert.match(profile, /profile-manage-notification-preferences/);
  assert.match(profile, /listing updates, visit requests, messages/);
  assert.match(preferences, /key: 'visits'/);
  assert.match(preferences, /key: 'messages'/);
  assert.match(layout, /resolveNotificationDestination/);
  assert.match(notificationNavigation, /path === '\/my-properties'.*path\.startsWith\('\/my-properties\/'\)/);
});

test('Laravel registers tokens and sends scoped listing, visit, and message notifications', () => {
  assert.match(laravelRoutes, /\/users\/\{userId\}\/push-token/);
  assert.match(laravelRoutes, /\/mobile\/push/);
  assert.match(laravelUser, /payload\('PROPERTY_VISIT_REQUEST'/);
  assert.match(laravelUser, /NEW_MESSAGE/);
  assert.match(laravelUser, /notificationPreferences/);
  assert.match(laravelAdmin, /NEW_PROPERTY/);
  assert.match(laravelAdmin, /PROPERTY_APPROVAL/);
  assert.match(laravelTemplates, /'PROPERTY_APPROVAL'.*'PROPERTY_APPROVED'/);
  assert.match(laravelTemplates, /'ACCOUNT_VERIFIED'/);
  assert.match(laravelTemplates, /'WELCOME'/);
  assert.equal((laravelTemplates.match(/^\s*'[A-Z_]+'\s*=> \[/gm) ?? []).length, 22);
});
