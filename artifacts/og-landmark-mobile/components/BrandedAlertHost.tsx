import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert as NativeAlert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import type { AlertButton, AlertOptions, AlertType } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { PopupGlassSurface, popupScrimColor } from '@/components/PopupGlassSurface';
import { glassControlStyle } from '@/components/glassControls';
import { useColors } from '@/hooks/useColors';
import { useSafeAreaInsets } from '@/hooks/useAppSafeAreaInsets';

type PromptValue = string | { login: string; password: string };
type BrandedAlertRequest = {
  id: number;
  title: string;
  message: string;
  buttons: AlertButton[];
  options?: AlertOptions;
  variant?: 'success';
  prompt?: {
    type: AlertType;
    defaultValue: string;
    keyboardType?: string;
  };
};

type AlertListener = (request: BrandedAlertRequest) => void;

let alertListener: AlertListener | null = null;
let nextRequestId = 1;
const pendingRequests: BrandedAlertRequest[] = [];
const bridgeMarker = Symbol.for('og-landmark.branded-alert-bridge');
type MarkedAlert = typeof NativeAlert & { [bridgeMarker]?: boolean };

function publish(request: Omit<BrandedAlertRequest, 'id'>) {
  const completeRequest: BrandedAlertRequest = { ...request, id: nextRequestId++ };
  if (alertListener) {
    alertListener(completeRequest);
  } else {
    pendingRequests.push(completeRequest);
  }
}

export function showBrandedSuccessAlert({
  title,
  message,
  buttonText,
  onContinue,
}: {
  title: string;
  message: string;
  buttonText: string;
  onContinue: () => void;
}) {
  publish({
    title,
    message,
    buttons: [{ text: buttonText, onPress: onContinue }],
    options: { cancelable: false },
    variant: 'success',
  });
}

function installBrandedAlertBridge() {
  const alert = NativeAlert as MarkedAlert;
  if (alert[bridgeMarker]) return;
  alert[bridgeMarker] = true;

  NativeAlert.alert = (title, message, buttons, options) => {
    publish({
      title: title?.trim() ?? '',
      message: message?.trim() ?? '',
      buttons: buttons?.length ? buttons : [{ text: 'OK' }],
      options,
    });
  };

  NativeAlert.prompt = (
    title,
    message,
    callbackOrButtons,
    type = 'plain-text',
    defaultValue = '',
    keyboardType,
    options,
  ) => {
    let buttons: AlertButton[];
    if (typeof callbackOrButtons === 'function') {
      buttons = [
        { text: 'Cancel', style: 'cancel' },
        { text: 'OK', onPress: (value) => callbackOrButtons(value ?? '') },
      ];
    } else if (Array.isArray(callbackOrButtons)) {
      buttons = callbackOrButtons.length
        ? callbackOrButtons
        : [{ text: 'Cancel', style: 'cancel' }, { text: 'OK' }];
    } else {
      buttons = [{ text: 'Cancel', style: 'cancel' }, { text: 'OK' }];
    }

    publish({
      title: title?.trim() ?? '',
      message: message?.trim() ?? '',
      buttons,
      options,
      prompt: { type: type ?? 'plain-text', defaultValue, keyboardType },
    });
  };
}

installBrandedAlertBridge();

function subscribeToAlerts(listener: AlertListener) {
  alertListener = listener;
  pendingRequests.splice(0).forEach(listener);
  return () => {
    if (alertListener === listener) alertListener = null;
  };
}

