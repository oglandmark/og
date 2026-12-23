<?php

namespace App\Services;

use Illuminate\Support\Carbon;

final class ScheduledPushReminderService
{
    public function __construct(
        private readonly LegacyDataStore $store,
        private readonly NotificationDeliveryService $notifications,
    ) {}

    public function dispatchDue(): int
    {
        $result = $this->store->mutate(function (array &$data): array {
            $deliveries = [];
            $createdCount = 0;
            $savedProperties = is_array($data['savedProperties'] ?? null) ? $data['savedProperties'] : [];
            $savedAt = is_array($data['savedPropertyAt'] ?? null) ? $data['savedPropertyAt'] : [];
            $properties = collect($data['properties'] ?? [])->keyBy(fn (array $property): string => (string) ($property['id'] ?? ''));

            foreach ($savedAt as $userId => $entries) {
                if (! is_array($entries)) continue;
                foreach ($entries as $propertyId => $timestamp) {
                    $savedIds = is_array($savedProperties[(string) $userId] ?? null)
                        ? array_map('intval', $savedProperties[(string) $userId])
                        : [];
                    if (! is_string($timestamp) || ! in_array((int) $propertyId, $savedIds, true)) continue;
                    $property = $properties->get((string) $propertyId);
                    if (! $property || ($property['approvalStatus'] ?? '') !== 'Active'
                        || ($property['listingStatus'] ?? 'Active') !== 'Active') continue;
                    try {
                        $dueAt = Carbon::parse($timestamp)->addHours(24);
                    } catch (\Throwable) {
                        continue;
                    }
                    if ($dueAt->isFuture()) continue;

                    $notice = $this->notifications->createForRecipients($data, [(int) $userId],
                        OfficialPushNotificationTemplates::payload('SAVED_PROPERTY_REMINDER', [
                            'entityType' => 'property',
                            'entityId' => $propertyId,
                            'propertyId' => $propertyId,
                            'imageUrl' => $property['images'][0] ?? null,
                            'deepLink' => '/property/'.$propertyId,
                            'eventKey' => 'favourite:'.$propertyId.':reminder:'.$timestamp,
                        ]),
                    );
                    $createdCount += count($notice['created']);
                    $deliveries = [...$deliveries, ...$notice['deliveries']];
                }
            }

            foreach ($data['appointments'] ?? [] as $appointment) {
                if (! is_array($appointment) || preg_match('/cancel|complete|reject/i', (string) ($appointment['status'] ?? ''))) continue;
                $scheduledDate = trim((string) ($appointment['date'] ?? ''));
                $scheduledTime = trim((string) ($appointment['time'] ?? ''));
                if ($scheduledDate === '' || $scheduledTime === '') continue;
                try {
                    $visitAt = Carbon::parse($scheduledDate.' '.$scheduledTime);
                } catch (\Throwable) {
                    continue;
                }
                if ($visitAt->isPast() || $visitAt->greaterThan(now()->addHours(24))) continue;

                $recipientIds = array_values(array_unique(array_filter([
                    (int) ($appointment['sellerId'] ?? 0),
                    (int) ($appointment['agentId'] ?? 0),
                ], fn (int $recipientId): bool => $recipientId > 0)));
                $scheduleKey = (string) ($appointment['updatedAt'] ?? $appointment['date'].'-'.$appointment['time']);
                $notice = $this->notifications->createForRecipients($data, $recipientIds,
                    OfficialPushNotificationTemplates::payload('UPCOMING_PROPERTY_VISIT', [
                        'entityType' => 'property',
                        'entityId' => $appointment['propertyId'] ?? null,
                        'propertyId' => $appointment['propertyId'] ?? null,
                        'deepLink' => '/property/'.($appointment['propertyId'] ?? ''),
                        'eventKey' => 'appointment:'.$appointment['id'].':reminder:'.$scheduleKey,
                    ]),
                );
                $createdCount += count($notice['created']);
                $deliveries = [...$deliveries, ...$notice['deliveries']];
            }

            return ['created' => $createdCount, 'deliveries' => $deliveries];
        });

        $this->notifications->deliver($result['deliveries'] ?? []);
        return (int) ($result['created'] ?? 0);
    }
}
