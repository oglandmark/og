<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;

final class SocialAccountService
{
    /**
     * @return array{user?: array, token?: string, profileCompletionRequired?: bool, identity?: array, error?: string, code?: string, status?: int}
     */
    public function authenticate(
        string $provider,
        array $identity,
        LegacyDataStore $store,
        NotificationDeliveryService $notifications,
        ?string $phone,
        bool $termsAccepted,
        ?string $displayName,
        string $intent = 'login',
    ): array {
        $providerField = $provider.'Id';
        $result = $store->mutate(function (array &$data) use (
            $provider,
            $providerField,
            $identity,
            $phone,
            $termsAccepted,
            $displayName,
            $notifications,
            $intent,
        ): array {
            $data['users'] = array_values(array_filter($data['users'] ?? [], 'is_array'));
            $email = $identity['email'] ?? null;
            $userIndex = null;

            foreach ($data['users'] as $index => $candidate) {
                if ((string) ($candidate[$providerField] ?? '') === (string) $identity['sub']) {
                    $userIndex = $index;
                    break;
                }
            }

            if ($userIndex === null && $email !== null && ($identity['emailVerified'] ?? false)) {
                foreach ($data['users'] as $index => $candidate) {
                    if (mb_strtolower(trim((string) ($candidate['email'] ?? ''))) === $email) {
                        if (! empty($candidate[$providerField]) && (string) $candidate[$providerField] !== (string) $identity['sub']) {
                            return ['error' => 'This email is already linked to a different social account.', 'status' => 409];
                        }
                        $userIndex = $index;
                        break;
                    }
                }
            }

            if ($userIndex !== null) {
                $user = $data['users'][$userIndex];
                if (! $this->isPublicUser($user)) {
                    return ['error' => 'This account must use its existing staff sign-in.', 'status' => 403];
                }
                if (in_array($user['status'] ?? '', ['Inactive', 'Suspended'], true)) {
                    return ['error' => 'Account is suspended. Please contact admin.', 'status' => 403];
                }

                $user[$providerField] = (string) $identity['sub'];
                $user['authProvider'] = $user['authProvider'] ?? $provider;
                if (($identity['emailVerified'] ?? false) && empty($user['emailVerifiedAt'])) {
                    $user['emailVerifiedAt'] = now()->toIso8601String();
                    $user['verificationStatus'] = 'verified';
                }
                if (empty($user['avatarUrl']) && ! empty($identity['picture'])) {
                    $user['avatarUrl'] = $identity['picture'];
                }
                $data['users'][$userIndex] = $user;
                return ['user' => $user, 'isNewUser' => false];
            }

            if ($intent === 'login') {
                return [
                    'error' => 'No OG Landmark account is linked to this sign-in. Please sign up first.',
                    'code' => 'SOCIAL_ACCOUNT_NOT_FOUND',
                    'status' => 404,
                ];
            }

            if (! is_string($email) || $email === '' || ! ($identity['emailVerified'] ?? false)) {
                return ['error' => 'The provider did not supply a verified email address. Use email sign-up instead.', 'status' => 422];
            }

            $name = trim((string) ($displayName ?: ($identity['name'] ?? '')));
            if ($name === '' || $phone === null || ! $termsAccepted) {
                return [
                    'profileCompletionRequired' => true,
                    'identity' => ['name' => $name, 'email' => $email],
                ];
            }

            $phoneKey = $this->normalizedPhone($phone);
            if (strlen($phoneKey) < 10 || strlen($phoneKey) > 15) {
                return ['error' => 'Please enter a valid mobile number.', 'status' => 422];
            }
            foreach ($data['users'] as $candidate) {
                if ($this->normalizedPhone((string) ($candidate['phone'] ?? '')) === $phoneKey) {
                    return ['error' => 'This mobile number is already registered.', 'status' => 409];
                }
            }

            $name = mb_substr($name, 0, 120);
            $username = $this->uniqueUsername($data['users'], $email);
            $id = max(
                (int) ($data['nextId'] ?? 1000),
                ...array_map(static fn (array $user): int => (int) ($user['id'] ?? 0), $data['users'] ?: [['id' => 0]]),
            ) + 1;
            $data['nextId'] = $id;
            $acceptedAt = now()->toIso8601String();
            $user = [
                'id' => $id,
                'name' => $name,
                'username' => $username,
                'email' => $email,
                'phone' => trim($phone),
                'accountType' => 'User',
                'role' => 'User',
                'permissions' => [],
                'status' => 'Active',
                'verificationStatus' => 'verified',
                'emailVerifiedAt' => $acceptedAt,
                'termsAcceptedAt' => $acceptedAt,
                'privacyPolicyAcceptedAt' => $acceptedAt,
                'authProvider' => $provider,
                $providerField => (string) $identity['sub'],
                'avatarUrl' => $identity['picture'] ?? null,
                'joinedDate' => now()->toDateString(),
                'createdAt' => $acceptedAt,
            ];
            $data['users'][] = $user;
            $welcome = $notifications->createForRecipients($data, [$id],
                OfficialPushNotificationTemplates::payload('WELCOME', [
                    'deepLink' => '/(tabs)/home',
                    'eventKey' => 'account:'.$id.':welcome',
                    'deferPushUntilDevice' => true,
                ]),
            );

            unset($data['pendingRegistrations'][$email]);
            DB::table('auth_challenges')->where('email', $email)->where('purpose', 'signup')->delete();

            return [
                'user' => $user,
                'isNewUser' => true,
                'deliveries' => $welcome['deliveries'],
            ];
        });

        if (isset($result['error']) || ($result['profileCompletionRequired'] ?? false)) {
            return $result;
        }

        $token = rtrim(strtr(base64_encode(random_bytes(48)), '+/', '-_'), '=');
        $ttlHours = max(1, (int) config('app.session_ttl_hours', env('SESSION_TTL_HOURS', 168)));
        DB::table('auth_sessions')->insert([
            'token_hash' => hash('sha256', $token),
            'user_id' => (int) ($result['user']['id'] ?? 0),
            'expires_at' => now()->addHours($ttlHours),
            'created_at' => now(),
        ]);
        $notifications->deliver($result['deliveries'] ?? []);

        return [
            'user' => $result['user'],
            'token' => $token,
            'isNewUser' => ($result['isNewUser'] ?? false) === true,
        ];
    }

