<?php

namespace App\Services;

use Firebase\JWT\JWK;
use Firebase\JWT\JWT;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use RuntimeException;

final class SocialIdentityVerifier
{
    public function isConfigured(string $provider): bool
    {
        return in_array($provider, ['google', 'apple'], true)
            && is_array(config("services.{$provider}.client_ids"))
            && count(config("services.{$provider}.client_ids")) > 0;
    }

    /**
     * Verify a provider-signed OpenID Connect ID token and return trusted claims.
     *
     * @return array{provider: string, sub: string, email: ?string, emailVerified: bool, name: ?string, picture: ?string}
     */
    public function verify(string $provider, string $idToken, ?string $expectedNonce = null): array
    {
        if (! $this->isConfigured($provider)) {
            throw new RuntimeException(ucfirst($provider).' sign-in is not configured.');
        }

        $configuration = config("services.{$provider}");
        $segments = explode('.', $idToken);
        if (count($segments) !== 3) {
            throw new RuntimeException('Invalid identity token.');
        }

        $headerBytes = base64_decode(strtr($segments[0].str_repeat('=', (4 - strlen($segments[0]) % 4) % 4), '-_', '+/'), true);
        $header = is_string($headerBytes) ? json_decode($headerBytes, true) : null;
        if (! is_array($header) || ($header['alg'] ?? null) !== 'RS256' || ! is_string($header['kid'] ?? null)) {
            throw new RuntimeException('Unsupported identity token.');
        }

        $jwks = Cache::remember(
            "social-auth:{$provider}:jwks",
            now()->addHours(6),
            function () use ($configuration): array {
                $response = Http::timeout(8)->get((string) $configuration['jwks_url']);
                if (! $response->successful() || ! is_array($response->json('keys'))) {
                    throw new RuntimeException('The identity provider keys could not be loaded.');
                }

                return $response->json();
            },
        );

        $keys = JWK::parseKeySet($jwks, 'RS256');
        $key = $keys[$header['kid']] ?? null;
        if ($key === null) {
            Cache::forget("social-auth:{$provider}:jwks");
            throw new RuntimeException('The identity token key is unknown.');
        }

        $claims = (array) JWT::decode($idToken, $key);
        $issuers = (array) ($configuration['issuers'] ?? []);
        $audiences = (array) ($claims['aud'] ?? []);
        if (isset($claims['aud']) && ! is_array($claims['aud'])) {
            $audiences = [(string) $claims['aud']];
        }
        $allowedAudiences = array_map('strval', (array) $configuration['client_ids']);

        if (
            ! in_array((string) ($claims['iss'] ?? ''), $issuers, true)
            || count(array_intersect($allowedAudiences, array_map('strval', $audiences))) === 0
            || ! is_string($claims['sub'] ?? null)
            || trim($claims['sub']) === ''
        ) {
            throw new RuntimeException('The identity token claims are not valid for this app.');
        }

        if ($expectedNonce !== null && ! hash_equals($expectedNonce, (string) ($claims['nonce'] ?? ''))) {
            throw new RuntimeException('The identity token nonce did not match.');
        }

        $email = mb_strtolower(trim((string) ($claims['email'] ?? '')));
        $email = filter_var($email, FILTER_VALIDATE_EMAIL) ? $email : null;
        $emailVerifiedClaim = $claims['email_verified'] ?? false;
        $emailVerified = $emailVerifiedClaim === true
            || $emailVerifiedClaim === 1
            || $emailVerifiedClaim === '1'
            || $emailVerifiedClaim === 'true';

        return [
            'provider' => $provider,
            'sub' => trim($claims['sub']),
            'email' => $email,
            'emailVerified' => $emailVerified,
            'name' => trim((string) ($claims['name'] ?? '')) ?: null,
            'picture' => filter_var((string) ($claims['picture'] ?? ''), FILTER_VALIDATE_URL)
                ? (string) $claims['picture']
                : null,
        ];
    }
}
