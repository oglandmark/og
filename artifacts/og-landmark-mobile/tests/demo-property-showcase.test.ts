import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';

const mobileRoot = resolve(import.meta.dirname, '..');
const readMobileFile = (...segments: string[]) =>
  readFileSync(resolve(mobileRoot, ...segments), 'utf8');

test('Home has one clearly labeled, non-interactive preview for every browse category', () => {
  const showcase = readMobileFile('components', 'DemoPropertyShowcase.tsx');
  const home = readMobileFile('app', '(tabs)', 'index.tsx');
  const categories = [
    'Houses',
    'Apartments',
    'Plots & Land',
    'Commercial',
    'Agriculture Land',
    'Farmhouses',
    'Industrial',
    'Projects',
  ];

  for (const category of categories) {
    assert.match(showcase, new RegExp(`category: '${category.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\\\$&')}'`));
  }
  assert.equal((showcase.match(/\bid: '/g) ?? []).length, categories.length);
  assert.match(showcase, /Fictional examples only/);
  assert.match(showcase, /ILLUSTRATIVE PRICE/);
  assert.match(showcase, /Preview only · Not for sale/);
  assert.doesNotMatch(showcase, /Pressable|Linking|useRouter|toggleSaved/);
  assert.match(home, /<DemoPropertyShowcase\s*\/>/);
});
