import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const screenSource = readFileSync(
  resolve(fileURLToPath(new URL('../app/(tabs)/listings.tsx', import.meta.url))),
  'utf8',
);

test('My Listings uses the uploaded cover photo or a branded placeholder', () => {
  assert.match(screenSource, /const coverImage = listing\.images\?\.\[0\]/);
  assert.match(screenSource, /<ExpoImage[\s\S]*?source=\{toExpoImageSource\(\{ uri: coverImage \}\)\}[\s\S]*?contentFit="cover"/);
  assert.match(screenSource, /coverPlaceholder[\s\S]*?name="home"/);
  assert.doesNotMatch(screenSource, /propertyImages|sample.*photo/i);
});

test('listing action and metric labels keep readable contrast and spacing', () => {
  assert.match(screenSource, /Feather name="trending-up" size=\{13\} color=\{colors\.actionForeground\}/);
  assert.match(screenSource, /Text style=\{\[lc\.actionText, \{ color: colors\.actionForeground \}\]\}>Promote/);
  assert.match(screenSource, /value=\{`\$\{listing\.area\} \$\{listing\.areaUnit\}`\}/);
  assert.match(screenSource, /statMetric:/);
  assert.match(screenSource, /statItem:\s*\{[^}]*minHeight:\s*48/);
});
