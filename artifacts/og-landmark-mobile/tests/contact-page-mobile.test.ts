import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const base = new URL('../', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, base), 'utf8');
const contact = read('app/settings/contact.tsx');
const profile = read('app/(tabs)/profile.tsx');
const home = read('app/(tabs)/index.tsx');
const publicContact = read('lib/publicContact.ts');

test('Profile and Home Contact Us entries open the full contact page', () => {
  assert.match(profile, /label: 'Contact Us', route: '\/settings\/contact'/);
  assert.match(profile, /router\.push\('\/settings\/contact' as any\)[\s\S]*?testID="profile-menu-contact"/);
  assert.match(home, /label: 'Contact Us'[\s\S]*?route: '\/settings\/contact'/);
  assert.doesNotMatch(profile, /PROFILE_INFO\['Contact Us'\]/);
});

test('Contact page uses the official WhatsApp, phone, and support email actions', () => {
  for (const testId of ['contact-whatsapp', 'contact-phone', 'contact-email', 'contact-open-help']) {
    assert.ok(contact.includes(`testID="${testId}"`), `Contact page is missing ${testId}`);
  }
  assert.match(contact, /publicWhatsAppUrl\('Hi, I need help with OG Landmark\.'/);
  assert.match(contact, /PUBLIC_CONTACT_PHONE_E164/);
  assert.match(contact, /PUBLIC_CONTACT_PHONE/);
  assert.match(contact, /mailto:support@oglandmark\.com/);
  assert.match(publicContact, /PUBLIC_CONTACT_PHONE = '03272569000'/);
  assert.match(publicContact, /PUBLIC_CONTACT_PHONE_E164 = '\+923272569000'/);
  assert.match(publicContact, /PUBLIC_CONTACT_WHATSAPP = '923272569000'/);
});

test('Contact page has a branded support path and avoids unconfirmed response promises', () => {
  for (const phrase of [
    'We’re here to help.',
    'For property questions, listing help, or account support',
    'Looking for quick answers?',
    'Open Help & Support',
    'never share your password or verification code',
  ]) {
    assert.ok(contact.includes(phrase), `Contact page is missing: ${phrase}`);
  }
  assert.doesNotMatch(contact, /Usually responds|Reply within|Mon–Sat|9am–6pm/);
});
