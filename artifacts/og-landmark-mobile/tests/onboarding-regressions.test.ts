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

test('first launch shows three onboarding screens after the three-second splash', () => {
  assert.match(layout, /splashReady/);
  assert.match(layout, /onSplashReady=\{handleSplashReady\}/);
  assert.match(layout, /STARTUP_SPLASH_DURATION_MS = 3_000/);
  assert.match(layout, /splashDurationElapsed/);
  assert.match(layout, /getOnboardingCompletion\(\)/);
  assert.match(layout, /!hasCompletedOnboarding[\s\S]*?router\.replace\('\/onboarding'\)/);
  assert.match(onboarding, /markOnboardingComplete\(\)/);
  assert.match(onboarding, /slides\.map/);
  assert.match(onboarding, /key: 'homes'/);
  assert.match(onboarding, /key: 'community'/);
  assert.match(onboarding, /key: 'commercial'/);
  assert.match(onboarding, /assets\/images\/onboarding\/home\.jpg/);
  assert.match(onboarding, /assets\/images\/onboarding\/community\.jpg/);
  assert.match(onboarding, /assets\/images\/onboarding\/commercial\.jpg/);
});

test('onboarding uses the current navy and gold brand tokens', () => {
  assert.match(onboarding, /BrandMark inverse compact/);
  assert.match(onboarding, /colors\.splashNavy/);
  assert.match(onboarding, /colors\.splashWhite/);
  assert.match(onboarding, /colors\.action/);
  assert.match(onboarding, /colors\.background/);
  assert.doesNotMatch(onboarding, /#132A43|rgba\(6, 19, 37/);
});

test('onboarding slide snapping uses the measured preview viewport width', () => {
  assert.match(onboarding, /layoutMeasurement\.width \|\| pageWidth/);
  assert.match(onboarding, /scrollTo\(\{ x: index \* pageWidth/);
  assert.match(onboarding, /width: pageWidth/);
});

test('Home defaults to Buy and exposes live listing modes', () => {
  assert.doesNotMatch(home, /home-transaction-|switcher:|switchItem:|switchText:/);
  assert.match(home, /useState<'Buy' \| 'Rent' \| 'Plots' \| 'Commercial'>\('Buy'\)/);
  assert.match(home, /testID=\{`home-mode-\$\{mode\.toLowerCase\(\)\}`\}/);
  assert.match(home, /const modeProps = useMemo\(\(\) => allProps\.filter/);
  assert.equal(colors.light.selectionBackground, '#FFFDF7');
  assert.ok(contrastRatio(colors.light.selectionForeground, colors.light.selectionBackground) >= 4.5);
  assert.ok(contrastRatio(colors.light.mutedForeground, colors.light.secondary) >= 4.5);
});

test('onboarding sizes to the available safe-area viewport and keeps controls outside scrollable copy', () => {
  assert.match(onboarding, /pageHeight = Math\.max\(1, height - topInset - bottomInset\)/);
  assert.match(onboarding, /heroHeight = Math\.min\(Math\.max\(Math\.round\(pageHeight \* 0\.59\), 240\), 510\)/);
  assert.match(onboarding, /<ScrollView[\s\S]*?style=\{styles\.copyScroll\}[\s\S]*?styles\.copyContent/);
  assert.match(onboarding, /styles\.hero,[\s\S]*?styles\.heroHeader[\s\S]*?styles\.skipButton/);
  assert.match(onboarding, /styles\.bottomRow[\s\S]*?styles\.progressDots[\s\S]*?styles\.continueButton/);
  assert.match(onboarding, /styles\.copyScroll[\s\S]*?flex: 1,[\s\S]*?minHeight: 0/);
  assert.match(onboarding, /styles\.content[\s\S]*?minHeight: 0/);
  assert.match(onboarding, /width: '100%',\s*flexShrink: 1/);
});

test('legacy onboarding controls still complete and route back to Home', () => {
  assert.match(onboarding, /markOnboardingComplete\(\)/);
  assert.match(onboarding, /completeOnboarding/);
  assert.match(storage, /AsyncStorage\.setItem\(ONBOARDING_COMPLETED_KEY, 'true'\)/);
  assert.match(onboarding, /router\.replace\('\/\(tabs\)'\)/);
  assert.ok(existsSync(new URL('../app/(tabs)/index.tsx', import.meta.url)));
});

test('onboarding is allowed until complete and is redirected to Home afterward', () => {
  assert.match(layout, /const inOnboarding = segments\[0\] === 'onboarding'/);
  assert.match(layout, /if \(inOnboarding\) \{[\s\S]*?if \(hasCompletedOnboarding\)[\s\S]*?router\.replace\('\/\(tabs\)'\)/);
  assert.match(layout, /startupRouteHandled\.current/);
});

test('web RTL direction is set with supported dir props, not invalid style keys', () => {
  assert.match(layout, /dir: isRTL \? 'rtl' : 'ltr'/);
  assert.match(onboarding, /dir: 'ltr'/);
  assert.doesNotMatch(`${layout}\n${onboarding}`, /\bdirection\s*:/);
});
