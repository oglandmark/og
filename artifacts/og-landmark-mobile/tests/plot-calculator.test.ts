import assert from 'node:assert/strict';
import test from 'node:test';
import { computePlotArea } from '../lib/plotCalculator';

test('valid triangle measurements return an exact area', () => {
  const result = computePlotArea(3, { A: '3', B: '4', C: '5' }, 'ft', 'accurate');

  assert.equal(typeof result, 'object');
  if (typeof result === 'string') return;
  assert.equal(result.sqft, 6);
  assert.equal(result.isEstimate, false);
});

test('accurate quadrilateral triangulation uses the measured diagonal', () => {
  const diagonal = String(Math.hypot(100, 60));
  const result = computePlotArea(
    4,
    { A: '100', B: '60', C: '100', D: '60', AC: diagonal },
    'ft',
    'accurate',
  );

  assert.equal(typeof result, 'object');
  if (typeof result === 'string') return;
  assert.ok(Math.abs(result.sqft - 6000) < 1e-8);
  assert.equal(result.isEstimate, false);
  assert.match(result.note ?? '', /Accurate triangulation/);
});

test('accurate five-sided plots use both diagonals from corner A', () => {
  const result = computePlotArea(
    5,
    {
      A: '4',
      B: '3',
      C: String(Math.sqrt(5)),
      D: String(Math.sqrt(5)),
      E: '3',
      AC: '5',
      AD: String(Math.sqrt(20)),
    },
    'ft',
    'accurate',
  );

  assert.equal(typeof result, 'object');
  if (typeof result === 'string') return;
  assert.ok(Math.abs(result.sqft - 14) < 1e-8);
  assert.equal(result.isEstimate, false);
});

test('accurate six-sided plots use all three diagonals from corner A', () => {
  const result = computePlotArea(
    6,
    {
      A: '4',
      B: String(Math.sqrt(13)),
      C: String(Math.sqrt(13)),
      D: '4',
      E: String(Math.sqrt(13)),
      F: String(Math.sqrt(13)),
      AC: String(Math.sqrt(45)),
      AD: String(Math.sqrt(52)),
      AE: '6',
    },
    'ft',
    'accurate',
  );

  assert.equal(typeof result, 'object');
  if (typeof result === 'string') return;
  assert.ok(Math.abs(result.sqft - 36) < 1e-8);
  assert.equal(result.isEstimate, false);
});

test('accurate mode requires the diagonal for an irregular four-sided plot', () => {
  const result = computePlotArea(4, { A: '100', B: '60', C: '100', D: '60' }, 'ft', 'accurate');

  assert.equal(typeof result, 'string');
  if (typeof result !== 'string') return;
  assert.match(result, /Diagonal A–C/);
});

test('basic four-side mode remains explicitly approximate', () => {
  const result = computePlotArea(4, { A: '100', B: '60', C: '100', D: '60' }, 'ft', 'basic');

  assert.equal(typeof result, 'object');
  if (typeof result === 'string') return;
  assert.equal(result.isEstimate, true);
  assert.match(result.note ?? '', /Basic estimate/);
});

test('degenerate triangle sides are never labeled exact', () => {
  const result = computePlotArea(3, { A: '1', B: '2', C: '3' }, 'ft', 'accurate');

  assert.equal(typeof result, 'object');
  if (typeof result === 'string') return;
  assert.equal(result.isEstimate, true);
  assert.match(result.note ?? '', /Approximate estimate/);
});
