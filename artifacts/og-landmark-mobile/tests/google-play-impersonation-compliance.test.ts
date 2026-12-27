import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';

const appConfig = JSON.parse(
  readFileSync(resolve(import.meta.dirname, '..', 'app.json'), 'utf8'),
) as { expo: { name: string; android: { package: string } } };
const listing = readFileSync(
  resolve(import.meta.dirname, '..', 'docs', 'google-play-impersonation-update.md'),
  'utf8',
);
const aboutScreen = readFileSync(
  resolve(import.meta.dirname, '..', 'app', 'settings', 'legal.tsx'),
  'utf8',
);
const homeScreen = readFileSync(
  resolve(import.meta.dirname, '..', 'app', '(tabs)', 'index.tsx'),
  'utf8',
);

test('installed app label uses the official short name while the Play title stays descriptive', () => {
  assert.equal(appConfig.expo.name, 'OG Landmark');
  assert.ok(appConfig.expo.name.length <= 30);
  assert.equal(appConfig.expo.android.package, 'com.oglandmark.realestate');
  assert.match(listing, /\*\*App title:\*\* OG Landmark Real Estate/);
});

test('Home routes About Us to the full company page with clear ownership attribution', () => {
  assert.match(aboutScreen, /separate businesses with the same owner and office/);
  assert.match(homeScreen, /label: 'About Us'[\s\S]*?route: '\/settings\/legal\?section=about'/);
  assert.doesNotMatch(homeScreen, /separate businesses with the same owner and office/);
});

test('store copy is concise and avoids unsupported trust or ranking claims', () => {
  const shortDescription = listing.match(/\*\*Short description:\*\* (.+)/)?.[1];
  const fullDescription = listing.match(/\*\*Full description:\*\*\n\n([\s\S]*?)\n\n## Assets/ )?.[1];

  assert.ok(shortDescription);
  assert.ok(shortDescription.length <= 80);
  assert.ok(fullDescription);
  assert.doesNotMatch(fullDescription, /\b(trusted|leading|best|No\. 1|number one)\b/i);
  assert.match(fullDescription, /same owner and office/);
});
