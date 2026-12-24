<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\LegacyDataStore;
use App\Services\NotificationDeliveryService;
use App\Services\OfficialPushNotificationTemplates;
use App\Services\PreviewPropertyMirror;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

final class PropertyController extends Controller
{
    public function index(Request $request, LegacyDataStore $store, PreviewPropertyMirror $mirror): JsonResponse
    {
        $request->validate([
            'featured' => ['sometimes', 'in:true,false,1,0'],
            'recommended' => ['sometimes', 'in:true,false,1,0'],
        ]);
        $user = $request->attributes->get('legacyUser');
        $previewProperties = $this->localPreviewPublicProperties($user);
        if ($previewProperties === null) {
            $mirror->syncIfStale($store);
            $catalogue = $store->read()['properties'] ?? [];
        } else {
            $catalogue = $previewProperties;
        }
        $properties = array_values(array_filter($catalogue, function (array $property) use ($user, $request): bool {
            if (filter_var($property['adminHidden'] ?? false, FILTER_VALIDATE_BOOLEAN)) {
                return false;
            }
            $owner = $user && (
                (string) ($property['sellerId'] ?? '') === (string) ($user['id'] ?? '')
                || (string) ($property['agentId'] ?? '') === (string) ($user['id'] ?? '')
                || ($user['role'] ?? '') === 'Admin'
            );
            if (! $owner && (
                ($property['approvalStatus'] ?? '') !== 'Active'
                || ($property['listingStatus'] ?? 'Active') !== 'Active'
                || ($property['visible'] ?? true) === false
            )) {
                return false;
            }

            foreach (['city', 'type', 'purpose'] as $field) {
                $queryValue = $request->query($field);
                if ($queryValue && mb_strtolower((string) ($property[$field] ?? '')) !== mb_strtolower((string) $queryValue)) {
                    return false;
                }
            }
            foreach (['featured', 'recommended'] as $field) {
                if ($request->query($field) !== null
                    && filter_var($property[$field] ?? false, FILTER_VALIDATE_BOOLEAN) !== $request->boolean($field)) {
                    return false;
                }
            }
            $keyword = mb_strtolower(trim((string) $request->query('keyword', $request->query('search', ''))));
            if ($keyword !== '') {
                $haystack = mb_strtolower(implode(' ', [
                    $property['title'] ?? '', $property['city'] ?? '', $property['address'] ?? '',
                    $property['description'] ?? '', $property['society'] ?? '', $property['sellerName'] ?? '',
                ]));
                if (! str_contains($haystack, $keyword) && (string) ($property['id'] ?? '') !== $keyword) {
                    return false;
                }
            }
            return true;
        }));

        usort($properties, fn (array $a, array $b): int => strcmp((string) ($b['createdAt'] ?? ''), (string) ($a['createdAt'] ?? '')));
        $total = count($properties);
        $offset = max(0, (int) $request->query('offset', 0));
        $limit = min(100, max(1, (int) $request->query('limit', 50)));
        $items = array_slice($properties, $offset, $limit);

        if ($request->query('response') === 'page' || $request->boolean('paginated')) {
            return response()->json([
                'items' => $items, 'total' => $total, 'offset' => $offset,
                'limit' => $limit, 'hasMore' => $offset + count($items) < $total,
            ])->header('X-Total-Count', (string) $total);
        }
        return response()->json($items)->header('X-Total-Count', (string) $total);
    }

