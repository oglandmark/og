<?php

namespace App\Services;

use Illuminate\Support\Carbon;
use Throwable;

final class ScheduledNotificationDigestService
{
    private const TIMEZONE = 'Asia/Karachi';

    public function __construct(
        private readonly LegacyDataStore $store,
        private readonly NotificationDeliveryService $notifications,
    ) {}

    public function dispatchDue(): int
    {
        return $this->dispatch();
    }

    private function dispatch(): int
    {
        $batch = $this->store->mutate(function (array &$data): array {
            if (($data['mobileSettings']['pushNotificationsEnabled'] ?? true) === false) {
                return ['deliveries' => [], 'batches' => []];
            }

            $data['notifications'] = is_array($data['notifications'] ?? null) ? $data['notifications'] : [];
            $data['notificationPreferences'] = is_array($data['notificationPreferences'] ?? null)
                ? $data['notificationPreferences']
                : [];
            $now = Carbon::now(self::TIMEZONE);
            $deliveries = [];
            $batches = [];
            $recipientIds = [];
            foreach ($data['notifications'] as $item) {
                $recipientId = (int) ($item['userId'] ?? $item['recipientUserId'] ?? $item['recipientId'] ?? 0);
                if ($recipientId > 0) {
                    $recipientIds[$recipientId] = true;
                }
            }

            foreach (array_keys($recipientIds) as $recipientId) {
                $user = $this->findActiveUser($data['users'] ?? [], (int) $recipientId);
                if ($user === null) continue;

                $preferences = $data['notificationPreferences'][(string) $recipientId] ?? [];
                if (! is_array($preferences)) $preferences = [];
                $frequency = $preferences['frequency'] ?? 'immediate';
                if (! in_array($frequency, ['immediate', 'daily', 'weekly'], true)) continue;
                $forceImmediate = $frequency === 'immediate';

                $tokens = $this->activeTokens($data, (int) $recipientId, $user);
                if ($tokens === []) continue;

                $selectedIndexes = [];
                foreach ($data['notifications'] as $index => $item) {
                    $itemRecipientId = (int) ($item['userId'] ?? $item['recipientUserId'] ?? $item['recipientId'] ?? 0);
                    if ($itemRecipientId !== (int) $recipientId
                        || ! in_array($item['deliveryFrequency'] ?? null, ['daily', 'weekly'], true)
                        || ! empty($item['pushDigestSentAt'])
                        || ! empty($item['userDeletedAt'])
                        || ($item['isRead'] ?? $item['read'] ?? false)) {
                        continue;
                    }

                    $category = (string) ($item['category'] ?? 'system');
                    if (($preferences[$category] ?? true) === false) continue;

                    if (! $forceImmediate) {
                        $dueAt = $this->dueAt($item, (string) $frequency);
                        if ($dueAt === null || $dueAt->greaterThan($now)) continue;
                    }

                    $expiresAt = $item['expiresAt'] ?? null;
                    if (is_string($expiresAt) && $expiresAt !== '') {
                        try {
                            if (Carbon::parse($expiresAt)->lessThanOrEqualTo($now)) continue;
                        } catch (Throwable) {
                            continue;
                        }
                    }

                    $selectedIndexes[] = $index;
                }

                if ($selectedIndexes === []) continue;

                $batchId = 'digest:'.$recipientId.':'.$frequency.':'.$now->format('YmdHi');
                $count = count($selectedIndexes);
                $title = $forceImmediate
                    ? 'Your OG Landmark updates'
                    : ($frequency === 'daily' ? 'Your daily OG Landmark update' : 'Your weekly OG Landmark update');
                $body = $count === 1
                    ? '1 new notification is waiting in your inbox. Open OG Landmark to review it.'
                    : $count.' new notifications are waiting in your inbox. Open OG Landmark to review them.';
                $payload = [
                    'type' => 'NOTIFICATION_DIGEST',
                    'category' => 'system',
                    'title' => $title,
                    'body' => $body,
                    'notificationId' => null,
                    'deepLink' => '/notifications',
                    'priority' => 'NORMAL',
                ];

                foreach ($selectedIndexes as $index) {
                    $data['notifications'][$index]['pushDigestSentAt'] = $now->toIso8601String();
                    $data['notifications'][$index]['pushDigestBatchId'] = $batchId;
                }
                $batches[$batchId] = (int) $recipientId;

                foreach ($tokens as $token) {
                    $deliveries[] = [
                        'userId' => (int) $recipientId,
                        'token' => $token,
                        'notification' => $payload,
                    ];
                }
            }

            return ['deliveries' => $deliveries, 'batches' => $batches];
        });

        if ($batch['deliveries'] === []) return 0;

        $outcomes = $this->notifications->deliver($batch['deliveries']);
        $successfulUsers = [];
        foreach ($outcomes as $outcome) {
            if (($outcome['successful'] ?? false) && isset($outcome['userId'])) {
                $successfulUsers[(int) $outcome['userId']] = true;
            }
        }

        $successfulBatches = [];
        $failedBatches = [];
        foreach ($batch['batches'] as $batchId => $userId) {
            if (isset($successfulUsers[$userId])) $successfulBatches[] = $batchId;
            else $failedBatches[] = $batchId;
        }
        $settledBatches = [...$successfulBatches, ...$failedBatches];
        if ($settledBatches !== []) {
            $this->store->mutate(function (array &$data) use ($failedBatches, $settledBatches): void {
                foreach ($data['notifications'] ?? [] as $index => $item) {
                    $batchId = $item['pushDigestBatchId'] ?? null;
                    if (! in_array($batchId, $settledBatches, true)) continue;
                    if (in_array($batchId, $failedBatches, true)) unset($data['notifications'][$index]['pushDigestSentAt']);
                    unset($data['notifications'][$index]['pushDigestBatchId']);
                }
            });
        }

        return count($successfulUsers);
    }

