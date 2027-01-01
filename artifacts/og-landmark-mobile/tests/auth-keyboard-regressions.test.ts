import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const frame = readFileSync(new URL('../components/AuthScreenUI.tsx', import.meta.url), 'utf8');
const keyboardScroll = readFileSync(
  new URL('../components/KeyboardAwareScrollViewCompat.tsx', import.meta.url),
  'utf8',
);
const login = readFileSync(new URL('../app/(auth)/login.tsx', import.meta.url), 'utf8');
const signup = readFileSync(new URL('../app/(auth)/signup.tsx', import.meta.url), 'utf8');

test('auth forms keep focused fields accessible while the keyboard is open', () => {
  assert.match(frame, /KeyboardAwareScrollViewCompat/);
  assert.match(frame, /bottomOffset=\{bottomOffset \?\? \(Platform\.OS === 'android' \? 32 : 24\)\}/);
  assert.match(frame, /keyboardShouldPersistTaps="handled"/);
  assert.match(frame, /paddingBottom: Math\.max\(bottomInset, Platform\.OS === 'android' \? 24 : 16\) \+ 24/);
  assert.doesNotMatch(frame, /KeyboardAvoidingView/);
  assert.match(keyboardScroll, /bottomOffset = 0/);
  assert.match(keyboardScroll, /bottomOffset=\{bottomOffset\}/);
});

test('login and registration fields use the reference-sized touch targets', () => {
  assert.match(login, /inputField: \{ height: 58,/);
  assert.match(signup, /inputField: \{ height: 58,/);
});

test('login and registration fields have comfortable vertical spacing', () => {
  assert.match(login, /inputStack: \{ gap: 16 \}/);
  assert.match(signup, /inputStack: \{ gap: 12 \}/);
  assert.match(signup, /compactInputStack: \{ gap: 8 \}/);
});
