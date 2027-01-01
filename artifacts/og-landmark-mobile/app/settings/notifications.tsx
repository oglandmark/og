import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from '@/hooks/useAppSafeAreaInsets';
import { LocalizedText as Text } from '@/components/LocalizedText';
import { useColors } from '@/hooks/useColors';
import { glassControlStyle } from '@/components/glassControls';
import { NavyGradientPressable } from '@/components/NavyGradientPressable';
import { getNotificationPreferences, updateNotificationPreferences, type NotificationPreferences } from '@/lib/api';
import { cities } from '@/lib/cities';
import { NavyGradientSurface } from '@/components/NavyGradientSurface';

const options: Array<{ key: keyof NotificationPreferences; title: string; description: string }> = [
  { key: 'properties', title: 'Property alerts', description: 'New listings and saved-search matches' },
  { key: 'projects', title: 'New projects', description: 'Residential and commercial project updates' },
  { key: 'visits', title: 'Scheduled visits', description: 'New visit requests and booking updates' },
  { key: 'messages', title: 'Messages', description: 'Direct messages and conversation replies' },
  { key: 'announcements', title: 'Announcements', description: 'Important OG Landmark news and updates' },
  { key: 'promotional', title: 'Promotional', description: 'Offers, campaigns and market opportunities' },
  { key: 'account', title: 'Account & security', description: 'Listing approvals and security activity' },
  { key: 'system', title: 'System', description: 'Maintenance and product updates' },
];

