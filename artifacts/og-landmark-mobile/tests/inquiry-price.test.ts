import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatInquiryPrice } from '../lib/inquiryPrice';

test('missing and invalid inquiry prices use a safe fallback', () => {
  assert.equal(formatInquiryPrice(undefined), 'Price unavailable');
  assert.equal(formatInquiryPrice(null), 'Price unavailable');
  assert.equal(formatInquiryPrice(Number.NaN), 'Price unavailable');
});

test('valid inquiry prices keep their existing PKR formatting', () => {
  assert.equal(formatInquiryPrice(0), 'PKR 0');
  assert.equal(formatInquiryPrice(125_000), 'PKR 1 Lac');
  assert.equal(formatInquiryPrice(12_000_000), 'PKR 1.2 Crore');
});
