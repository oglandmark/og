import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const base = new URL('../', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, base), 'utf8');
const home = read('app/(tabs)/index.tsx');
const profile = read('app/(tabs)/profile.tsx');
const legal = read('app/settings/legal.tsx');
const aboutContent = legal.match(/function AboutContent[\s\S]*?\n}\n\nfunction SecurityContent/)?.[0] ?? '';

test('Home and Profile About Us entries open the full mobile About page', () => {
  const companyItems = home.match(/const companyItems: DrawerItem\[\] = \[[\s\S]*?\n\];/)?.[0] ?? '';
  assert.match(companyItems, /label: 'About Us'[\s\S]*?route: '\/settings\/legal\?section=about'/);
  assert.match(home, /if \(item\.route\) onNavigate\(item\.route\); else if \(item\.info\)/);
  assert.match(profile, /label="About Us" sublabel="Our company, purpose and principles"[\s\S]*?router\.push\('\/settings\/legal\?section=about' as any\)/);
  assert.doesNotMatch(home, /OG Landmark and OG Exports Private Limited are separate businesses[\s\S]*?info:/);
});

test('mobile About page uses the supplied brand statements and complete company sections', () => {
  assert.ok(aboutContent.length > 0, 'AboutContent component should be present');
  for (const phrase of [
    'Your Property. Your Opportunity.',
    'OUR VISION',
    'To become a leading and trusted name in the real estate industry by creating a modern property ecosystem',
    'OUR MISSION',
    'To simplify real estate through technology, professional services, and customer-focused solutions',
    'Buy and sell: connect property buyers and sellers.',
    'Property marketing: help owners and developers increase property and project visibility.',
    'Residential houses',
    'Apartments',
    'Commercial properties',
    'Offices and shops',
    'Agricultural land',
    'Residential and commercial plots',
    'Real-estate development projects',
    'Housing schemes and societies',
    'Commercial buildings and plazas',
    'Trust & Transparency',
    'Professional Excellence',
    'Innovation',
    'Customer Commitment',
    'Growth & Opportunity',
    'A comprehensive real-estate platform.',
    'Multiple property categories under one roof.',
    'Opportunities for property owners and developers.',
    'our commitment is to make every property journey more convenient, informed, and accessible.',
    'Redefining Real Estate. Building Better Opportunities.',
    'Discover. Connect. Invest. Grow.',
  ]) {
    assert.ok(aboutContent.includes(phrase), `mobile About page is missing: ${phrase}`);
  }
  assert.doesNotMatch(aboutContent, /Our roots are in Okara District|5,000|12,000|150\+|AI-powered|RERA regulations/i);
});