export default function NotificationPreferencesScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [preferences, setPreferences] = useState<NotificationPreferences | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [saveError, setSaveError] = useState(false);

  const loadPreferences = useCallback(async () => {
    setLoadError(false);
    setLoading(true);
    try {
      setPreferences(await getNotificationPreferences());
    } catch {
      setPreferences(null);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    void loadPreferences();
  }, [loadPreferences]));

  const savePreference = async (
    key: keyof NotificationPreferences,
    value: NotificationPreferences[keyof NotificationPreferences],
  ) => {
    if (!preferences || saving) return;
    const previous = preferences;
    setPreferences(current => current ? { ...current, [key]: value } : current);
    setSaving(String(key));
    setSaveError(false);
    try {
      const saved = await updateNotificationPreferences({ [key]: value } as Partial<NotificationPreferences>);
      setPreferences(current => current ? { ...current, ...saved } : saved);
    } catch {
      setPreferences(previous);
      setSaveError(true);
    } finally {
      setSaving(null);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.marketplaceCanvas }]}>
      <View style={[styles.header, { paddingTop: insets.top + (Platform.OS === 'web' ? 67 : 0) + 12 }]}>
        <Pressable onPress={() => router.back()} style={[styles.back, glassControlStyle(colors, 'secondary')]} accessibilityLabel="Back">
          <Feather name="arrow-left" size={20} color={colors.foreground} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[styles.eyebrow, { color: colors.action }]}>PREFERENCES</Text>
          <Text style={[styles.title, { color: colors.foreground }]}>Notifications</Text>
        </View>
        {saving || loading ? <ActivityIndicator size="small" color={colors.action} /> : <View style={{ width: 20 }} />}
      </View>
      {loading && !preferences ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.action} size="large" />
          <Text style={[styles.centerText, { color: colors.mutedForeground }]}>Loading your preferences…</Text>
        </View>
      ) : loadError || !preferences ? (
        <View style={styles.center}>
          <View style={[styles.errorIcon, { backgroundColor: colors.secondary }]}>
            <Feather name="alert-circle" size={24} color={colors.destructive} />
          </View>
          <Text style={[styles.errorTitle, { color: colors.foreground }]}>Could not load preferences</Text>
          <Text style={[styles.centerText, { color: colors.mutedForeground }]}>
            Your current notification settings were not changed. Check your connection and try again.
          </Text>
          <NavyGradientPressable
            accessibilityRole="button"
            testID="notification-preferences-retry"
            onPress={() => { void loadPreferences(); }}
            style={[styles.retryButton, glassControlStyle(colors, 'action')]}
          >
            <Feather name="refresh-cw" size={15} color={colors.actionForeground} />
            <Text style={[styles.retryText, { color: colors.actionForeground }]}>Try again</Text>
          </NavyGradientPressable>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: insets.bottom + 30 }} showsVerticalScrollIndicator={false}>
          <Text style={[styles.intro, { color: colors.mutedForeground }]}>
            Choose the updates you want from OG Landmark. Account and security alerts may remain mandatory.
          </Text>
          {saveError ? (
            <View testID="notification-preferences-save-error" style={[styles.saveError, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
              <Feather name="alert-circle" size={16} color={colors.destructive} />
              <Text style={[styles.saveErrorText, { color: colors.foreground }]}>
                Could not save this change. Your previous setting has been restored.
              </Text>
            </View>
          ) : null}
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            {options.map((option, index) => (
              <View key={option.key} style={[styles.row, index < options.length - 1 && { borderBottomColor: colors.border, borderBottomWidth: 1 }]}>
                <NavyGradientSurface style={[styles.rowIcon, { backgroundColor: colors.action + '15' }]}>
                  <Feather name={option.key === 'properties' ? 'home' : option.key === 'projects' ? 'layers' : option.key === 'visits' ? 'calendar' : option.key === 'messages' ? 'message-square' : option.key === 'account' ? 'shield' : option.key === 'system' ? 'settings' : 'bell'} size={16} color={colors.action} />
                </NavyGradientSurface>
                <View style={styles.copy}>
                  <Text style={[styles.rowTitle, { color: colors.foreground }]}>{option.title}</Text>
                  <Text style={[styles.rowDescription, { color: colors.mutedForeground }]}>{option.description}</Text>
                </View>
                {saving === option.key ? <ActivityIndicator size="small" color={colors.action} /> : (
                  <Switch
                    testID={`notification-preference-${option.key}`}
                    value={Boolean(preferences[option.key])}
                    onValueChange={(value) => { void savePreference(option.key, value); }}
                    disabled={saving !== null}
                    trackColor={{ false: colors.border, true: colors.action + '88' }}
                    thumbColor={preferences[option.key] ? colors.action : colors.mutedForeground}
                  />
                )}
              </View>
            ))}
          </View>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Cities of interest</Text>
          <Text style={[styles.smallHint, { color: colors.mutedForeground }]}>Optional: only target property and project alerts for selected cities.</Text>
          <View style={styles.cityGrid}>
            {cities.map((city) => {
              const selected = preferences.cities?.includes(city) ?? false;
              return (
                <Pressable
                  key={city}
                  accessibilityRole="button"
                  accessibilityState={{ selected, disabled: saving !== null }}
                  testID={`notification-city-${city.toLowerCase().replaceAll(' ', '-')}`}
                  disabled={saving !== null}
                  onPress={async () => {
                    const next = selected
                      ? (preferences.cities || []).filter(item => item !== city)
                      : [...(preferences.cities || []), city];
                    await savePreference('cities', next);
                  }}
                  style={[styles.cityChip, glassControlStyle(colors, selected ? 'selected' : 'secondary')]}
                >
                  <Text style={[styles.cityText, { color: selected ? colors.selectionForeground : colors.mutedForeground }]}>{city}</Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Delivery frequency</Text>
          <View style={[styles.frequency, { backgroundColor: colors.card, borderColor: colors.border }]}>
            {(['immediate', 'daily', 'weekly'] as const).map((frequency) => (
              <Pressable
                key={frequency}
                accessibilityRole="button"
                accessibilityState={{ selected: preferences.frequency === frequency, disabled: saving !== null }}
                testID={`notification-frequency-${frequency}`}
                disabled={saving !== null}
                onPress={() => { void savePreference('frequency', frequency); }}
                style={[styles.frequencyItem, glassControlStyle(colors, preferences.frequency === frequency ? 'selected' : 'secondary')]}
              >
                <Text style={[styles.frequencyText, { color: preferences.frequency === frequency ? colors.selectionForeground : colors.mutedForeground }]}>
                  {frequency[0].toUpperCase() + frequency.slice(1)}
                </Text>
              </Pressable>
            ))}
          </View>
          <Text testID="notification-digest-schedule" style={[styles.smallHint, { color: colors.mutedForeground, marginTop: 9 }]}>
            Daily updates arrive at 9:00am. Weekly updates arrive Monday at 9:00am, Asia/Karachi time.
          </Text>
          <Pressable onPress={() => router.push('/notifications' as any)} style={[styles.historyButton, glassControlStyle(colors, 'secondary')]}>
            <Feather name="inbox" size={16} color={colors.action} />
            <Text style={[styles.historyText, { color: colors.action }]}>Open notification history</Text>
            <Feather name="arrow-right" size={15} color={colors.action} />
          </Pressable>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingBottom: 16 },
  back: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  eyebrow: { fontFamily: 'Inter_700Bold', fontSize: 9, letterSpacing: 1.4 },
  title: { fontFamily: 'PlayfairDisplay_600SemiBold', fontSize: 25, marginTop: 1 },
  intro: { fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 20, marginBottom: 16 },
  card: { borderRadius: 16, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 13 },
  rowIcon: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1 },
  rowTitle: { fontFamily: 'Inter_600SemiBold', fontSize: 13 },
  rowDescription: { fontFamily: 'Inter_400Regular', fontSize: 11, marginTop: 2 },
  sectionTitle: { fontFamily: 'Inter_700Bold', fontSize: 14, marginTop: 24, marginBottom: 9 },
  smallHint: { fontFamily: 'Inter_400Regular', fontSize: 11, lineHeight: 17, marginTop: -3, marginBottom: 9 },
  cityGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  cityChip: { borderRadius: 9, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 8 },
  cityText: { fontFamily: 'Inter_600SemiBold', fontSize: 10 },
  frequency: { borderRadius: 14, borderWidth: 1, padding: 5, flexDirection: 'row', gap: 4 },
  frequencyItem: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 10 },
  frequencyText: { fontFamily: 'Inter_600SemiBold', fontSize: 11 },
  historyButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 12, borderWidth: 1, paddingVertical: 11, marginTop: 24 },
  historyText: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 30 },
  centerText: { fontFamily: 'Inter_400Regular', fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 10 },
  errorIcon: { width: 58, height: 58, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  errorTitle: { fontFamily: 'Inter_700Bold', fontSize: 16, marginTop: 15 },
  retryButton: { minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: 12, paddingHorizontal: 16, marginTop: 16 },
  retryText: { fontFamily: 'Inter_600SemiBold', fontSize: 12 },
  saveError: { flexDirection: 'row', alignItems: 'center', gap: 9, borderWidth: 1, borderRadius: 12, padding: 12, marginBottom: 14 },
  saveErrorText: { flex: 1, fontFamily: 'Inter_500Medium', fontSize: 11, lineHeight: 16 },
});