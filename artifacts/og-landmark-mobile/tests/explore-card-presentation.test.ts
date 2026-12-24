import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  getCompletePropertyAddress,
  getExplorePropertyFacts,
  getPropertyCardLocation,
} from '../lib/exploreCardPresentation';

test('Explore cards show the full address and avoid repeating known location parts', () => {
  const address = getCompletePropertyAddress({
    address: 'House 4, Street 8, DHA Phase 6, Lahore',
    city: 'Lahore',
    location: {
      address: 'House 4, Street 8, DHA Phase 6, Lahore',
      streetAddress: 'House 4, Street 8',
      locality: 'DHA Phase 6',
      district: 'Lahore',
      tehsil: 'Lahore',
      city: 'Lahore',
      province: 'Punjab',
      country: 'Pakistan',
    },
  });

  assert.equal(address, 'House 4, Street 8, DHA Phase 6, Lahore, Punjab, Pakistan');
});

test('Explore cards build a useful address from structured location when street is missing', () => {
  const address = getCompletePropertyAddress({
    city: 'Okara',
    location: {
      locality: 'Renala Khurd',
      tehsil: 'Renala Khurd',
      district: 'Okara',
      city: 'Okara',
      province: 'Punjab',
      country: 'Pakistan',
    },
  });

  assert.equal(address, 'Renala Khurd, Okara, Punjab, Pakistan');
});

test('area labels appear on property cards and full addresses without repeating the city', () => {
  const property = {
    address: 'Main Boulevard, Okara',
    city: 'Okara',
    location: {
      areaLabel: 'Canal View Society',
      address: 'Main Boulevard, Okara',
      city: 'Okara',
      province: 'Punjab',
      country: 'Pakistan',
    },
  };

  assert.equal(getPropertyCardLocation(property), 'Canal View Society, Okara');
  assert.equal(
    getCompletePropertyAddress(property),
    'Canal View Society, Main Boulevard, Okara, Punjab, Pakistan',
  );
  assert.equal(
    getPropertyCardLocation({ city: 'Okara', location: { areaLabel: 'Model Town, Okara' } }),
    'Model Town, Okara',
  );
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