function AlertDialog({
  request,
  onPressButton,
  onDismiss,
}: {
  request: BrandedAlertRequest;
  onPressButton: (button: AlertButton, value?: PromptValue) => void;
  onDismiss: () => void;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [value, setValue] = useState(request.prompt?.defaultValue ?? '');
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const isPrompt = Boolean(request.prompt);
  const isLoginPassword = request.prompt?.type === 'login-password';
  const buttons = request.buttons;
  const horizontalButtons =
    buttons.length === 2 &&
    buttons.every((button) => (button.text ?? '').length <= 14);
  const canDismissFromScrim = request.options?.cancelable === true;
  const isDestructive = buttons.some((button) => button.style === 'destructive');
  const isSuccess = request.variant === 'success';

  const getPromptValue = (): PromptValue => (
    isLoginPassword ? { login, password } : value
  );

  const iconName = isPrompt
    ? 'edit-3'
    : isDestructive
      ? 'alert-triangle'
      : isSuccess
        ? 'check-circle'
        : 'info';
  const maxDialogHeight = Math.max(280, height - insets.top - insets.bottom - 36);

  return (
    <Modal
      transparent
      visible
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => {
        if (canDismissFromScrim) onDismiss();
      }}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={[styles.modalRoot, { paddingBottom: Math.max(insets.bottom, 12) + 8 }]}
      >
        <Pressable
          accessibilityRole={canDismissFromScrim ? 'button' : undefined}
          accessibilityLabel={canDismissFromScrim ? 'Dismiss dialog' : undefined}
          onPress={canDismissFromScrim ? onDismiss : undefined}
          style={[StyleSheet.absoluteFill, { backgroundColor: popupScrimColor(colors) }]}
        />
        <PopupGlassSurface
          colors={colors}
          radius={28}
          motion="sheet"
          showHandle
          style={[styles.dialog, { maxHeight: maxDialogHeight }]}
          accessibilityViewIsModal
          accessibilityRole="alert"
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.dialogContent}
          >
            <View style={styles.headingRow}>
              <View
                style={[
                  styles.iconBadge,
                  { backgroundColor: isSuccess ? `${colors.marketplaceBlue}18` : colors.marketplaceLightBlue },
                ]}
              >
                <Feather
                  name={iconName}
                  size={17}
                  color={colors.marketplaceBlue}
                />
              </View>
              <View style={styles.headingText}>
                {request.title ? (
                  <Text style={[styles.title, { color: colors.marketplaceNavy }]}>
                    {request.title}
                  </Text>
                ) : null}
                {request.message ? (
                  <Text style={[styles.message, { color: colors.marketplaceMuted }]}>
                    {request.message}
                  </Text>
                ) : null}
              </View>
            </View>

            {isPrompt ? (
              <View style={styles.promptFields}>
                {isLoginPassword ? (
                  <>
                    <TextInput
                      value={login}
                      onChangeText={setLogin}
                      placeholder="Username"
                      placeholderTextColor={colors.marketplaceMuted}
                      autoCapitalize="none"
                      autoFocus
                      style={[
                        styles.input,
                        { backgroundColor: colors.marketplaceInput, borderColor: colors.marketplaceBorder, color: colors.marketplaceNavy },
                      ]}
                    />
                    <TextInput
                      value={password}
                      onChangeText={setPassword}
                      placeholder="Password"
                      placeholderTextColor={colors.marketplaceMuted}
                      secureTextEntry
                      style={[
                        styles.input,
                        { backgroundColor: colors.marketplaceInput, borderColor: colors.marketplaceBorder, color: colors.marketplaceNavy },
                      ]}
                    />
                  </>
                ) : (
                  <TextInput
                    value={value}
                    onChangeText={setValue}
                    autoFocus
                    autoCapitalize={request.prompt?.keyboardType === 'url' ? 'none' : 'sentences'}
                    autoCorrect={request.prompt?.type !== 'secure-text'}
                    keyboardType={request.prompt?.keyboardType as any}
                    secureTextEntry={request.prompt?.type === 'secure-text'}
                    placeholderTextColor={colors.marketplaceMuted}
                    selectionColor={colors.marketplaceBlue}
                    style={[
                      styles.input,
                      { backgroundColor: colors.marketplaceInput, borderColor: colors.marketplaceBorder, color: colors.marketplaceNavy },
                    ]}
                  />
                )}
              </View>
            ) : null}

            <View style={[styles.buttonGroup, horizontalButtons && styles.buttonRow]}>
              {buttons.map((button, index) => {
                const isCancel = button.style === 'cancel';
                const isDanger = button.style === 'destructive';
                const controlTone = isCancel
                  ? 'marketplaceSecondary'
                  : isDanger
                    ? 'marketplaceGold'
                    : 'marketplacePrimary';
                return (
                  <Pressable
                    key={`${button.text ?? 'action'}-${index}`}
                    accessibilityRole="button"
                    accessibilityLabel={button.text ?? 'OK'}
                    onPress={() => onPressButton(button, isPrompt ? getPromptValue() : undefined)}
                    style={({ pressed }) => [
                      styles.actionButton,
                      horizontalButtons && styles.actionButtonInRow,
                      glassControlStyle(colors, controlTone),
                      {
                        opacity: pressed ? 0.82 : 1,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.actionLabel,
                        { color: isCancel ? colors.marketplaceNavy : isDanger ? colors.marketplaceGoldForeground : '#FFFFFF' },
                      ]}
                    >
                      {button.text || 'OK'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
        </PopupGlassSurface>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function BrandedAlertHost() {
  const [queue, setQueue] = useState<BrandedAlertRequest[]>([]);

  useEffect(() => subscribeToAlerts((request) => {
    setQueue((current) => [...current, request]);
  }), []);

  const activeRequest = queue[0];
  const dismissActive = useCallback((request: BrandedAlertRequest) => {
    setQueue((current) => current.filter((item) => item.id !== request.id));
    request.options?.onDismiss?.();
  }, []);
  const pressButton = useCallback((
    request: BrandedAlertRequest,
    button: AlertButton,
    value?: PromptValue,
  ) => {
    setQueue((current) => current.filter((item) => item.id !== request.id));
    if (request.prompt) {
      button.onPress?.(value as any);
    } else {
      button.onPress?.();
    }
  }, []);

  if (!activeRequest) return null;
  return (
    <AlertDialog
      key={activeRequest.id}
      request={activeRequest}
      onPressButton={(button, value) => pressButton(activeRequest, button, value)}
      onDismiss={() => dismissActive(activeRequest)}
    />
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
  dialog: {
    width: '100%',
    maxWidth: 420,
    overflow: 'hidden',
  },
  dialogContent: {
    padding: 20,
    gap: 20,
  },
  headingRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  iconBadge: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  headingText: {
    flex: 1,
    gap: 6,
  },
  title: {
    fontFamily: 'Inter_700Bold',
    fontSize: 17,
    lineHeight: 23,
  },
  message: {
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
    lineHeight: 21,
  },
  promptFields: {
    gap: 10,
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    fontFamily: 'Inter_500Medium',
    fontSize: 15,
  },
  buttonGroup: {
    gap: 9,
  },
  buttonRow: {
    flexDirection: 'row',
  },
  actionButton: {
    minHeight: 46,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionButtonInRow: {
    flex: 1,
  },
  actionLabel: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 14,
    textAlign: 'center',
  },
});
