import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { buildCreatePropertyPayload } from '../lib/listingPayload';

const screenSource = readFileSync(
  resolve(fileURLToPath(new URL('../app/post/listing.tsx', import.meta.url))),
  'utf8',
);
const storeSource = readFileSync(
  resolve(fileURLToPath(new URL('../lib/listingsStore.ts', import.meta.url))),
  'utf8',
);

const listing = {
  title: 'House for Sale in Okara',
  type: 'House',
  status: 'For Sale',
  price: 0,
  area: 0,
  areaUnit: 'Marla',
  bedrooms: 0,
  bathrooms: 0,
  city: 'Okara',
  neighborhood: '',
  description: '',
};

test('draft payload is persisted with Draft status and explicit draft submission state', () => {
  const payload = buildCreatePropertyPayload(listing, 'draft');
  assert.equal(payload.listingStatus, 'Draft');
  assert.equal(payload.submissionState, 'draft');
  assert.equal(payload.price, 0);
  assert.equal(payload.area, 0);
});

test('normal listing submission remains queued for admin review', () => {
  const payload = buildCreatePropertyPayload(listing);
  assert.equal(payload.listingStatus, 'Pending');
  assert.equal(payload.submissionState, 'submitted');
});

test('Save draft skips required-field validation but uses the real listing store create flow', () => {
  assert.match(screenSource, /testID="save-listing-draft"/);
  assert.match(screenSource, /onPress=\{\(\) => submit\(true\)\}/);
  assert.match(screenSource, /if \(!saveDraft && !validate\(\)\)/);
  assert.match(screenSource, /addUserListing\(listing, saveDraft \? 'draft' : 'submitted'\)/);
  assert.match(storeSource, /buildCreatePropertyPayload\(newEntry, submissionState\)/);
  assert.match(storeSource, /entry\.listingStatus === 'Draft'[\s\S]*submissionState: 'draft'/);
});

test('primary action is explicitly for review and featured billing is unavailable', () => {
  assert.match(screenSource, /Submit for review/);
  assert.match(screenSource, /Coming soon/);
  assert.doesNotMatch(screenSource, /checkout|charge card|payment successful/i);
});

test('review consent starts unchecked and draft saving remains available while editing', () => {
  assert.match(screenSource, /const \[reviewConsent, setReviewConsent\] = useState\(false\)/);
  assert.match(screenSource, /<Pressable\s+testID="save-listing-draft"/);
});

test('nearby places and call-time preferences are saved with listing details', () => {
  assert.match(screenSource, /nearbyPlaces:\s*''/);
  assert.match(screenSource, /bestTimeToCall:\s*'Anytime'/);
  assert.match(screenSource, /label="Nearby places"/);
  assert.match(screenSource, /<Label colors=\{colors\}>Best time to call<\/Label>/);
  assert.match(screenSource, /form\.nearbyPlaces \? `Nearby Places:/);
  assert.match(screenSource, /form\.allowCalls \? `Preferred Call Time:/);
});
