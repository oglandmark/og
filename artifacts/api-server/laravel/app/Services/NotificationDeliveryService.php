<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

final class NotificationDeliveryService
{
    private const CATEGORY_OVERRIDES = [
        'PROPERTY_APPROVED' => 'properties',
        'PROPERTY_REJECTED' => 'properties',
        'PROPERTY_SUBMITTED' => 'properties',
        'PROPERTY_CHANGES_REQUESTED' => 'properties',
        'PROPERTY_STATUS_UPDATED' => 'properties',
    ];

    private const CATEGORIES = [
        'properties',
        'projects',
        'announcements',
        'promotional',
        'account',
        'system',
        'visits',
        'messages',
    ];

    /**
     * Record one durable notification per eligible recipient and queue Expo
     * deliveries. Call deliver() only after the app_data transaction commits.
     *
     * @return array{created: array<int, array<string, mixed>>, deliveries: array<int, array<string, mixed>>}
     */
    public function createForRecipients(array &$data, array $recipientIds, array $payload): array
    {
        $data['notifications'] = is_array($data['notifications'] ?? null) ? $data['notifications'] : [];
        $data['notificationEvents'] = is_array($data['notificationEvents'] ?? null) ? $data['notificationEvents'] : [];
        $data['notificationPreferences'] = is_array($data['notificationPreferences'] ?? null) ? $data['notificationPreferences'] : [];
        $data['pushDevices'] = is_array($data['pushDevices'] ?? null) ? $data['pushDevices'] : [];
        $data['users'] = is_array($data['users'] ?? null) ? $data['users'] : [];

        $type = strtoupper((string) ($payload['type'] ?? 'SYSTEM_UPDATE'));
        $category = $this->category($type, $payload['category'] ?? null);
        $baseEventKey = (string) ($payload['eventKey'] ?? $type.':'.($payload['entityType'] ?? '').':'.($payload['entityId'] ?? ''));
        $globalPushEnabled = ($data['mobileSettings']['pushNotificationsEnabled'] ?? true) !== false;
        $created = [];
        $deliveries = [];

        foreach (array_values(array_unique(array_filter(array_map('intval', $recipientIds), fn (int $id): bool => $id > 0))) as $recipientId) {
            $preferences = $data['notificationPreferences'][(string) $recipientId] ?? [];
            if (! is_array($preferences)) $preferences = [];
            if (($payload['mandatory'] ?? false) !== true && ($preferences[$category] ?? true) === false) continue;

            $frequency = $preferences['frequency'] ?? 'immediate';
            if (! in_array($frequency, ['immediate', 'daily', 'weekly'], true)) $frequency = 'immediate';
            $alwaysImmediate = ($payload['alwaysImmediate'] ?? false) === true;
            $isImmediate = ($payload['mandatory'] ?? false) === true
                || $alwaysImmediate
                || $frequency === 'immediate';
            $deferUntilDeviceRegistration = ($payload['deferPushUntilDevice'] ?? false) === true
                && $globalPushEnabled
                && $isImmediate;
            $eventKey = $recipientId.':'.$baseEventKey;
            if (in_array($eventKey, $data['notificationEvents'], true)) continue;

            $id = max(1000, (int) ($data['nextId'] ?? 1000)) + 1;
            $data['nextId'] = $id;
            $now = now()->toIso8601String();
            $body = trim((string) ($payload['body'] ?? $payload['message'] ?? ''));
            $item = [
                'id' => $id,
                'notificationId' => (string) $id,
                'recipientUserId' => $recipientId,
                'userId' => $recipientId,
                'type' => $type,
                'category' => $category,
                'title' => trim((string) ($payload['title'] ?? 'OG Landmark Update')),
                'message' => $body,
                'body' => $body,
                'imageUrl' => $payload['imageUrl'] ?? null,
                'entityType' => $payload['entityType'] ?? null,
                'entityId' => $payload['entityId'] ?? null,
                'propertyId' => $payload['propertyId'] ?? (($payload['entityType'] ?? null) === 'property' ? ($payload['entityId'] ?? null) : null),
                'projectId' => $payload['projectId'] ?? (($payload['entityType'] ?? null) === 'project' ? ($payload['entityId'] ?? null) : null),
                'announcementId' => $payload['announcementId'] ?? (($payload['entityType'] ?? null) === 'announcement' ? ($payload['entityId'] ?? null) : null),
                'deepLink' => $payload['deepLink'] ?? '/notifications',
                'priority' => $payload['priority'] ?? 'NORMAL',
                'deliveryFrequency' => $isImmediate ? 'immediate' : $frequency,
                'isRead' => false,
                'read' => false,
                'readAt' => null,
                'userDeletedAt' => null,
                'createdAt' => $now,
                'timestamp' => $now,
                'expiresAt' => $payload['expiresAt'] ?? null,
                'metadata' => is_array($payload['metadata'] ?? null) ? $payload['metadata'] : [],
                'eventKey' => $eventKey,
                'pushPendingForDevice' => false,
            ];
            array_unshift($data['notifications'], $item);
            $data['notificationEvents'][] = $eventKey;
            $created[] = $item;

            if (! $globalPushEnabled || ! $isImmediate) continue;

            $tokens = [];
            foreach ($data['pushDevices'] as $device) {
                if ((int) ($device['userId'] ?? 0) === $recipientId
                    && ($device['isActive'] ?? true) !== false
                    && is_string($device['pushToken'] ?? null)) {
                    $tokens[] = $device['pushToken'];
                }
            }
            foreach ($data['users'] as $user) {
                if ((int) ($user['id'] ?? 0) === $recipientId && is_string($user['pushToken'] ?? null)) {
                    $tokens[] = $user['pushToken'];
                    break;
                }
            }
            $tokens = array_values(array_unique($tokens));
            if ($tokens === []) {
                if ($deferUntilDeviceRegistration) {
                    $data['notifications'][0]['pushPendingForDevice'] = true;
                }
                continue;
            }
            foreach ($tokens as $token) {
                if ($this->isExpoPushToken($token)) {
                    $deliveries[] = ['token' => $token, 'notification' => $item];
                }
            }
        }

        if (count($data['notificationEvents']) > 10000) {
            $data['notificationEvents'] = array_slice($data['notificationEvents'], -10000);
        }

        return ['created' => $created, 'deliveries' => $deliveries];
    }

