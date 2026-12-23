const EXPO_PUSH_TOKEN_PATTERN = /^(?:Expo|Exponent)PushToken\[[^\]\r\n]+\]$/;

function isExpoPushToken(token) {
  return typeof token === 'string' && EXPO_PUSH_TOKEN_PATTERN.test(token.trim());
}

async function sendExpoPush(token, title, body, data = {}, dependencies = {}) {
  const normalizedToken = typeof token === 'string' ? token.trim() : '';
  const fetchImpl = dependencies.fetchImpl || globalThis.fetch;
  const logger = dependencies.logger || console;

  if (!isExpoPushToken(normalizedToken)) {
    logger.warn('Expo push skipped because the device token format is invalid.');
    return { status: 'invalid-token' };
  }

  try {
    const response = await fetchImpl('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        to: normalizedToken,
        title,
        body,
        data,
        channelId: data.category || 'system',
        sound: 'default',
      }),
    });
    const payload = await response.json().catch(() => null);
    const ticket = Array.isArray(payload?.data) ? payload.data[0] : payload?.data;

    if (!response.ok || ticket?.status === 'error') {
      logger.warn('Expo push provider rejected a notification.', {
        httpStatus: response.status,
        providerMessage: ticket?.message || payload?.message || 'Provider rejected the notification.',
        errorCode: ticket?.details?.error || null,
      });
      return { status: 'rejected' };
    }

    return { status: 'accepted', ticketId: ticket?.id || null };
  } catch (error) {
    logger.warn('Expo push request failed.', {
      message: error instanceof Error ? error.message : String(error),
    });
    return { status: 'failed' };
  }
}

module.exports = { isExpoPushToken, sendExpoPush };
