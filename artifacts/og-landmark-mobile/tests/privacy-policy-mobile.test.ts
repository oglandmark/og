import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const base = new URL('../', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, base), 'utf8');
const privacy = read('app/settings/privacy.tsx');
const legal = read('app/settings/legal.tsx');
const profile = read('app/(tabs)/profile.tsx');
const settings = read('app/settings/index.tsx');
const signup = read('app/(auth)/signup.tsx');
const home = read('app/(tabs)/index.tsx');

test('Privacy Policy is a standalone page linked separately from Terms & Conditions', () => {
  assert.match(profile, /label: 'Privacy Policy'[\s\S]*?route: '\/settings\/privacy'/);
  assert.match(profile, /label: 'Terms & Conditions'[\s\S]*?route: '\/settings\/legal\?section=legal'/);
  assert.match(profile, /router\.push\('\/settings\/privacy' as any\)[\s\S]*?testID="profile-menu-privacy-policy"/);
  assert.match(settings, /title: 'Privacy Policy'[\s\S]*?route: '\/settings\/privacy'/);
  assert.match(home, /label: 'Privacy Policy'[\s\S]*?route: '\/settings\/privacy'/);
  assert.match(home, /label: 'Terms & Conditions'[\s\S]*?route: '\/settings\/legal\?section=legal'/);
  assert.match(signup, /const openTerms = \(\) => router\.push\('\/settings\/legal\?section=legal' as any\)/);
  assert.match(signup, /const openPrivacy = \(\) => router\.push\('\/settings\/privacy' as any\)/);
  assert.match(legal, /title = .*'Terms & Conditions'/);
  assert.match(legal, /router\.push\('\/settings\/privacy' as any\)/);
  assert.doesNotMatch(legal, /type LegalTab|PRIVACY_EFFECTIVE_DATE/);
});

test('Privacy Policy uses the supplied company details and has no draft placeholders', () => {
  for (const phrase of [
    'OG Landmark Private Limited',
    'OG Exports Private Limited',
    'Google Play',
    'common ownership and management',
    'separate legal entities',
    'Information we handle',
    'Public listings and visibility',
    'When information may be shared',
    'Security and retention',
    'Account deletion and your choices',
    'within 14 days',
    'Children’s privacy',
    'Updates to this policy',
    'support@oglandmark.com',
    'https://oglandmark.com/account-deletion',
    'December 24, 2026',
  ]) {
    assert.ok(privacy.includes(phrase), `Privacy Policy is missing: ${phrase}`);
  }
  assert.doesNotMatch(privacy, /\[Insert|INSERT ACCOUNT|Insert Official|Insert Complete/i);
});

test('Privacy Policy exposes account deletion and support contact actions', () => {
  assert.match(privacy, /testID="privacy-open-account-settings"/);
  assert.match(privacy, /testID="privacy-account-deletion-link"/);
  assert.match(privacy, /testID="privacy-support-email"/);
  assert.match(privacy, /testID="privacy-official-website"/);
});
