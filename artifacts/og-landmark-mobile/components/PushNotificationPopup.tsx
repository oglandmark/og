import React, { useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { OGLandmarkLogo } from '@/components/OGLandmarkLogo';
import { NavyGradientPressable } from '@/components/NavyGradientPressable';
import { PopupGlassSurface, popupScrimColor } from '@/components/PopupGlassSurface';
import { glassControlStyle } from '@/components/glassControls';
import { useColors } from '@/hooks/useColors';
import { useSafeAreaInsets } from '@/hooks/useAppSafeAreaInsets';

export type PushNotificationPayload = {
  title: string;
  body: string;
  category?: string;
  imageUrl?: string;
  type?: string;
};

type PushNotificationPopupProps = {
  notification: PushNotificationPayload | null;
  onOpen: () => void;
  onDismiss: () => void;
};

function PropertyPreview({ imageUrl, label }: { imageUrl: string; label: string }) {
  const colors = useColors();
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <View
        accessibilityLabel={`${label} image unavailable`}
        style={[styles.imageFallback, { backgroundColor: colors.marketplaceLightBlue }]}
      >
        <Feather name="home" size={24} color={colors.marketplaceBlue} />
      </View>
    );
  }

  return (
    <Image
      source={{ uri: imageUrl }}
      accessibilityLabel={label}
      onError={() => setFailed(true)}
      resizeMode="cover"
      style={styles.propertyImage}
    />
  );
}

export function PushNotificationPopup({
  notification,
  onOpen,
  onDismiss,
}: PushNotificationPopupProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const visible = notification !== null;

  if (!notification) return null;

  const category = notification.category?.trim() || notification.type?.trim();
  const maxHeight = Math.max(300, height - insets.top - insets.bottom - 36);

  const openNotification = () => {
    onOpen();
    onDismiss();
  };

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onDismiss}
    >
      <View style={[styles.modalRoot, { paddingBottom: Math.max(insets.bottom, 12) + 8 }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss notification"
          onPress={onDismiss}
          style={[StyleSheet.absoluteFill, { backgroundColor: popupScrimColor(colors) }]}
        />
        <PopupGlassSurface
          colors={colors}
          radius={26}
          motion="sheet"
          showHandle
          style={[styles.popup, { maxHeight }]}
          accessibilityViewIsModal
          accessibilityRole="alert"
          accessibilityLabel={`OG Landmark notification. ${notification.title}. ${notification.body}`}
        >
          <ScrollView
            bounces={false}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.content}
          >
            <View style={styles.brandRow}>
              <View style={[styles.logoFrame, { backgroundColor: colors.marketplaceLightBlue }]}>
                <OGLandmarkLogo size={30} focused={false} />
              </View>
              <View style={styles.brandCopy}>
                <Text style={[styles.brandName, { color: colors.marketplaceNavy }]}>
                  OG LANDMARK
                </Text>
                <Text style={[styles.brandCaption, { color: colors.marketplaceMuted }]}>
                  PROPERTY UPDATE
                </Text>
              </View>
              {category ? (
                <View style={[styles.categoryPill, { backgroundColor: colors.goldGlass, borderColor: colors.goldGlassBorder }]}>
                  <Text style={[styles.categoryText, { color: colors.marketplaceGoldForeground }]} numberOfLines={1}>
                    {category}
                  </Text>
                </View>
              ) : null}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Dismiss notification"
                hitSlop={10}
                onPress={onDismiss}
                style={({ pressed }) => [
                  styles.closeButton,
                  { backgroundColor: pressed ? colors.marketplaceLightBlue : colors.marketplaceInput },
                ]}
              >
                <Feather name="x" size={17} color={colors.marketplaceMuted} />
              </Pressable>
            </View>

            {notification.imageUrl?.trim() ? (
              <View style={[styles.imageFrame, { backgroundColor: colors.marketplaceLightBlue }]}>
                <PropertyPreview
                  key={notification.imageUrl}
                  imageUrl={notification.imageUrl.trim()}
                  label="Property preview"
                />
                <View style={styles.imageBrandTag}>
                  <Feather name="map-pin" size={11} color="#FFFFFF" />
                  <Text style={styles.imageBrandText}>A place worth finding</Text>
                </View>
              </View>
            ) : null}

            <View style={styles.messageBlock} accessibilityLiveRegion="polite">
              <Text style={[styles.title, { color: colors.marketplaceNavy }]}>
                {notification.title}
              </Text>
              <Text style={[styles.body, { color: colors.marketplaceMuted }]}>
                {notification.body}
              </Text>
            </View>

            <View style={styles.actionRow}>
              <NavyGradientPressable
                accessibilityRole="button"
                accessibilityLabel="Open notification"
                testID="push-notification-open"
                onPress={openNotification}
                style={({ pressed }) => [
                  styles.openButton,
                  glassControlStyle(colors, 'action'),
                  { opacity: pressed ? 0.86 : 1 },
                ]}
              >
                <Text style={[styles.openLabel, { color: colors.actionForeground }]}>
                  View update
                </Text>
                <Feather name="arrow-up-right" size={16} color={colors.actionForeground} />
              </NavyGradientPressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Dismiss notification"
                testID="push-notification-dismiss"
                onPress={onDismiss}
                style={({ pressed }) => [
                  styles.dismissButton,
                  { borderColor: colors.marketplaceBorder, backgroundColor: pressed ? colors.marketplaceLightBlue : colors.marketplaceSurface },
                ]}
              >
                <Text style={[styles.dismissLabel, { color: colors.marketplaceNavy }]}>
                  Not now
                </Text>
              </Pressable>
            </View>
          </ScrollView>
        </PopupGlassSurface>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingHorizontal: 12,
    paddingTop: 16,
    paddingBottom: 20,
  },
  popup: {
    width: '100%',
    maxWidth: 430,
    overflow: 'hidden',
  },
  content: {
    padding: 20,
    gap: 18,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logoFrame: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandCopy: {
    flex: 1,
    gap: 3,
  },
  brandName: {
    fontFamily: 'Inter_700Bold',
    fontSize: 11,
    letterSpacing: 1.25,
  },
  brandCaption: {
    fontFamily: 'Inter_500Medium',
    fontSize: 9,
    letterSpacing: 1.05,
  },
  categoryPill: {
    maxWidth: 92,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  categoryText: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 10,
    textTransform: 'capitalize',
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageFrame: {
    height: 174,
    borderRadius: 19,
    overflow: 'hidden',
    position: 'relative',
  },
  propertyImage: {
    width: '100%',
    height: '100%',
  },
  imageFallback: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageBrandTag: {
    position: 'absolute',
    left: 11,
    bottom: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(0, 31, 63, 0.72)',
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  imageBrandText: {
    color: '#FFFFFF',
    fontFamily: 'Inter_600SemiBold',
    fontSize: 10,
  },
  messageBlock: {
    gap: 8,
    paddingHorizontal: 1,
  },
  title: {
    fontFamily: 'PlayfairDisplay_600SemiBold',
    fontSize: 22,
    lineHeight: 29,
  },
  body: {
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
    lineHeight: 21,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  openButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  openLabel: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 14,
  },
  dismissButton: {
    minHeight: 48,
    minWidth: 98,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 13,
  },
  dismissLabel: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 13,
  },
});