    public function show(Request $request, string $id, LegacyDataStore $store): JsonResponse
    {
        $user = $request->attributes->get('legacyUser');
        $previewProperties = $this->localPreviewPublicProperties($user);
        $catalogue = $previewProperties ?? ($store->read()['properties'] ?? []);
        $property = collect($catalogue)->first(fn (array $item): bool => (string) ($item['id'] ?? '') === $id);
        if (! $property) return response()->json(['error' => 'Property not found.'], 404);
        $viewerId = (string) ($user['id'] ?? '');
        $isSavedByViewer = $viewerId !== '' && in_array(
            (int) $id,
            array_map('intval', $store->read()['savedProperties'][$viewerId] ?? []),
            true,
        );
        $isOwner = $viewerId !== '' && (
            (string) ($property['sellerId'] ?? '') === $viewerId
            || (string) ($property['agentId'] ?? '') === $viewerId
            || ($user['role'] ?? '') === 'Admin'
        );
        if (filter_var($property['adminHidden'] ?? false, FILTER_VALIDATE_BOOLEAN)
            || ($property['approvalStatus'] ?? '') !== 'Active'
            || (($property['listingStatus'] ?? 'Active') !== 'Active'
                && !(($property['listingStatus'] ?? '') === 'Under Offer' && ($isSavedByViewer || $isOwner)))) {
            return response()->json(['error' => 'Property not found.'], 404);
        }
        return response()->json($property);
    }

    private function localPreviewPublicProperties(?array $user): ?array
    {
        if (
            config('app.env') !== 'local'
            || getenv('APP_ENV') === 'testing'
            || defined('PHPUNIT_COMPOSER_INSTALL')
            || $user !== null
        ) return null;

        $snapshotPath = public_path('data/live-properties.json');
        if (! is_file($snapshotPath)) return null;

        $snapshot = json_decode((string) file_get_contents($snapshotPath), true);
        if (! is_array($snapshot) || ! is_array($snapshot['items'] ?? null)) return null;

        $absoluteMedia = static function (mixed $url): mixed {
            if (! is_string($url) || $url === '' || preg_match('/^https?:\/\//i', $url) || str_starts_with($url, '//')) {
                return $url;
            }
            return 'https://www.oglandmark.com/' . ltrim($url, '/');
        };

        return array_values(array_map(static function (array $property) use ($absoluteMedia): array {
            foreach (['coverImage', 'videoUrl'] as $field) {
                if (array_key_exists($field, $property)) $property[$field] = $absoluteMedia($property[$field]);
            }
            if (is_array($property['images'] ?? null)) {
                $property['images'] = array_map($absoluteMedia, $property['images']);
            }
            return $property;
        }, array_filter($snapshot['items'], 'is_array')));
    }

    public function mine(Request $request, LegacyDataStore $store): JsonResponse
    {
        $user = $request->attributes->get('legacyUser');
        $properties = array_values(array_filter($store->read()['properties'] ?? [], fn (array $property): bool =>
            ($user['role'] ?? '') === 'Admin'
            || (string) ($property['sellerId'] ?? '') === (string) ($user['id'] ?? '')
            || (string) ($property['agentId'] ?? '') === (string) ($user['id'] ?? '')
        ));
        usort($properties, fn (array $a, array $b): int => strcmp((string) ($b['createdAt'] ?? ''), (string) ($a['createdAt'] ?? '')));
        return response()->json($properties);
    }

