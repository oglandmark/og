import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  getCompletePropertyAddress,
  getExplorePropertyFacts,
} from '../lib/exploreCardPresentation';

test('Explore addresses combine full address and structured location without duplicates', () => {
  const address = getCompletePropertyAddress({
    address: 'Street 4, Bahria Town Phase 7',
    city: 'Rawalpindi',
    location: {
      locality: 'Bahria Town Phase 7',
      tehsil: 'Rawalpindi',
      district: 'Rawalpindi',
      city: 'Rawalpindi',
      province: 'Punjab',
      country: 'Pakistan',
    },
  });

  assert.equal(address, 'Street 4, Bahria Town Phase 7, Rawalpindi, Punjab, Pakistan');
});

test('Explore cards surface four available residential facts', () => {
  const facts = getExplorePropertyFacts({
    type: 'House',
    status: 'For Sale',
    area: 20,
    bedrooms: 5,
    bathrooms: 4,
    amenities: ['Parking', 'Gas'],
  }, '1 Kanal');

  assert.deepEqual(facts.map((fact) => fact.label), ['1 Kanal', '5 beds', '4 baths', 'Parking']);
  assert.equal(facts.length, 4);
});

test('agricultural Explore cards use real crop, soil, and irrigation details', () => {
  const facts = getExplorePropertyFacts({
    type: 'Agriculture Land',
    status: 'For Sale',
    area: 80,
    agriDetails: {
      mainCrop: 'Wheat',
      soilType: 'Loam',
      nehriWater: true,
      tubeWell: true,
    },
  }, '4 Kanal');

  assert.deepEqual(facts.map((fact) => fact.label), ['4 Kanal', 'Wheat', 'Loam soil', 'Canal water']);
});
