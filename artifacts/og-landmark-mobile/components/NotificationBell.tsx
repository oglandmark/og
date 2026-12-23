import React, { useCallback, useEffect } from 'react';
import { AppState, Pressable, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { LocalizedText as Text } from '@/components/LocalizedText';
import { useAuth } from '@/context/AuthContext';
import { useFocusEffect, useRouter } from 'expo-router';
import { useColors } from '@/hooks/useColors';
import { NavyGradientSurface } from '@/components/NavyGradientSurface';
import { getNotificationUnreadCount } from '@/lib/api';
import { glassControlStyle } from '@/components/glassControls';
import { useQuery, useQueryClient } from '@tanstack/react-query';

export function NotificationBell({ compact = false, inverse = false }: { compact?: boolean; inverse?: boolean }) {
  const colors = useColors();
  const router = useRouter();
  const { isLoggedIn, user } = useAuth();
  const queryClient = useQueryClient();
  const userId = user?.id;
  const unreadQuery = useQuery({
    queryKey: ['notification-unread-count', userId],
    queryFn: getNotificationUnreadCount,
    enabled: isLoggedIn && Boolean(userId),
    refetchInterval: isLoggedIn && userId ? 30_000 : false,
    refetchIntervalInBackground: false,
  });
  const unread = isLoggedIn ? unreadQuery.data ?? 0 : 0;

  const refresh = useCallback(() => {
    if (!isLoggedIn || !userId) return;
    void queryClient.invalidateQueries({ queryKey: ['notification-unread-count', userId] });
  }, [isLoggedIn, queryClient, userId]);

  useFocusEffect(useCallback(() => {
    refresh();
    return undefined;
  }, [refresh]));

  useEffect(() => {
    if (!isLoggedIn || !userId) return undefined;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => subscription.remove();
  }, [isLoggedIn, refresh, userId]);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={unread > 0 ? `${unread} unread notifications` : 'Notifications'}
      testID="notification-bell"
      onPress={() => router.push('/notifications' as any)}
      style={({ pressed }) => [
        styles.button,
        !inverse && !compact && glassControlStyle(colors, 'secondary'),
        {
          width: compact ? 44 : 42,
          height: compact ? 44 : 42,
          borderWidth: inverse || compact ? 0 : 1,
          opacity: pressed ? 0.75 : 1,
        },
      ]}
    >
      <Feather name="bell" size={compact ? 22 : 19} color={inverse ? colors.splashWhite : colors.action} />
      {unread > 0 ? (
        <NavyGradientSurface
          style={[
            styles.count,
            { backgroundColor: colors.marketplaceNavy, borderColor: colors.marketplaceGold },
          ]}
        >
          <Text style={[styles.countText, { color: colors.splashWhite }]}>
            {unread > 99 ? '99+' : unread}
          </Text>
        </NavyGradientSurface>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { borderRadius: 13, borderWidth: 1, alignItems: 'center', justifyContent: 'center', position: 'relative' },
  count: { position: 'absolute', top: -5, right: -5, minWidth: 20, height: 20, borderRadius: 10, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  countText: { fontFamily: 'Inter_700Bold', fontSize: 9, lineHeight: 11 },
});