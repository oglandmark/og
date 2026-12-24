import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator, FlatList, Platform, Pressable, ScrollView, StyleSheet, View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from '@/hooks/useAppSafeAreaInsets';
import { LocalizedText as Text } from '@/components/LocalizedText';
import { useAuth } from '@/context/AuthContext';
import { useColors } from '@/hooks/useColors';
import { BrandedRefreshControl } from '@/components/BrandedRefreshControl';
import { glassControlStyle } from '@/components/glassControls';
import {
  deleteNotification,
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type AppNotification,
  type NotificationCategory,
} from '@/lib/api';
import { subscribeToReceivedNotifications } from '@/lib/pushNotifications';
import { resolveNotificationDestination } from '@/lib/notificationNavigation';
import { NavyGradientSurface } from '@/components/NavyGradientSurface';
import { NavyGradientPressable } from '@/components/NavyGradientPressable';

const filters: Array<{ key: NotificationCategory | 'all'; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'properties', label: 'Properties' },
  { key: 'projects', label: 'Projects' },
  { key: 'visits', label: 'Visits' },
  { key: 'messages', label: 'Messages' },
  { key: 'announcements', label: 'Announcements' },
  { key: 'promotional', label: 'Promotional' },
  { key: 'account', label: 'Account' },
  { key: 'system', label: 'System' },
];

function relativeTime(value: string) {
  const diff = Math.max(0, Date.now() - new Date(value).getTime());
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  if (hours < 48) return 'Yesterday';
  return new Date(value).toLocaleDateString('en-PK', { day: 'numeric', month: 'short' });
}

function notificationIcon(item: AppNotification): keyof typeof Feather.glyphMap {
  if (item.category === 'properties') return 'home';
  if (item.category === 'projects') return 'layers';
  if (item.category === 'visits') return 'calendar';
  if (item.category === 'messages') return 'message-square';
  if (item.category === 'announcements' || item.category === 'promotional') return 'speaker';
  if (item.category === 'account') return 'shield';
  return 'bell';
}

function notificationCategoryLabel(category: NotificationCategory): string {
  if (category === 'promotional') return 'Offers';
  return category.charAt(0).toUpperCase() + category.slice(1);
}