    /**
     * Send queued pushes after the durable records have been committed.
     *
     * @param array<int, array<string, mixed>> $deliveries
     */
    public function deliver(array $deliveries): array
    {
        $outcomes = [];
        foreach ($deliveries as $delivery) {
            $notification = $delivery['notification'] ?? [];
            try {
                $response = Http::acceptJson()
                    ->asJson()
                    ->timeout(8)
                    ->post('https://exp.host/--/api/v2/push/send', [
                        'to' => $delivery['token'] ?? '',
                        'title' => $notification['title'] ?? 'OG Landmark',
                        'body' => $notification['body'] ?? '',
                        'data' => [
                            'type' => $notification['type'] ?? 'SYSTEM_UPDATE',
                            'category' => $notification['category'] ?? 'system',
                            'notificationId' => $notification['notificationId'] ?? null,
                            'entityType' => $notification['entityType'] ?? null,
                            'entityId' => $notification['entityId'] ?? null,
                            'propertyId' => $notification['propertyId'] ?? null,
                            'projectId' => $notification['projectId'] ?? null,
                            'announcementId' => $notification['announcementId'] ?? null,
                            'imageUrl' => $notification['imageUrl'] ?? null,
                            'deepLink' => $notification['deepLink'] ?? '/notifications',
                        ],
                        'channelId' => $notification['category'] ?? 'system',
                        'sound' => 'default',
                        'priority' => 'high',
                    ]);

                $providerData = $response->json('data');
                $providerStatuses = [];
                if (is_array($providerData)) {
                    if (is_string($providerData['status'] ?? null)) $providerStatuses[] = $providerData['status'];
                    foreach ($providerData as $ticket) {
                        if (is_array($ticket) && is_string($ticket['status'] ?? null)) {
                            $providerStatuses[] = $ticket['status'];
                        }
                    }
                }
                $successful = $response->successful() && ! in_array('error', $providerStatuses, true);
                if (! $successful) {
                    Log::warning('Expo push delivery failed.', [
                        'notificationId' => $notification['notificationId'] ?? null,
                        'providerStatus' => $response->status(),
                        'providerMessage' => $response->json('data.message') ?? $response->json('message'),
                    ]);
                }
                $outcomes[] = [
                    'userId' => $delivery['userId'] ?? null,
                    'successful' => $successful,
                ];
            } catch (Throwable $error) {
                Log::warning('Expo push delivery could not reach the provider.', [
                    'notificationId' => $notification['notificationId'] ?? null,
                    'message' => $error->getMessage(),
                ]);
                $outcomes[] = [
                    'userId' => $delivery['userId'] ?? null,
                    'successful' => false,
                ];
            }
        }

        return $outcomes;
    }

    private function category(string $type, mixed $requested): string
    {
        if (isset(self::CATEGORY_OVERRIDES[$type])) return self::CATEGORY_OVERRIDES[$type];
        if (is_string($requested) && in_array($requested, self::CATEGORIES, true)) return $requested;
        if (str_contains($type, 'VISIT')) return 'visits';
        if (str_contains($type, 'MESSAGE')) return 'messages';
        if (str_contains($type, 'PROJECT')) return 'projects';
        if (str_contains($type, 'PROPERTY')) return 'properties';
        if (str_contains($type, 'ANNOUNCEMENT')) return $type === 'PROMOTIONAL_ANNOUNCEMENT' ? 'promotional' : 'announcements';
        if (str_contains($type, 'ACCOUNT') || str_contains($type, 'PROFILE') || str_contains($type, 'SECURITY')) return 'account';
        return 'system';
    }

    public function categoryForNotification(array $notification): string
    {
        return $this->category(
            strtoupper((string) ($notification['type'] ?? 'SYSTEM_UPDATE')),
            $notification['category'] ?? null,
        );
    }

    private function isExpoPushToken(string $token): bool
    {
        return preg_match('/^Expo(nent)?PushToken\[[^\]]+\]$/', $token) === 1;
    }
}
