import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import colors from '../constants/colors';

const layout = readFileSync(new URL('../app/_layout.tsx', import.meta.url), 'utf8');
const onboarding = readFileSync(new URL('../app/onboarding.tsx', import.meta.url), 'utf8');
const storage = readFileSync(new URL('../lib/onboarding.ts', import.meta.url), 'utf8');
const home = readFileSync(new URL('../app/(tabs)/index.tsx', import.meta.url), 'utf8');

function contrastRatio(foreground: string, background: string): number {
  const luminance = (hex: string) => {
    const channels = hex.slice(1).match(/.{2}/g)!.map((channel) => parseInt(channel, 16) / 255);
    const linear = channels.map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
  };
  const a = luminance(foreground);
  const b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

test('first launch routes through three category onboarding slides after the animated splash', () => {
  assert.match(layout, /STARTUP_SPLASH_ANIMATION_DURATION_MS/);
  assert.match(layout, /onAnimationReady=\{handleSplashReady\}/);
  assert.match(layout, /getOnboardingCompletion\(\)/);
  assert.match(layout, /router\.replace\('\/onboarding'\)/);
  assert.match(onboarding, /key: 'homes'/);
  assert.match(onboarding, /key: 'commercial'/);
  assert.match(onboarding, /key: 'agriculture'/);
});

test('onboarding uses the current blue brand tokens', () => {
  assert.match(onboarding, /colors\.splashNavy/);
  assert.match(onboarding, /colors\.splashWhite/);
  assert.match(onboarding, /colors\.teal/);
  assert.match(onboarding, /colors\.gold/);
  assert.doesNotMatch(onboarding, /#132A43|rgba\(6, 19, 37/);
});

test('onboarding slide snapping uses the measured preview viewport width', () => {
  assert.match(onboarding, /layoutMeasurement\.width \|\| pageWidth/);
  assert.match(onboarding, /scrollTo\(\{ x: index \* pageWidth/);
  assert.match(onboarding, /width: pageWidth/);
});

test('Home Buy/Rent selected and unselected labels retain readable contrast', () => {
  assert.match(home, /testID=\{`home-transaction-\$\{item\.toLowerCase\(\)\}`\}/);
  assert.match(home, /accessibilityState=\{\{ selected: transaction === item \}\}/);
  assert.match(home, /transaction === item \? colors\.selectionForeground : colors\.mutedForeground/);
  assert.equal(colors.light.selectionBackground, '#C8E7FF');
  assert.ok(contrastRatio(colors.light.selectionForeground, colors.light.selectionBackground) >= 4.5);
  assert.ok(contrastRatio(colors.light.mutedForeground, colors.light.secondary) >= 4.5);
});

test('onboarding sizes to the available safe-area viewport and keeps controls outside scrollable copy', () => {
  assert.match(onboarding, /pageHeight = Math\.max\(1, height - topInset - bottomInset\)/);
  assert.match(onboarding, /heroHeight = Math\.min\(Math\.max\(Math\.round\(pageHeight \* 0\.4\), 190\), 390\)/);
  assert.match(onboarding, /<ScrollView[\s\S]*?style=\{styles\.copyScroll\}[\s\S]*?styles\.copyContent/);
  assert.match(onboarding, /styles\.hero,[\s\S]*?styles\.heroHeader[\s\S]*?styles\.skipButton/);
  assert.match(onboarding, /styles\.bottomRow[\s\S]*?styles\.progressDots[\s\S]*?styles\.continueButton/);
  assert.match(onboarding, /styles\.copyScroll[\s\S]*?flex: 1,[\s\S]*?minHeight: 0/);
  assert.match(onboarding, /styles\.content[\s\S]*?minHeight: 0/);
  assert.match(onboarding, /width: '100%',\s*flexShrink: 1/);
});

test('skip or completion persists onboarding so later launches go to Home', () => {
  assert.match(onboarding, /markOnboardingComplete\(\)/);
  assert.match(onboarding, /completeOnboarding/);
  assert.match(storage, /AsyncStorage\.setItem\(ONBOARDING_COMPLETED_KEY, 'true'\)/);
  assert.match(layout, /completed && inOnboarding/);
  assert.match(layout, /router\.replace\('\/\(tabs\)'\)/);
  assert.match(onboarding, /router\.replace\('\/\(tabs\)'\)/);
  assert.ok(existsSync(new URL('../app/(tabs)/index.tsx', import.meta.url)));
});

test('onboarding storage reads cannot keep startup splash open indefinitely', () => {
  assert.match(storage, /ONBOARDING_STORAGE_READ_TIMEOUT_MS = 5_000/);
  assert.match(storage, /Promise\.race/);
  assert.match(storage, /setTimeout\(\(\) => resolve\(true\)/);
});
