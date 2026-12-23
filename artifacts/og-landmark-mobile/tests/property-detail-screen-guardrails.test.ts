import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { getValidPropertyCoordinates } from '../lib/propertyDetailPresentation';

const screen = readFileSync(
  fileURLToPath(new URL('../app/property/[id].tsx', import.meta.url)),
  'utf8',
);

test('property coordinates require a supplied, complete, geographically valid pair', () => {
  assert.equal(getValidPropertyCoordinates({ lat: 30.8, lng: 73.4 }), null);
  assert.deepEqual(
    getValidPropertyCoordinates({
      coordinatesProvided: true,
      lat: 30.8895,
      lng: 73.5986,
    }),
    { latitude: 30.8895, longitude: 73.5986 },
  );
  assert.equal(
    getValidPropertyCoordinates({
      isDemo: true,
      lat: 30.8895,
      lng: 73.5986,
      location: { latitude: 30.9, longitude: 73.6 },
    }),
    null,
  );
  assert.deepEqual(
    getValidPropertyCoordinates({
      coordinatesProvided: true,
      lat: 30.8895,
      lng: 73.5986,
      location: { latitude: 30.9, longitude: 73.6 },
    }),
    { latitude: 30.9, longitude: 73.6 },
  );
  assert.equal(
    getValidPropertyCoordinates({ coordinatesProvided: true, lat: 91, lng: 73.4 }),
    null,
  );
  assert.equal(
    getValidPropertyCoordinates({ coordinatesProvided: true, lat: 30.8, lng: 181 }),
    null,
  );
  assert.equal(
    getValidPropertyCoordinates({ coordinatesProvided: true, lat: 0, lng: 0 }),
    null,
  );
  assert.equal(
    getValidPropertyCoordinates({
      coordinatesProvided: true,
      lat: 30.8,
      lng: 73.4,
      location: { latitude: 30.9, longitude: Number.NaN },
    })?.latitude,
    30.8,
  );
});

test('detail keeps live API, media, contact, and gated scheduling interactions wired', () => {
  for (const action of [
    'getProperty',
    'incrementView',
    'submitInquiry',
    'bookAppointment',
    'shareProperty',
    'recordVisit',
    'toggleSaved',
    'openDirections',
    'PropertyGalleryModal',
    'PropertyMediaStrip',
    'publicWhatsAppUrl',
    'PUBLIC_CONTACT_PHONE_E164',
  ]) assert.match(screen, new RegExp(`\\b${action}\\b`), `${action} should remain wired`);

  assert.match(screen, /const openInquiry = \(\) => \{\s*if \(requireSignIn\('inquiry'\)\)/);
  assert.match(screen, /const openBooking = \(\) => \{\s*if \(requireSignIn\('visit'\)\)/);
  assert.match(screen, /<StaticMap[\s\S]*?satellite=\{false\}/);
  assert.match(screen, /propertyLoadState === 'loading'/);
  assert.match(screen, /propertyLoadState === 'error'/);
  assert.match(screen, /detail-save-property-\$\{property\.id\}/);
  assert.match(screen, /Linking\.openURL\(`tel:\$\{PUBLIC_CONTACT_PHONE_E164\}`\)/);
  assert.match(screen, /Linking\.openURL\(waUrl\)/);
});

test('trust and location UI stay data-dependent and avoid fabricated claims', () => {
  assert.match(screen, /property\.verified === true &&/);
  assert.match(screen, /OG Verified/);
  assert.match(screen, /getValidPropertyCoordinates\(property\)/);
  assert.match(screen, /propertyCoordinates && property\.locationDetails\.gps/);
  assert.doesNotMatch(screen, /Listing reviewed by OG Landmark|Agent identity verified|Property details cross-checked|Contact information confirmed/i);
  assert.doesNotMatch(screen, /INVESTMENT SCORE|OG Landmark investment rating/i);
  assert.doesNotMatch(screen, /[\u{1F300}-\u{1FAFF}]/u, 'the property screen must not use emoji glyphs');
});

test('About this property uses a full-width, wrapping description card', () => {
  assert.match(screen, /About this property/);
  assert.match(screen, /PROPERTY DESCRIPTION/);
  assert.match(screen, /styles\.aboutDescriptionText/);
  assert.match(screen, /aboutDescriptionText:\s*\{[^}]*width: '100%'[^}]*flexShrink: 1/);
  assert.match(screen, /aboutCard:\s*\{[^}]*width: '100%'/);
  assert.match(screen, /aboutBadges:\s*\{[^}]*flexDirection: 'row'[^}]*flexWrap: 'wrap'/);
  assert.match(screen, /documentsGrid:\s*\{[^}]*flexDirection: 'row'[^}]*flexWrap: 'wrap'/);
  assert.match(screen, /documentChip:\s*\{[^}]*width: '48%'/);
  assert.match(screen, /documentChipText:\s*\{[^}]*flexShrink: 1/);
  assert.doesNotMatch(screen, /<Text[^>]*styles\.aboutDescriptionText[^>]*numberOfLines=/);
});

test('location summary uses spacious stacked metadata rows', () => {
  assert.match(screen, /const listingMetaRows = \[/);
  assert.match(screen, /listingMetaRows\.map\(\(row, index\)/);
  assert.match(screen, /listingMetaRow:\s*\{[^}]*minHeight: 52[^}]*borderBottomWidth: 1/);
  assert.match(screen, /metaValue:\s*\{[^}]*flex: 1[^}]*textAlign: 'right'/);
  assert.match(screen, /detailMapCard:\s*\{[^}]*marginTop: 16/);
});
