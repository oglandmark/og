import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  getPropertyDescriptionForDisplay,
  getPropertyDetailMetadata,
} from '../lib/propertyDetailPresentation';

test('property detail metadata uses submitted ownership, negotiable, feature, and document fields', () => {
  const metadata = getPropertyDetailMetadata({
    description: 'Commercial apartments for sale.',
    propertyDetails: {
      ownershipStatus: 'Owner',
      isNegotiable: true,
      documents: ['Sale Deed'],
      features: ['Security'],
    },
    features: ['Parking', 'Elevator'],
    documents: ['Ownership Documents', 'Sale Deed'],
  });

  assert.deepEqual(metadata, {
    isNegotiable: true,
    ownershipStatus: 'Owner',
    features: ['Parking', 'Elevator'],
    documents: ['Ownership Documents', 'Sale Deed'],
  });
});

test('property detail metadata falls back to submitted description tags', () => {
  const metadata = getPropertyDetailMetadata({
    description: 'Commercial apartments for sale.\n\nOwnership: Owner\n\nPrice is negotiable\n\nDocuments: Sale Deed, NOC',
  });

  assert.equal(metadata.isNegotiable, true);
  assert.equal(metadata.ownershipStatus, 'Owner');
  assert.deepEqual(metadata.documents, ['Sale Deed', 'NOC']);
  assert.equal(getPropertyDescriptionForDisplay('Commercial apartments for sale.\n\nOwnership: Owner\n\nPrice is negotiable\n\nDocuments: Sale Deed, NOC'), 'Commercial apartments for sale.');
});

test('direct metadata takes precedence over nested metadata and description text', () => {
  const metadata = getPropertyDetailMetadata({
    description: 'Price is negotiable',
    ownershipStatus: 'Joint',
    isNegotiable: false,
    propertyDetails: { ownershipStatus: 'Owner', isNegotiable: true },
  });

  assert.equal(metadata.isNegotiable, false);
  assert.equal(metadata.ownershipStatus, 'Joint');
});

