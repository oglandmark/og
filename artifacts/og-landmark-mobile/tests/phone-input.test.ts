import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizePhoneInput } from '../lib/phoneInput';

test('converts Urdu and Arabic-Indic phone digits to ASCII', () => {
  assert.equal(normalizePhoneInput('۰۳۲۱۱۲۳۴۵۶۷'), '03211234567');
  assert.equal(normalizePhoneInput('٠٣٢١١٢٣٤٥٦٧'), '03211234567');
});

test('preserves phone formatting while converting localized digits', () => {
  assert.equal(normalizePhoneInput('+۹۲ ۳۲۱-۱۲۳۴۵۶۷'), '+92 321-1234567');
});