    public function store(
        Request $request,
        LegacyDataStore $store,
        NotificationDeliveryService $notifications,
    ): JsonResponse
    {
        $user = $request->attributes->get('legacyUser');
        if (! in_array($user['role'] ?? '', ['User', 'Buyer', 'Seller', 'Agent', 'Admin'], true)) {
            return response()->json(['error' => 'Your account is not allowed to submit a property listing.'], 403);
        }
        $draft = strtolower((string) $request->input('submissionState', $request->input('approvalStatus'))) === 'draft';
        $validated = $request->validate([
            'title' => [$draft ? 'nullable' : 'required', 'string', 'max:500'],
            'city' => [$draft ? 'nullable' : 'required', 'string', 'max:160'],
            'price' => ['nullable', 'numeric', 'min:0'],
        ]);

        $serverOwnedFields = [
            'id', 'sellerId', 'agentId', 'approvalStatus', 'listingStatus',
            'featured', 'recommended', 'priority', 'adminHidden', 'adminHiddenAt',
            'adminHiddenBy', 'isDemo', 'isProject', 'reviewHistory', 'rejectionReason',
            'changeRequest', 'views', 'inquiryCount', 'createdAt', 'updatedAt',
        ];
        $result = $store->mutate(function (array &$data) use ($request, $user, $validated, $draft, $serverOwnedFields, $notifications): array {
            $id = (int) ($data['nextId'] ?? 1000) + 1;
            $data['nextId'] = $id;
            $payload = array_replace($validated, $request->except($serverOwnedFields));
            $payload['id'] = $id;
            $payload['sellerId'] = ($user['role'] ?? '') === 'Agent' ? null : $user['id'];
            $payload['agentId'] = ($user['role'] ?? '') === 'Agent' ? $user['id'] : null;
            $payload['approvalStatus'] = $draft ? 'Draft' : 'Pending';
            $payload['listingStatus'] = $draft ? 'Draft' : 'Pending';
            $payload['submissionState'] = $draft ? 'draft' : 'submitted';
            $payload['featured'] = false;
            $payload['recommended'] = false;
            $payload['priority'] = false;
            $payload['adminHidden'] = false;
            $payload['isDemo'] = false;
            $payload['isProject'] = false;
            $payload['rejectionReason'] = null;
            $payload['changeRequest'] = null;
            $payload['views'] = 0;
            $payload['inquiryCount'] = 0;
            $payload['createdAt'] = now()->toISOString();
            $payload['updatedAt'] = now()->toISOString();
            $payload['reviewHistory'] = [[
                'action' => $draft ? 'draft_saved' : 'submitted',
                'by' => $user['id'], 'fromStatus' => null,
                'toStatus' => $payload['approvalStatus'], 'createdAt' => now()->toISOString(),
            ]];
            $data['properties'] ??= [];
            $data['properties'][] = $payload;
            $delivery = $draft ? ['deliveries' => []] : $notifications->createForRecipients($data, [(int) $user['id']], [
                'type' => 'PROPERTY_SUBMITTED',
                'category' => 'properties',
                'mandatory' => true,
                'title' => 'Listing submitted for review',
                'body' => 'Your property "'.($payload['title'] ?? 'New listing').'" has been submitted and is awaiting review.',
                'entityType' => 'property',
                'entityId' => $payload['id'],
                'propertyId' => $payload['id'],
                'deepLink' => '/my-properties',
                'eventKey' => 'property:'.$payload['id'].':submitted',
            ]);
            return ['property' => $payload, 'deliveries' => $delivery['deliveries']];
        });

        $notifications->deliver($result['deliveries'] ?? []);
        return response()->json($result['property'], 201);
    }

