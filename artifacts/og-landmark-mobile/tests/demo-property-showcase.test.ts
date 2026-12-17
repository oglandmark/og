import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';

const mobileRoot = resolve(import.meta.dirname, '..');
const readMobileFile = (...segments: string[]) =>
  readFileSync(resolve(mobileRoot, ...segments), 'utf8');

test('fictional demo property showcases are removed from Home and Explore', () => {
  const home = readMobileFile('app', '(tabs)', 'index.tsx');
  const explore = readMobileFile('app', '(tabs)', 'explore.tsx');

  assert.equal(existsSync(resolve(mobileRoot, 'components', 'DemoPropertyShowcase.tsx')), false);
  assert.doesNotMatch(home, /DemoPropertyShowcase|demo-property-showcase/);
  assert.doesNotMatch(explore, /DemoPropertyShowcase|demo-property-showcase/);
  assert.match(home, /selectHomePropertySource\(apiProps\)/);
  assert.match(explore, /data=\{isProjectsMode \? \[\] : \(viewMode === 'list' \? visibleProperties : \[\]\)\}/);
});
