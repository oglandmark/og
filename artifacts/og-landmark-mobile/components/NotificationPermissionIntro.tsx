import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { BrandMark } from '@/components/BrandMark';
import { LocalizedText as Text } from '@/components/LocalizedText';
import { NavyGradientPressable } from '@/components/NavyGradientPressable';
import { PopupGlassSurface, popupScrimColor } from '@/components/PopupGlassSurface';
import { glassControlStyle } from '@/components/glassControls';
import { useSafeAreaInsets } from '@/hooks/useAppSafeAreaInsets';
import { useColors } from '@/hooks/useColors';
import { useLanguage } from '@/context/LanguageContext';
import { translateText } from '@/lib/i18n';

type NotificationPermissionIntroProps = {
  visible: boolean;
  canAskAgain: boolean;
  onEnable: () => void;
  onDismiss: () => void;
};

function BenefitRow({
  icon,
  label,
  rtl,
}: {
  icon: keyof typeof Feather.glyphMap;
  label: string;
  rtl: boolean;
}) {
  const colors = useColors();
  return (
    <View style={[styles.benefitRow, rtl && styles.rtlRow]}>
      <View style={[styles.benefitIcon, { backgroundColor: colors.marketplaceLightBlue }]}>
        <Feather name={icon} size={16} color={colors.marketplaceBlue} />
      </View>
      <Text style={[styles.benefitLabel, { color: colors.marketplaceNavy }]}>{label}</Text>
      <Feather
        name="check"
        size={15}
        color={colors.marketplaceGoldForeground}
        style={rtl ? styles.benefitCheckRtl : styles.benefitCheck}
      />
    </View>
  );
}

