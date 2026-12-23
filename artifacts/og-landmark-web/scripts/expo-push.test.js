const assert = require('node:assert/strict');
const test = require('node:test');
const { isExpoPushToken, sendExpoPush } = require('../lib/expo-push');

test('accepts both supported Expo push token prefixes', () => {
  assert.equal(isExpoPushToken('ExpoPushToken[device-token]'), true);
  assert.equal(isExpoPushToken('ExponentPushToken[device-token]'), true);
  assert.equal(isExpoPushToken('ExpoPushToken'), false);
  assert.equal(isExpoPushToken('not-a-push-token'), false);
});

test('sends pushes for both supported token formats', async () => {
  const sentTokens = [];
  const logger = { warn: () => assert.fail('valid tokens should not warn') };
  const fetchImpl = async (_url, options) => {
    sentTokens.push(JSON.parse(options.body).to);
    return { ok: true, status: 200, json: async () => ({ data: { status: 'ok', id: 'ticket-id' } }) };
  };

  for (const token of ['ExpoPushToken[device-a]', 'ExponentPushToken[device-b]']) {
    const result = await sendExpoPush(token, 'Property approved', 'Your listing is live.', {}, { fetchImpl, logger });
    assert.equal(result.status, 'accepted');
  }

  assert.deepEqual(sentTokens, ['ExpoPushToken[device-a]', 'ExponentPushToken[device-b]']);
});

test('reports provider rejections without logging the device token', async () => {
  const warnings = [];
  const token = 'ExpoPushToken[private-device-token]';
  const result = await sendExpoPush(token, 'Property approved', 'Your listing is live.', {}, {
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      json: async () => ({ data: { status: 'error', message: 'Invalid credentials', details: { error: 'InvalidCredentials' } } }),
    }),
    logger: { warn: (...args) => warnings.push(args) },
  });

  assert.equal(result.status, 'rejected');
  assert.match(warnings[0][0], /provider rejected/i);
  assert.equal(warnings[0][1].errorCode, 'InvalidCredentials');
  assert.equal(JSON.stringify(warnings).includes(token), false);
});

test('does not send an invalid token and explains why it was skipped', async () => {
  const warnings = [];
  let sendCount = 0;
  const result = await sendExpoPush('ExpoGoToken[device]', 'Title', 'Body', {}, {
    fetchImpl: async () => { sendCount += 1; },
    logger: { warn: (...args) => warnings.push(args) },
  });

  assert.equal(result.status, 'invalid-token');
  assert.equal(sendCount, 0);
  assert.match(warnings[0][0], /format is invalid/i);
});