    public function update(
        string $id,
        Request $request,
        LegacyDataStore $store,
        NotificationDeliveryService $notifications,
    ): JsonResponse
    {
        $user = $request->attributes->get('legacyUser');
        $validated = $request->validate([
            'title' => ['sometimes', 'required', 'string', 'max:500'],
            'city' => ['sometimes', 'required', 'string', 'max:160'],
            'price' => ['sometimes', 'nullable', 'numeric', 'min:0'],
        ]);
        $serverOwnedFields = [
            'id', 'sellerId', 'agentId', 'approvalStatus', 'listingStatus',
            'featured', 'recommended', 'priority', 'adminHidden', 'adminHiddenAt',
            'adminHiddenBy', 'isDemo', 'isProject', 'reviewHistory', 'rejectionReason',
            'changeRequest', 'views', 'inquiryCount', 'createdAt', 'updatedAt',
        ];
        $result = $store->mutate(function (array &$data) use ($id, $request, $user, $validated, $serverOwnedFields, $notifications): ?array {
            foreach ($data['properties'] ?? [] as $index => $candidate) {
                if ((string) ($candidate['id'] ?? '') !== $id) continue;
                if (($user['role'] ?? '') !== 'Admin'
                    && (string) ($candidate['sellerId'] ?? '') !== (string) $user['id']
                    && (string) ($candidate['agentId'] ?? '') !== (string) $user['id']) {
                    return ['_forbidden' => true];
                }
                $previousApprovalStatus = (string) ($candidate['approvalStatus'] ?? 'Pending');
                $previousListingStatus = (string) ($candidate['listingStatus'] ?? 'Pending');
                $merged = array_replace($candidate, $validated, $request->except($serverOwnedFields));
                if (($user['role'] ?? '') !== 'Admin') {
                    $merged['approvalStatus'] = 'Pending';
                    $merged['listingStatus'] = 'Pending';
                    $merged['featured'] = false;
                    $merged['recommended'] = false;
                    $merged['priority'] = false;
                }
                $updatedAt = now()->toISOString();
                $merged['updatedAt'] = $updatedAt;
                $deliveries = [];
                if (($user['role'] ?? '') !== 'Admin'
                    && ($previousApprovalStatus !== 'Pending' || $previousListingStatus !== 'Pending')) {
                    $merged['reviewHistory'] = is_array($candidate['reviewHistory'] ?? null)
                        ? $candidate['reviewHistory'] : [];
                    $merged['reviewHistory'][] = [
                        'action' => 'resubmitted_after_edit',
                        'by' => $user['id'],
                        'fromStatus' => $previousApprovalStatus,
                        'toStatus' => 'Pending',
                        'createdAt' => $updatedAt,
                    ];
                    $owners = array_values(array_unique(array_filter([
                        (int) ($merged['sellerId'] ?? 0),
                        (int) ($merged['agentId'] ?? 0),
                    ], fn (int $ownerId): bool => $ownerId > 0)));
                    $notice = $notifications->createForRecipients($data, $owners, [
                        'type' => 'PROPERTY_SUBMITTED',
                        'category' => 'properties',
                        'mandatory' => true,
                        'title' => 'Listing sent for review',
                        'body' => 'Your property "'.($merged['title'] ?? 'listing').'" was updated and sent for review.',
                        'entityType' => 'property',
                        'entityId' => $merged['id'],
                        'propertyId' => $merged['id'],
                        'deepLink' => '/my-properties',
                        'eventKey' => 'property:'.$merged['id'].':resubmitted:'.$updatedAt,
                    ]);
                    $deliveries = $notice['deliveries'];
                }
                $data['properties'][$index] = $merged;
                return ['property' => $merged, 'deliveries' => $deliveries];
            }
            return null;
        });
        if ($result === null) return response()->json(['error' => 'Property not found.'], 404);
        if (isset($result['_forbidden'])) return response()->json(['error' => 'You are not authorised to edit this property.'], 403);
        $notifications->deliver($result['deliveries'] ?? []);
        return response()->json($result['property']);
    }

    public function destroy(string $id, Request $request, LegacyDataStore $store): JsonResponse
    {
        $user = $request->attributes->get('legacyUser');
        $result = $store->mutate(function (array &$data) use ($id, $user): string {
            foreach ($data['properties'] ?? [] as $index => $property) {
                if ((string) ($property['id'] ?? '') !== $id) continue;
                if (($user['role'] ?? '') !== 'Admin'
                    && (string) ($property['sellerId'] ?? '') !== (string) $user['id']
                    && (string) ($property['agentId'] ?? '') !== (string) $user['id']) return 'forbidden';
                array_splice($data['properties'], $index, 1);
                return 'deleted';
            }
            return 'missing';
        });
        if ($result === 'missing') return response()->json(['error' => 'Property not found.'], 404);
        if ($result === 'forbidden') return response()->json(['error' => 'You are not authorised to delete this property.'], 403);
        return response()->json(['success' => true]);
    }

