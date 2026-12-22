import assert from 'node:assert/strict';
import { test } from 'node:test';
import { translateText } from '../lib/i18n';

test('visible Agent terminology uses Business Associate wording in English', () => {
  assert.equal(translateText('en', 'Agent'), 'Business Associate');
  assert.equal(translateText('en', 'Verified Agents'), 'Verified Business Associates');
  assert.equal(translateText('en', 'Contact agents for help'), 'Contact business associates for help');
  assert.equal(translateText('en', 'AGENT PORTAL'), 'BUSINESS ASSOCIATE PORTAL');
});

test('Business Associate terminology localizes to Urdu', () => {
  assert.equal(translateText('ur', 'Business Associate'), 'بزنس ایسوسی ایٹ');
  assert.equal(translateText('ur', 'Verified Business Associates'), 'تصدیق شدہ بزنس ایسوسی ایٹس');
  assert.equal(translateText('ur', 'BUSINESS ASSOCIATE PORTAL'), 'بزنس ایسوسی ایٹ پورٹل');
});
