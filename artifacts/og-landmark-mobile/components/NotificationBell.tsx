import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { LocalizedText as Text } from '@/components/LocalizedText';
import { useAuth } from '@/context/AuthContext';
import { useFocusEffect, useRouter } from 'expo-router';
import { useColors } from '@/hooks/useColors';
import { NavyGradientSurface } from '@/components/NavyGradientSurface';
import { getNotificationUnreadCount } from '@/lib/api';
import { glassControlStyle } from '@/components/glassControls';

export function NotificationBell({ compact = false, inverse = false }: { compact?: boolean; inverse?: boolean }) {
  const colors = useColors();
  const router = useRouter();
  const { isLoggedIn } = useAuth();
  const [unread, setUnread] = useState(0);

  const refresh = useCallback(() => {
    if (!isLoggedIn) {
      setUnread(0);
      return;
    }
    void getNotificationUnreadCount().then(setUnread).catch(() => undefined);
  }, [isLoggedIn]);

  useFocusEffect(useCallback(() => {
    refresh();
    return undefined;
  }, [refresh]));

  useEffect(() => {
    if (!isLoggedIn) return undefined;
    const timer = setInterval(refresh, 30_000);
    return () => clearInterval(timer);
  }, [isLoggedIn, refresh]);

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
        <NavyGradientSurface style={[styles.count, { backgroundColor: colors.action }]}>
          <Text style={styles.countText}>{unread > 9 ? '9+' : unread}</Text>
        </NavyGradientSurface>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { borderRadius: 13, borderWidth: 1, alignItems: 'center', justifyContent: 'center', position: 'relative' },
  count: { position: 'absolute', top: -5, right: -5, minWidth: 17, height: 17, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  countText: { color: '#FFFDF7', fontFamily: 'Inter_700Bold', fontSize: 9, lineHeight: 11 },
});