    private function isPublicUser(array $user): bool
    {
        $role = mb_strtolower(trim((string) ($user['role'] ?? $user['accountType'] ?? 'user')));
        $permissions = array_map(
            static fn ($permission): string => mb_strtolower((string) $permission),
            is_array($user['permissions'] ?? null) ? $user['permissions'] : [],
        );

        return ! in_array($role, ['admin', 'agent', 'developer'], true)
            && ! in_array('admin', $permissions, true);
    }

    private function normalizedPhone(string $value): string
    {
        $digits = preg_replace('/\D+/', '', $value) ?? '';
        if (str_starts_with($digits, '0092')) return '92'.substr($digits, 4);
        if (str_starts_with($digits, '0') && strlen($digits) >= 10) return '92'.substr($digits, 1);
        return $digits;
    }

    private function uniqueUsername(array $users, string $email): string
    {
        $base = preg_replace('/[^a-z0-9._-]/', '', explode('@', mb_strtolower($email))[0]) ?: 'user';
        if (! preg_match('/^[a-z]/', $base)) $base = 'user'.$base;
        $base = mb_substr($base, 0, 24);
        $username = $base;
        $suffix = 1;

        while (collect($users)->contains(
            fn (array $user): bool => mb_strtolower(trim((string) ($user['username'] ?? ''))) === $username
        )) {
            $username = mb_substr($base, 0, 24 - strlen((string) $suffix)).$suffix;
            $suffix++;
        }

        return $username;
    }
}