export function NotificationPermissionIntro({
  visible,
  canAskAgain,
  onEnable,
  onDismiss,
}: NotificationPermissionIntroProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { isRTL, lang } = useLanguage();
  const { height } = useWindowDimensions();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onDismiss}
    >
      <View style={[styles.overlay, { backgroundColor: popupScrimColor(colors), paddingBottom: Math.max(insets.bottom, 12) + 8 }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={translateText(lang, 'Not now')}
          onPress={onDismiss}
          style={StyleSheet.absoluteFill}
        />
        <PopupGlassSurface
          colors={colors}
          radius={28}
          motion="sheet"
          showHandle
          accessibilityViewIsModal
          style={[
            styles.card,
            { maxHeight: Math.max(420, height - insets.top - insets.bottom - 32) },
          ]}
        >
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              styles.content,
              { paddingBottom: Math.max(22, insets.bottom + 14) },
            ]}
          >
            <View style={[styles.brandRow, isRTL && styles.rtlRow]}>
              <BrandMark compact markSize={34} wordmarkWidth={116} wordmarkHeight={14} />
              <View
                style={[
                  styles.eyebrow,
                  {
                    backgroundColor: colors.marketplaceLightBlue,
                    borderColor: colors.marketplaceGold,
                  },
                ]}
              >
                <Text style={[styles.eyebrowText, { color: colors.marketplaceGoldForeground }]}>
                  NOTIFICATIONS
                </Text>
              </View>
            </View>

            <View style={styles.hero}>
              <View style={[styles.heroIconOuter, { backgroundColor: colors.marketplaceLightBlue }]}>
                <View style={[styles.heroIconInner, { backgroundColor: colors.marketplaceBlue }]}>
                  <Feather name="bell" size={25} color={colors.primaryForeground} />
                </View>
                <View
                  style={[
                    styles.heroSpark,
                    {
                      backgroundColor: colors.marketplaceGold,
                      borderColor: colors.marketplaceSurface,
                    },
                  ]}
                />
              </View>
              <Text style={[styles.title, { color: colors.marketplaceNavy }]}>
                Stay ahead of what matters
              </Text>
              <Text style={[styles.description, { color: colors.marketplaceMuted }]}>
                Get timely updates on new property listings, visit requests, messages, and important account activity.
              </Text>
            </View>

            <View
              style={[
                styles.benefits,
                {
                  borderColor: colors.marketplaceBorder,
                  backgroundColor: colors.marketplaceSurface,
                },
              ]}
            >
              <BenefitRow icon="home" label="New property listings" rtl={isRTL} />
              <View
                style={[
                  styles.divider,
                  { backgroundColor: colors.marketplaceBorder },
                  isRTL && styles.dividerRtl,
                ]}
              />
              <BenefitRow icon="calendar" label="Visit requests and reminders" rtl={isRTL} />
              <View
                style={[
                  styles.divider,
                  { backgroundColor: colors.marketplaceBorder },
                  isRTL && styles.dividerRtl,
                ]}
              />
              <BenefitRow icon="message-circle" label="Messages and account updates" rtl={isRTL} />
            </View>

            <View style={[styles.privacyNote, isRTL && styles.rtlRow]}>
              <Feather name="sliders" size={14} color={colors.marketplaceBlue} />
              <Text style={[styles.privacyText, { color: colors.marketplaceMuted }]}>
                You can fine-tune alerts any time in Profile settings.
              </Text>
            </View>

            <NavyGradientPressable
              accessibilityRole="button"
              accessibilityLabel={translateText(
                lang,
                canAskAgain ? 'Enable notifications' : 'Open Settings',
              )}
              testID="notification-intro-enable"
              onPress={onEnable}
              style={[styles.primaryButton, glassControlStyle(colors, 'action')]}
            >
              <Feather
                name={canAskAgain ? 'bell' : 'settings'}
                size={16}
                color={colors.actionForeground}
              />
              <Text style={[styles.primaryLabel, { color: colors.actionForeground }]}>
                {canAskAgain ? 'Enable notifications' : 'Open Settings'}
              </Text>
              <Feather
                name={isRTL ? 'arrow-left' : 'arrow-right'}
                size={16}
                color={colors.actionForeground}
              />
            </NavyGradientPressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={translateText(lang, 'Not now')}
              testID="notification-intro-not-now"
              onPress={onDismiss}
              style={({ pressed }) => [styles.secondaryButton, { opacity: pressed ? 0.65 : 1 }]}
            >
              <Text style={[styles.secondaryLabel, { color: colors.marketplaceMuted }]}>
                Not now
              </Text>
            </Pressable>
          </ScrollView>
        </PopupGlassSurface>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingTop: 16,
    paddingBottom: 12,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    overflow: 'hidden',
  },
  content: {
    paddingHorizontal: 22,
    paddingTop: 20,
    gap: 17,
  },
  brandRow: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  rtlRow: {
    flexDirection: 'row-reverse',
  },
  eyebrow: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  eyebrowText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 9,
    letterSpacing: 1,
  },
  hero: {
    alignItems: 'center',
    paddingHorizontal: 4,
    gap: 9,
  },
  heroIconOuter: {
    width: 78,
    height: 78,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 3,
  },
  heroIconInner: {
    width: 54,
    height: 54,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroSpark: {
    position: 'absolute',
    width: 11,
    height: 11,
    borderRadius: 6,
    top: 10,
    right: 10,
    borderWidth: 2,
  },
  title: {
    fontFamily: 'PlayfairDisplay_600SemiBold',
    fontSize: 23,
    lineHeight: 30,
    textAlign: 'center',
    letterSpacing: -0.25,
  },
  description: {
    maxWidth: 310,
    fontFamily: 'Inter_400Regular',
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
  },
  benefits: {
    borderWidth: 1,
    borderRadius: 18,
    paddingHorizontal: 13,
  },
  benefitRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  benefitIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  benefitLabel: {
    flex: 1,
    fontFamily: 'Inter_500Medium',
    fontSize: 12,
    lineHeight: 17,
  },
  benefitCheck: {
    marginLeft: 'auto',
  },
  benefitCheckRtl: {
    marginRight: 'auto',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 40,
  },
  dividerRtl: {
    marginLeft: 0,
    marginRight: 40,
  },
  privacyNote: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  privacyText: {
    flexShrink: 1,
    fontFamily: 'Inter_400Regular',
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'center',
  },
  primaryButton: {
    minHeight: 50,
    borderRadius: 16,
    paddingHorizontal: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
  },
  primaryLabel: {
    flex: 1,
    fontFamily: 'Inter_700Bold',
    fontSize: 14,
    textAlign: 'center',
  },
  secondaryButton: {
    minHeight: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryLabel: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 13,
  },
});