    public function setListingStatus(
        string $id,
        Request $request,
        LegacyDataStore $store,
        NotificationDeliveryService $notifications,
    ): JsonResponse
    {
        $validated = $request->validate(['listingStatus' => ['required', 'in:Active,Paused,Under Offer,Sold,Rented']]);
        $user = $request->attributes->get('legacyUser');
        $result = $store->mutate(function (array &$data) use ($id, $validated, $user, $notifications): array {
            foreach ($data['properties'] ?? [] as $index => $property) {
                if ((string) ($property['id'] ?? '') !== $id) continue;
                if (($user['role'] ?? '') !== 'Admin'
                    && (string) ($property['sellerId'] ?? '') !== (string) $user['id']
                    && (string) ($property['agentId'] ?? '') !== (string) $user['id']) return ['code' => 403];
                if ($validated['listingStatus'] === 'Active' && ($property['approvalStatus'] ?? '') !== 'Active') return ['code' => 409];
                $previousStatus = (string) ($property['listingStatus'] ?? 'Active');
                $property['listingStatus'] = $validated['listingStatus'];
                $property['updatedAt'] = now()->toISOString();
                $data['properties'][$index] = $property;
                $deliveries = [];
                if ($previousStatus !== $validated['listingStatus']) {
                    $owners = array_values(array_unique(array_filter([
                        (int) ($property['sellerId'] ?? 0),
                        (int) ($property['agentId'] ?? 0),
                    ], fn (int $ownerId): bool => $ownerId > 0)));
                    $ownerTemplate = match ($validated['listingStatus']) {
                        'Active' => 'PROPERTY_LIVE',
                        'Under Offer' => 'PROPERTY_STATUS_UPDATED',
                        'Sold' => 'PROPERTY_SOLD',
                        'Rented' => 'PROPERTY_RENTED',
                        default => 'PROPERTY_STATUS_UPDATED',
                    };
                    $ownerNotice = $notifications->createForRecipients($data, $owners,
                        OfficialPushNotificationTemplates::payload($ownerTemplate, [
                            'mandatory' => true,
                            'body' => 'Your property "'.($property['title'] ?? 'listing').'" status changed from '
                                .$previousStatus.' to '.$validated['listingStatus'].'.',
                            'previousStatus' => $previousStatus,
                            'listingStatus' => $validated['listingStatus'],
                            'entityType' => 'property',
                            'entityId' => $property['id'],
                            'propertyId' => $property['id'],
                            'imageUrl' => $property['images'][0] ?? null,
                            'deepLink' => '/my-properties',
                            'eventKey' => 'property:'.$property['id'].':status:'.$validated['listingStatus'].':'.$property['updatedAt'],
                        ]),
                    );
                    $deliveries = [...$deliveries, ...$ownerNotice['deliveries']];

                    $savedBy = [];
                    foreach ($data['savedProperties'] ?? [] as $savedUserId => $propertyIds) {
                        if (! is_array($propertyIds) || ! in_array((int) $id, array_map('intval', $propertyIds), true)) continue;
                        $savedUserId = (int) $savedUserId;
                        if ($savedUserId > 0 && ! in_array($savedUserId, $owners, true)) $savedBy[] = $savedUserId;
                    }
                    if ($savedBy && $validated['listingStatus'] === 'Under Offer') {
                        $savedNotice = $notifications->createForRecipients($data, $savedBy,
                            OfficialPushNotificationTemplates::payload('FAVOURITE_PROPERTY_UNDER_OFFER', [
                                'entityType' => 'property',
                                'entityId' => $property['id'],
                                'propertyId' => $property['id'],
                                'imageUrl' => $property['images'][0] ?? null,
                                'deepLink' => '/property/'.$property['id'],
                                'eventKey' => 'property:'.$property['id'].':favourite-under-offer:'.$property['updatedAt'],
                            ]),
                        );
                        $deliveries = [...$deliveries, ...$savedNotice['deliveries']];
                    } elseif ($savedBy && $validated['listingStatus'] === 'Active' && $previousStatus !== 'Active') {
                        $savedNotice = $notifications->createForRecipients($data, $savedBy,
                            OfficialPushNotificationTemplates::payload('FAVOURITE_PROPERTY_AVAILABLE', [
                                'entityType' => 'property',
                                'entityId' => $property['id'],
                                'propertyId' => $property['id'],
                                'imageUrl' => $property['images'][0] ?? null,
                                'deepLink' => '/property/'.$property['id'],
                                'eventKey' => 'property:'.$property['id'].':favourite-available:'.$property['updatedAt'],
                            ]),
                        );
                        $deliveries = [...$deliveries, ...$savedNotice['deliveries']];
                    } elseif ($savedBy && in_array($validated['listingStatus'], ['Sold', 'Rented', 'Paused'], true)) {
                        $savedNotice = $notifications->createForRecipients($data, $savedBy,
                            OfficialPushNotificationTemplates::payload('FAVOURITE_PROPERTY_UPDATE', [
                                'entityType' => 'property',
                                'entityId' => $property['id'],
                                'propertyId' => $property['id'],
                                'imageUrl' => $property['images'][0] ?? null,
                                'deepLink' => '/property/'.$property['id'],
                                'eventKey' => 'property:'.$property['id'].':favourite-status:'.$validated['listingStatus'].':'.$property['updatedAt'],
                            ]),
                        );
                        $deliveries = [...$deliveries, ...$savedNotice['deliveries']];
                    }
                }
                return ['code' => 200, 'property' => $property, 'deliveries' => $deliveries];
            }
            return ['code' => 404];
        });
        if ($result['code'] !== 200) return response()->json(['error' => 'Listing status update is not permitted.'], $result['code']);
        $notifications->deliver($result['deliveries'] ?? []);
        return response()->json($result['property']);
    }

