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
  assert.match(screenSource, /onPress=\{\(\) => editingListing \? submit\(false\) : submit\(true\)\}/);
  assert.match(screenSource, /if \(!saveDraft && !validate\(\)\)/);
  assert.match(screenSource, /addUserListing\(listing, saveDraft \? 'draft' : 'submitted'\)/);
  assert.match(storeSource, /buildCreatePropertyPayload\(newEntry, submissionState\)/);
  assert.match(storeSource, /entry\.listingStatus === 'Draft'[\s\S]*submissionState: 'draft'/);
});

test('primary action submits for review and promotion cards are removed', () => {
  assert.match(screenSource, /Submit for review/);
  assert.doesNotMatch(screenSource, /Get more views|Standard|Featured|PKR 2,500|Recommended|Coming soon/i);
  assert.doesNotMatch(screenSource, /checkout|charge card|payment successful/i);
});

test('review consent starts unchecked and edit actions never claim to save as draft', () => {
  assert.match(screenSource, /const \[reviewConsent, setReviewConsent\] = useState\(false\)/);
  assert.match(screenSource, /<Pressable\s+testID="save-listing-draft"/);
  assert.match(screenSource, /editingListing \? 'Save changes' : 'Save draft'/);
});

test('nearby places and call-time preferences are saved with listing details', () => {
  assert.match(screenSource, /nearbyPlaces:\s*''/);
  assert.match(screenSource, /bestTimeToCall:\s*'Anytime'/);
  assert.match(screenSource, /label="Nearby places"/);
  assert.match(screenSource, /<Label colors=\{colors\}>Best time to call<\/Label>/);
  assert.match(screenSource, /form\.nearbyPlaces \? `Nearby Places:/);
  assert.match(screenSource, /form\.allowCalls \? `Preferred Call Time:/);
});

test('the form follows the reference hierarchy with a compact header, five live stages and a separate live quality score', () => {
  assert.match(screenSource, /testID="post-ad-back"/);
  assert.match(screenSource, /testID="post-ad-help"/);
  assert.match(screenSource, /const progressStages = \[/);
  assert.match(screenSource, /Step \{activeStageIndex \+ 1\} of 5/);
  assert.match(screenSource, /const qualityScore = qualityChecks\.reduce/);
  assert.match(screenSource, /Ad quality score/);
  assert.doesNotMatch(screenSource, /LISTING PROGRESS|ListingProgress|SECTION [1-8]/);
  const typeIndex = screenSource.indexOf('<StepType');
  const mediaIndex = screenSource.indexOf('<StepMedia');
  const basicIndex = screenSource.indexOf('<StepBasic');
  const locationIndex = screenSource.indexOf('<StepLocation');
  const documentsIndex = screenSource.indexOf('<StepDocs');
  const previewIndex = screenSource.indexOf('<StepPreview');
  assert.ok(typeIndex >= 0 && typeIndex < mediaIndex);
  assert.ok(mediaIndex < basicIndex && basicIndex < locationIndex);
  assert.ok(locationIndex < documentsIndex && documentsIndex < previewIndex);
});

test('media and ownership UI does not invent photos, distances or document upload', () => {
  assert.match(screenSource, /testID="add-listing-photos"/);
  assert.match(screenSource, /Choose the documents you can provide for admin verification/);
  assert.match(screenSource, /Document files cannot be uploaded here/);
  assert.match(screenSource, /NEARBY_PLACE_OPTIONS/);
  assert.doesNotMatch(screenSource, /Get more views|Standard|Featured|PKR 2,500|Recommended|Coming soon/i);
  assert.doesNotMatch(screenSource, /Upload document|0\.5 km|1\.2 km|checkout|payment successful/i);
});

test('property picker leads with four compact tiles and retains all property types in the expanded chooser', () => {
  const tileBlock = screenSource.match(/const PRIMARY_TYPE_TILES:[\s\S]*?\n\];/)?.[0] ?? '';
  assert.match(tileBlock, /key: 'House', label: 'House'/);
  assert.match(tileBlock, /key: 'Apartment', label: 'Apartment'/);
  assert.match(tileBlock, /key: 'Residential Plot', label: 'Plot'/);
  assert.match(tileBlock, /key: 'Shop', label: 'Commercial'/);
  assert.match(screenSource, /More property types/);

  const fullTypeBlock = screenSource.match(/const PROPERTY_TYPES: PropType\[\] = \[([\s\S]*?)\n\];/)?.[1] ?? '';
  assert.equal([...fullTypeBlock.matchAll(/\{ key:/g)].length, 20);
  assert.match(screenSource, /TYPE_GROUPS\.map/);
  assert.match(screenSource, /PRIMARY_TYPE_TILES\.some/);
});

test('form sections use gold-marker headings, flat hierarchy, and distinct price-size and feature sections', () => {
  assert.match(screenSource, /function SectionHeading/);
  assert.match(screenSource, /sectionMarker:\s*\{[^}]*width:\s*3/);
  assert.match(screenSource, /formSection:\s*\{\s*marginBottom:/);
  assert.doesNotMatch(screenSource, /<View style=\{\[s\.formSection, \{ backgroundColor:/);
  const typeIndex = screenSource.indexOf('<StepType');
  const mediaIndex = screenSource.indexOf('<StepMedia');
  const basicIndex = screenSource.indexOf('<StepBasic');
  const priceSizeIndex = screenSource.indexOf('<StepPriceSize');
  const commonChoicesIndex = screenSource.indexOf('<StepCommonChoices');
  const featuresIndex = screenSource.indexOf('<StepFeatures');
  const locationIndex = screenSource.indexOf('<StepLocation');
  assert.ok(typeIndex < mediaIndex && mediaIndex < basicIndex);
  assert.ok(basicIndex < priceSizeIndex && priceSizeIndex < commonChoicesIndex);
  assert.ok(commonChoicesIndex < featuresIndex && featuresIndex < locationIndex);
  assert.match(screenSource, /SectionHeading title="Price and size"/);
  assert.match(screenSource, /SectionHeading title="Furnishing"/);
  assert.match(screenSource, /SectionHeading title="Possession"/);
  assert.match(screenSource, /testID="listing-video-toggle"/);
});