    private function dueAt(array $item, string $frequency): ?Carbon
    {
        $createdAt = $item['createdAt'] ?? $item['timestamp'] ?? null;
        if (! is_string($createdAt) || $createdAt === '') return null;

        try {
            $created = Carbon::parse($createdAt)->setTimezone(self::TIMEZONE);
        } catch (Throwable) {
            return null;
        }

        if ($frequency === 'daily') {
            $due = $created->copy()->setTime(9, 0);
            if ($due->lessThan($created)) $due->addDay();
            return $due;
        }

        if ($frequency === 'weekly') {
            $daysUntilMonday = (8 - $created->dayOfWeekIso) % 7;
            $due = $created->copy()->startOfDay()->addDays($daysUntilMonday)->setTime(9, 0);
            if ($due->lessThan($created)) $due->addWeek();
            return $due;
        }

        return null;
    }

    private function findActiveUser(mixed $users, int $userId): ?array
    {
        if (! is_array($users)) return null;
        foreach ($users as $user) {
            if (! is_array($user) || (int) ($user['id'] ?? 0) !== $userId) continue;
            if (($user['isActive'] ?? true) === false) return null;
            $status = strtolower((string) ($user['status'] ?? 'active'));
            return in_array($status, ['active', 'approved'], true) ? $user : null;
        }

        return null;
    }

    private function activeTokens(array $data, int $userId, array $user): array
    {
        $tokens = [];
        foreach ($data['pushDevices'] ?? [] as $device) {
            if (! is_array($device)
                || (int) ($device['userId'] ?? 0) !== $userId
                || ($device['isActive'] ?? true) === false
                || ! is_string($device['pushToken'] ?? null)) {
                continue;
            }
            $tokens[] = $device['pushToken'];
        }
        if (is_string($user['pushToken'] ?? null)) $tokens[] = $user['pushToken'];

        return array_values(array_unique(array_filter($tokens, fn (string $token): bool =>
            preg_match('/^(ExponentPushToken|ExpoPushToken)\[[^\]]+\]$/', $token) === 1
        )));
    }
}