    public function resubmit(
        string $id,
        Request $request,
        LegacyDataStore $store,
        NotificationDeliveryService $notifications,
    ): JsonResponse
    {
        $user = $request->attributes->get('legacyUser');
        $result = $store->mutate(function (array &$data) use ($id, $user, $notifications): array {
            foreach ($data['properties'] ?? [] as $index => $property) {
                if ((string) ($property['id'] ?? '') !== $id) continue;
                if (($user['role'] ?? '') !== 'Admin'
                    && (string) ($property['sellerId'] ?? '') !== (string) $user['id']
                    && (string) ($property['agentId'] ?? '') !== (string) $user['id']) return ['code' => 403];
                $previousStatus = $property['approvalStatus'] ?? 'Rejected';
                $previousListingStatus = $property['listingStatus'] ?? $previousStatus;
                $updatedAt = now()->toISOString();
                $property['approvalStatus'] = 'Pending';
                $property['listingStatus'] = 'Pending';
                $property['submissionState'] = 'submitted';
                $property['changeRequest'] = null;
                $property['rejectionReason'] = null;
                $property['updatedAt'] = $updatedAt;
                $property['reviewHistory'] ??= [];
                $property['reviewHistory'][] = [
                    'action' => 'resubmitted', 'by' => $user['id'],
                    'fromStatus' => $previousStatus,
                    'toStatus' => 'Pending', 'createdAt' => $updatedAt,
                ];
                $data['properties'][$index] = $property;
                $deliveries = [];
                if ($previousStatus !== 'Pending' || $previousListingStatus !== 'Pending') {
                    $owners = array_values(array_unique(array_filter([
                        (int) ($property['sellerId'] ?? 0),
                        (int) ($property['agentId'] ?? 0),
                    ], fn (int $ownerId): bool => $ownerId > 0)));
                    $notice = $notifications->createForRecipients($data, $owners, [
                        'type' => 'PROPERTY_SUBMITTED',
                        'category' => 'properties',
                        'mandatory' => true,
                        'title' => 'Listing resubmitted for review',
                        'body' => 'Your property "'.($property['title'] ?? 'listing').'" is pending review again.',
                        'entityType' => 'property',
                        'entityId' => $property['id'],
                        'propertyId' => $property['id'],
                        'deepLink' => '/my-properties',
                        'eventKey' => 'property:'.$property['id'].':resubmitted:'.$updatedAt,
                    ]);
                    $deliveries = $notice['deliveries'];
                }
                return ['code' => 200, 'property' => $property, 'deliveries' => $deliveries];
            }
            return ['code' => 404];
        });
        if ($result['code'] !== 200) return response()->json(['error' => 'Property could not be resubmitted.'], $result['code']);
        $notifications->deliver($result['deliveries'] ?? []);
        return response()->json(['success' => true, 'property' => $result['property']]);
    }
}