export default function NotificationsScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isLoggedIn } = useAuth();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<NotificationCategory | 'all'>('all');
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [page, setPage] = useState(1);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const load = useCallback(async (nextPage = 1, replace = true, showLoading = true) => {
    setLoadError(false);
    if (nextPage === 1) {
      if (showLoading) setLoading(true);
    } else {
      setLoadingMore(true);
    }
    try {
      const result = await getNotifications(undefined, { page: nextPage, category: filter });
      setItems((previous) => replace ? result.items : [...previous, ...result.items]);
      setPage(result.page);
      setHasMore(result.hasMore);
      setUnreadCount(result.unreadCount);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
      setLoadingMore(false);
    }
  }, [filter]);

  useFocusEffect(useCallback(() => {
    if (!isLoggedIn) {
      setItems([]);
      setUnreadCount(0);
      setLoading(false);
      setRefreshing(false);
      return undefined;
    }
    let active = true;
    let unsubscribe = () => {};
    void load(1, true);
    void subscribeToReceivedNotifications(() => {
      if (active) void load(1, true, false);
    }).then((cleanup) => {
      if (active) unsubscribe = cleanup;
      else cleanup();
    }).catch((error: unknown) => {
      console.warn('[notifications] Could not subscribe to foreground pushes.', error);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [isLoggedIn, load]));

  const openNotification = async (item: AppNotification) => {
    if (!item.isRead && !item.read) {
      try {
        await markNotificationRead(item.notificationId || item.id);
        const notificationKey = String(item.notificationId || item.id);
        setUnreadCount((value) => Math.max(0, value - 1));
        setItems((current) => current.map((entry) =>
          String(entry.notificationId || entry.id) === notificationKey
            ? { ...entry, isRead: true, read: true }
            : entry
        ));
        void queryClient.invalidateQueries({ queryKey: ['notification-unread-count'] });
        setActionError(null);
      } catch {
        setActionError('Could not update this notification. It will stay unread until the change is saved.');
      }
    }
    const destination = resolveNotificationDestination(item);
    if (destination) router.push(destination as never);
  };

  const markAllRead = async () => {
    if (markingAll || unreadCount === 0) return;
    setMarkingAll(true);
    setActionError(null);
    try {
      await markAllNotificationsRead(filter);
      setItems((current) => current.map(item => ({ ...item, isRead: true, read: true })));
      setUnreadCount(0);
      void queryClient.invalidateQueries({ queryKey: ['notification-unread-count'] });
    } catch {
      setActionError('Could not mark notifications as read. Please try again.');
    } finally {
      setMarkingAll(false);
    }
  };

  const removeNotification = async (item: AppNotification) => {
    const notificationKey = String(item.notificationId || item.id);
    if (deletingId) return;
    setDeletingId(notificationKey);
    setActionError(null);
    try {
      await deleteNotification(item.notificationId || item.id);
      setItems((current) => current.filter((entry) =>
        String(entry.notificationId || entry.id) !== notificationKey
      ));
      if (!item.isRead && !item.read) {
        setUnreadCount((value) => Math.max(0, value - 1));
      }
      void queryClient.invalidateQueries({ queryKey: ['notification-unread-count'] });
    } catch {
      setActionError('Could not delete this notification. Please try again.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleFilter = (next: NotificationCategory | 'all') => {
    setFilter(next);
    setItems([]);
    setPage(1);
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 0) + 12, backgroundColor: colors.background }]}>
        <Pressable accessibilityLabel="Back" onPress={() => router.back()} style={[styles.iconButton, glassControlStyle(colors, 'secondary')]}>
          <Feather name="arrow-left" size={20} color={colors.foreground} />
        </Pressable>
        <View style={styles.titleWrap}>
          <Text style={[styles.eyebrow, { color: colors.action }]}>OG LANDMARK</Text>
          <Text style={[styles.title, { color: colors.foreground }]}>Notifications</Text>
        </View>
        {isLoggedIn ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Mark all notifications as read"
            accessibilityState={{ disabled: markingAll || unreadCount === 0 }}
            testID="notification-mark-all-read"
            disabled={markingAll || unreadCount === 0}
            onPress={() => { void markAllRead(); }}
            style={[styles.markAll, glassControlStyle(colors, 'secondary'), { opacity: markingAll || unreadCount === 0 ? 0.5 : 1 }]}
          >
            {markingAll
              ? <ActivityIndicator size="small" color={colors.action} />
              : <Feather name="check-circle" size={17} color={colors.action} />}
          </Pressable>
        ) : <View style={{ width: 38, height: 38 }} />}
      </View>

      {isLoggedIn ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[styles.filterRow, { borderBottomColor: colors.border }]} contentContainerStyle={styles.filterRowContent}>
          {filters.map((entry) => (
            <Pressable
              key={entry.key}
              accessibilityRole="button"
              accessibilityState={{ selected: filter === entry.key }}
              testID={`notification-filter-${entry.key}`}
              onPress={() => handleFilter(entry.key)}
              style={[styles.filter, glassControlStyle(colors, filter === entry.key ? 'selected' : 'secondary')]}
            >
              <Text style={[styles.filterText, { color: filter === entry.key ? colors.selectionForeground : colors.mutedForeground }]}>
                {entry.label}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}

      {loadError && items.length > 0 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Retry loading notifications"
          testID="notifications-retry-banner"
          onPress={() => { void load(1, true); }}
          style={[styles.errorBanner, { backgroundColor: colors.secondary, borderColor: colors.border }]}
        >
          <Feather name="alert-circle" size={16} color={colors.destructive} />
          <Text style={[styles.errorText, { color: colors.foreground }]}>Could not refresh notifications. Tap to retry.</Text>
          <Feather name="refresh-cw" size={15} color={colors.action} />
        </Pressable>
      ) : null}
      {actionError ? (
        <View testID="notifications-action-error" style={[styles.errorBanner, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
          <Feather name="alert-circle" size={16} color={colors.destructive} />
          <Text style={[styles.errorText, { color: colors.foreground }]}>{actionError}</Text>
        </View>
      ) : null}

      {!isLoggedIn ? (
        <View style={styles.center} testID="notification-signin-required">
          <View style={[styles.emptyIcon, { backgroundColor: colors.secondary }]}>
            <Feather name="bell" size={26} color={colors.action} />
          </View>
          <Text style={[styles.emptyTitle, { color: colors.foreground }]}>Sign in to view notifications</Text>
          <Text style={[styles.centerText, { color: colors.mutedForeground }]}>
            Sign in to see your property alerts, project updates and important announcements.
          </Text>
          <NavyGradientPressable
            accessibilityRole="button"
            accessibilityLabel="Sign in to view your notifications"
            testID="notification-sign-in"
            onPress={() => router.push('/(auth)/login' as any)}
            style={[styles.signInButton, glassControlStyle(colors, 'action')]}
          >
            <Feather name="log-in" size={16} color={colors.actionForeground} />
            <Text style={[styles.signInText, { color: colors.actionForeground }]}>Sign in</Text>
          </NavyGradientPressable>
        </View>
      ) : loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.action} size="large" />
          <Text style={[styles.centerText, { color: colors.mutedForeground }]}>Loading your updates…</Text>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => String(item.notificationId || item.id)}
          scrollEnabled={items.length > 0}
          contentContainerStyle={[styles.list, items.length === 0 && styles.emptyList, { paddingBottom: insets.bottom + 24 }]}
          ListHeaderComponent={items.length > 0 ? (
            <View style={styles.listHeading}>
              <View>
                <Text style={[styles.listEyebrow, { color: colors.mutedForeground }]}>YOUR ACTIVITY</Text>
                <Text style={[styles.listTitle, { color: colors.foreground }]}>Recent updates</Text>
              </View>
              {unreadCount > 0 ? (
                  <View style={[styles.unreadPill, { backgroundColor: colors.card, borderColor: colors.actionSoft }]}>
                  <Text style={[styles.unreadPillText, { color: colors.action }]}>
                    {unreadCount} unread
                  </Text>
                </View>
              ) : null}
            </View>
          ) : undefined}
          refreshControl={Platform.OS === 'web' ? undefined : <BrandedRefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); void load(1, true, false); }} />}
          onEndReached={() => {
            if (hasMore && !loadingMore) void load(page + 1, false);
          }}
          onEndReachedThreshold={0.4}
          ListEmptyComponent={(
            <View style={styles.center}>
              <View style={[styles.emptyIcon, { backgroundColor: colors.secondary }]}>
                <Feather name={loadError ? 'alert-circle' : 'bell-off'} size={26} color={loadError ? colors.destructive : colors.action} />
              </View>
              <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
                {loadError ? 'Could not load notifications' : filter === 'all' ? 'No notifications yet' : 'No updates in this category'}
              </Text>
              <Text style={[styles.centerText, { color: colors.mutedForeground }]}>
                {loadError
                  ? 'Check your connection and try again.'
                  : filter === 'all'
                    ? 'New property listings, projects and important updates will appear here.'
                    : 'New updates in this category will appear here.'}
              </Text>
              {loadError ? (
                <NavyGradientPressable
                  accessibilityRole="button"
                  testID="notifications-retry-empty"
                  onPress={() => { void load(1, true); }}
                  style={[styles.retryButton, glassControlStyle(colors, 'action')]}
                >
                  <Feather name="refresh-cw" size={15} color={colors.actionForeground} />
                  <Text style={[styles.retryText, { color: colors.actionForeground }]}>Try again</Text>
                </NavyGradientPressable>
              ) : null}
            </View>
          )}
          ListFooterComponent={loadingMore ? <ActivityIndicator color={colors.action} style={{ marginVertical: 14 }} /> : undefined}
          renderItem={({ item }) => {
            const notificationKey = String(item.notificationId || item.id);
            const isUnread = !item.isRead && !item.read;
            return (
              <View
                style={[
                  styles.card,
                  {
                    backgroundColor: colors.card,
                    borderColor: isUnread ? colors.actionSoft : colors.border,
                    borderLeftColor: isUnread ? colors.action : colors.border,
                    shadowColor: colors.shadow,
                  },
                ]}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Open notification: ${item.title}`}
                  testID={`notification-open-${notificationKey}`}
                  onPress={() => { void openNotification(item); }}
                  style={({ pressed }) => [styles.cardMain, { opacity: pressed ? 0.82 : 1 }]}
                >
                  <NavyGradientSurface style={[styles.cardIcon, { backgroundColor: colors.actionSoft }]}>
                    <Feather name={notificationIcon(item)} size={18} color={colors.action} />
                  </NavyGradientSurface>
                  <View style={styles.cardBody}>
                    <View style={styles.cardMeta}>
                      <Text style={[styles.categoryLabel, { color: colors.action }]}>
                        {notificationCategoryLabel(item.category)}
                      </Text>
                      <View style={[styles.metaSeparator, { backgroundColor: colors.mutedForeground }]} />
                      <Text style={[styles.time, { color: colors.mutedForeground }]}>{relativeTime(item.createdAt)}</Text>
                    </View>
                    <View style={styles.cardHeading}>
                      <Text style={[styles.cardTitle, { color: colors.foreground, fontFamily: isUnread ? 'Inter_700Bold' : 'Inter_500Medium' }]} numberOfLines={2}>
                        {item.title}
                      </Text>
                      {isUnread ? <NavyGradientSurface style={[styles.dot, { backgroundColor: colors.action }]} /> : null}
                    </View>
                    <Text style={[styles.cardMessage, { color: colors.mutedForeground }]} numberOfLines={3}>{item.body || item.message}</Text>
                    <View style={styles.cardFooter}>
                      <Text style={[styles.readState, { color: isUnread ? colors.action : colors.mutedForeground }]}>
                        {isUnread ? 'New update' : 'Notification'}
                      </Text>
                      {resolveNotificationDestination(item) ? (
                        <View style={[styles.viewAction, { backgroundColor: colors.card, borderColor: colors.actionSoft }]}>
                          <Text style={[styles.viewActionText, { color: colors.action }]}>View details</Text>
                          <Feather name="arrow-up-right" size={13} color={colors.action} />
                        </View>
                      ) : null}
                    </View>
                  </View>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Delete notification"
                  accessibilityState={{ disabled: deletingId !== null }}
                  testID={`notification-delete-${notificationKey}`}
                  hitSlop={8}
                  disabled={deletingId !== null}
                  onPress={() => { void removeNotification(item); }}
                  style={[styles.deleteButton, glassControlStyle(colors, 'secondary')]}
                >
                  {deletingId === notificationKey
                    ? <ActivityIndicator size="small" color={colors.action} />
                    : <Feather name="trash-2" size={14} color={colors.mutedForeground} />}
                </Pressable>
              </View>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingBottom: 14, gap: 12 },
  iconButton: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  titleWrap: { flex: 1 },
  eyebrow: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 1.4 },
  title: { fontFamily: 'PlayfairDisplay_600SemiBold', fontSize: 25, marginTop: 1 },
  markAll: { width: 38, height: 38, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  deleteButton: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  filterRow: { maxHeight: 54, borderBottomWidth: 1 },
  filterRowContent: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 18, paddingBottom: 10 },
  filter: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 },
  filterText: { fontFamily: 'Inter_600SemiBold', fontSize: 11 },
  errorBanner: { flexDirection: 'row', alignItems: 'center', gap: 9, marginHorizontal: 16, marginTop: 12, padding: 12, borderRadius: 12, borderWidth: 1 },
  errorText: { flex: 1, fontFamily: 'Inter_500Medium', fontSize: 11, lineHeight: 16 },
  list: { padding: 16, gap: 12 },
  emptyList: { flexGrow: 1 },
  listHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 },
  listEyebrow: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 1.4 },
  listTitle: { fontFamily: 'Inter_700Bold', fontSize: 17, marginTop: 3 },
  unreadPill: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 7 },
  unreadPillText: { fontFamily: 'Inter_600SemiBold', fontSize: 10 },
  card: {
    borderRadius: 20, padding: 15, borderWidth: 1, borderLeftWidth: 3,
    flexDirection: 'row', alignItems: 'flex-start', gap: 10,
    shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.06, shadowRadius: 10, elevation: 2,
  },
  cardMain: { flex: 1, flexDirection: 'row', gap: 12 },
  cardIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  cardBody: { flex: 1 },
  cardMeta: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 5 },
  categoryLabel: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 0.7 },
  metaSeparator: { width: 3, height: 3, borderRadius: 2 },
  cardHeading: { flexDirection: 'row', alignItems: 'flex-start', gap: 7 },
  cardTitle: { flex: 1, fontSize: 15, lineHeight: 20 },
  cardMessage: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 18, marginTop: 6 },
  cardFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 12 },
  time: { fontFamily: 'Inter_400Regular', fontSize: 10 },
  readState: { fontFamily: 'Inter_600SemiBold', fontSize: 10 },
  viewAction: { flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 7 },
  viewActionText: { fontFamily: 'Inter_600SemiBold', fontSize: 10 },
  dot: { width: 7, height: 7, borderRadius: 4, marginTop: 6 },
  center: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, flex: 1 },
  centerText: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 10 },
  emptyIcon: { width: 62, height: 62, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontFamily: 'Inter_700Bold', fontSize: 16, marginTop: 16 },
  retryButton: { minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: 12, paddingHorizontal: 16, marginTop: 16 },
  retryText: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  signInButton: { minHeight: 44, borderRadius: 13, paddingHorizontal: 18, marginTop: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  signInText: { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
});