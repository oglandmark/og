import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';

const screen = readFileSync(
  resolve(import.meta.dirname, '..', 'app', 'agent', '[id].tsx'),
  'utf8',
);
const directory = readFileSync(
  resolve(import.meta.dirname, '..', 'app', 'agent', 'find.tsx'),
  'utf8',
);

test('Verified Agents directory uses OG Landmark branding and a clear filter layout', () => {
  assert.match(directory, /<BrandMark inverse compact showName=\{false\}/);
  assert.match(directory, /<NavyGradientSurface/);
  assert.match(directory, /OG LANDMARK NETWORK/);
  assert.match(directory, /Find your local property expert/);
  assert.match(directory, /st\.filterPanel/);
  assert.match(directory, /Refine your search/);
  assert.match(directory, /Filter by expertise, service area, and experience/);
  assert.match(directory, /colors\.marketplaceGold/);
  assert.match(directory, /testID="agent-directory-verified-toggle"/);
});

test('Verified Agents directory preserves live records, filters, and contact actions', () => {
  assert.match(directory, /const records = await getAgents\(\)/);
  assert.match(directory, /setAgents\(records\.map\(apiAgentToSample\)\)/);
  assert.match(directory, /specialty !== 'All'/);
  assert.match(directory, /location !== 'All'/);
  assert.match(directory, /matchesExp\(a\.years, expBucket\)/);
  assert.match(directory, /testID=\{`agent-directory-call-\$\{agent\.id\}`\}/);
  assert.match(directory, /testID=\{`agent-directory-whatsapp-\$\{agent\.id\}`\}/);
});

test('Agent profile uses the branded, borderless marketplace presentation', () => {
  assert.match(screen, /backgroundColor: colors\.marketplaceCanvas/);
  assert.match(screen, /<BrandMark inverse compact showName=\{false\}/);
  assert.match(screen, /<ProfileSectionHeading title="Client Reviews"/);
  assert.match(screen, /<ProfileSectionHeading title="Agent Listings"/);
  assert.match(screen, /styles\.profileCard/);
  assert.match(screen, /marketplaceGold/);
  assert.match(screen, /section:\s*\{[^}]*borderRadius:/);
  assert.doesNotMatch(screen, /section:\s*\{[^}]*borderWidth:/);
});

test('Agent profile keeps every public contact and inquiry action', () => {
  assert.match(screen, /PUBLIC_CONTACT_PHONE_E164/);
  assert.match(screen, /publicWhatsAppUrl\(/);
  assert.match(screen, /onPress: \(\) => setVisitOpen\(true\)/);
  assert.match(screen, /onPress: \(\) => setContactOpen\(true\)/);
  assert.match(screen, /Share\.share\(/);
  assert.match(screen, /<VisitSchedulerModal/);
});

test('Agent profile actions and listing filters remain accessible to UI tests', () => {
  assert.match(screen, /testID=\{`agent-profile-action-/);
  assert.match(screen, /testID=\{`agent-listings-tab-/);
  assert.match(screen, /accessibilityLabel=\{`\$\{a\.label\} \$\{agent\.displayName\}`\}/);
});
