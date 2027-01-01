import React, { forwardRef, useEffect, useState } from 'react';
import {
  StyleSheet,
  View,
  type TextInputProps,
} from 'react-native';
import { LocalizedText as Text, LocalizedTextInput as TextInput } from '@/components/LocalizedText';
import { useColors } from '@/hooks/useColors';
import Animated, {
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

type OtpCodeEntryProps = {
  value: string;
  onChangeText: (value: string) => void;
  onFocus?: TextInputProps['onFocus'];
  onBlur?: TextInputProps['onBlur'];
  editable?: boolean;
  error?: boolean;
  digitCount?: number;
  variant?: 'light' | 'dark';
  accessibilityLabel: string;
  accessibilityHint?: string;
  autoComplete?: TextInputProps['autoComplete'];
  textContentType?: TextInputProps['textContentType'];
  returnKeyType?: TextInputProps['returnKeyType'];
  onSubmitEditing?: TextInputProps['onSubmitEditing'];
  testID?: string;
};

type OtpCodeEntryRef = React.ComponentRef<typeof TextInput>;

export const OtpCodeEntry = forwardRef<OtpCodeEntryRef, OtpCodeEntryProps>(
  function OtpCodeEntry({
    value,
    onChangeText,
    onFocus,
    onBlur,
    editable = true,
    error = false,
    digitCount = 6,
    variant = 'light',
    accessibilityLabel,
    accessibilityHint,
    autoComplete = 'one-time-code',
    textContentType = 'oneTimeCode',
    returnKeyType,
    onSubmitEditing,
    testID,
  }, ref) {
    const colors = useColors();
    const [focused, setFocused] = useState(false);
    const shake = useSharedValue(0);
    const shakeStyle = useAnimatedStyle(() => ({
      transform: [{ translateX: shake.value }],
    }));
    const activeIndex = Math.min(value.length, digitCount - 1);
    const palette = variant === 'dark'
      ? {
          background: colors.actionGlassSoft,
          filledBackground: colors.actionGlass,
          border: colors.actionGlassBorder,
          text: colors.primaryForeground,
          accent: colors.marketplaceGold,
        }
      : {
          background: colors.marketplaceInput,
          filledBackground: colors.marketplaceLightBlue,
          border: colors.marketplaceBorder,
          text: colors.foreground,
          accent: colors.marketplaceBlue,
        };

    useEffect(() => {
      if (!error) {
        shake.value = withTiming(0, { duration: 100 });
        return;
      }
      shake.value = withSequence(
        withTiming(-7, { duration: 45 }),
        withTiming(7, { duration: 45 }),
        withTiming(-5, { duration: 45 }),
        withTiming(0, { duration: 65 }),
      );
    }, [error, shake]);

    return (
      <View
        style={styles.container}
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
      >
        <Animated.View style={[styles.row, shakeStyle]} pointerEvents="none">
          {Array.from({ length: digitCount }, (_, index) => {
            const digit = value[index] ?? '';
            const active = index === activeIndex;
            return (
              <OtpDigitCell
                key={index}
                digit={digit}
                index={index}
                active={focused && active}
                error={error}
                background={palette.background}
                filledBackground={palette.filledBackground}
                border={palette.border}
                text={palette.text}
                accent={palette.accent}
                errorColor={colors.destructive}
              />
            );
          })}
        </Animated.View>
        <TextInput
          ref={ref}
          value={value}
          onChangeText={(nextValue) => onChangeText(nextValue.replace(/\D/g, '').slice(0, digitCount))}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          editable={editable}
          keyboardType="number-pad"
          maxLength={digitCount}
          autoComplete={autoComplete}
          textContentType={textContentType}
          returnKeyType={returnKeyType}
          onSubmitEditing={onSubmitEditing}
          accessibilityLabel={accessibilityLabel}
          accessibilityHint={accessibilityHint}
          selectionColor={palette.accent}
          testID={testID}
          style={styles.input}
        />
      </View>
    );
  },
);

function OtpDigitCell({
  digit,
  index,
  active,
  error,
  background,
  filledBackground,
  border,
  text,
  accent,
  errorColor,
}: {
  digit: string;
  index: number;
  active: boolean;
  error: boolean;
  background: string;
  filledBackground: string;
  border: string;
  text: string;
  accent: string;
  errorColor: string;
}) {
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  useEffect(() => {
    scale.value = withSpring(active ? 1.035 : 1, { damping: 16, stiffness: 210 });
  }, [active, scale]);

  useEffect(() => {
    if (!digit) return;
    scale.value = withSequence(
      withTiming(1.09, { duration: 90 }),
      withSpring(active ? 1.035 : 1, { damping: 15, stiffness: 220 }),
    );
  }, [active, digit, scale]);

  return (
    <Animated.View
      entering={FadeInDown.delay(index * 55).duration(360)}
      style={[
        styles.digit,
        animatedStyle,
        {
          backgroundColor: digit ? filledBackground : background,
          borderColor: error ? errorColor : active ? accent : digit ? `${accent}88` : border,
          shadowColor: error ? errorColor : accent,
          shadowOpacity: active || digit ? 0.14 : 0.06,
          elevation: active || digit ? 3 : 1,
        },
      ]}
    >
      <Text style={[styles.digitText, { color: text }]}>{digit}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 62,
    width: '100%',
    justifyContent: 'center',
    position: 'relative',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  digit: {
    flex: 1,
    maxWidth: 52,
    height: 58,
    borderWidth: 1.5,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 8,
  },
  digitText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 21,
    lineHeight: 27,
  },
  input: {
    ...StyleSheet.absoluteFill,
    zIndex: 2,
    opacity: 0.02,
    color: 'transparent',
    backgroundColor: 'transparent',
    textAlign: 'center',
    fontSize: 24,
    padding: 0,
  },
});
