<?php

namespace App\Services;

use Firebase\JWT\JWT;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use RuntimeException;

final class AppleOAuthService
{
    public function __construct(private readonly SocialIdentityVerifier $identities) {}

    public function isConfigured(): bool
    {
        foreach (['team_id', 'key_id', 'service_id', 'private_key', 'redirect_uri', 'mobile_redirect_uri'] as $key) {
            if (trim((string) config("services.apple.{$key}")) === '') {
                return false;
            }
        }

        return $this->identities->isConfigured('apple');
    }

    /** @return array{authorizationUrl: string, redirectUri: string} */
    public function start(?string $returnUri = null): array
    {
        if (! $this->isConfigured()) {
            throw new RuntimeException('Apple sign-in is not configured.');
        }

        $mobileRedirectUri = $returnUri === null
            ? (string) config('services.apple.mobile_redirect_uri')
            : app(ExpoGoOAuthReturnUri::class)->validate($returnUri);
        $state = bin2hex(random_bytes(32));
        $nonce = bin2hex(random_bytes(32));
        Cache::put($this->stateKey($state), [
            'nonce' => $nonce,
            'returnUri' => $mobileRedirectUri,
        ], now()->addMinutes(10));

        $configuration = config('services.apple');
        $authorizationUrl = 'https://appleid.apple.com/auth/authorize?'.http_build_query([
            'client_id' => $configuration['service_id'],
            'redirect_uri' => $configuration['redirect_uri'],
            'response_type' => 'code',
            'response_mode' => 'form_post',
            'scope' => 'name email',
            'state' => $state,
            'nonce' => $nonce,
        ], '', '&', PHP_QUERY_RFC3986);

        return [
            'authorizationUrl' => $authorizationUrl,
            'redirectUri' => $mobileRedirectUri,
        ];
    }

    public function completeCallback(string $code, string $state): string
    {
        if (! $this->isConfigured()) {
            throw new RuntimeException('Apple sign-in is not configured.');
        }

        $stateData = Cache::pull($this->stateKey($state));
        if (! is_array($stateData) || ! is_string($stateData['nonce'] ?? null)) {
            throw new RuntimeException('The Apple sign-in session expired. Try again.');
        }

        $configuration = config('services.apple');
        $response = Http::asForm()->timeout(10)->post('https://appleid.apple.com/auth/token', [
            'client_id' => $configuration['service_id'],
            'client_secret' => $this->clientSecret(),
            'code' => $code,
            'grant_type' => 'authorization_code',
            'redirect_uri' => $configuration['redirect_uri'],
        ]);

        $idToken = $response->json('id_token');
        if (! $response->successful() || ! is_string($idToken) || $idToken === '') {
            throw new RuntimeException('Apple did not return a valid identity token.');
        }

        $identity = $this->identities->verify('apple', $idToken, $stateData['nonce']);
        $ticket = bin2hex(random_bytes(32));
        Cache::put($this->ticketKey($ticket), $identity, now()->addMinutes(5));

        return $this->returnToApp(['ticket' => $ticket], $stateData['returnUri'] ?? null);
    }

    public function cancelCallback(string $state): string
    {
        $stateData = Cache::pull($this->stateKey($state));
        if (! is_array($stateData)) {
            throw new RuntimeException('The Apple sign-in session expired. Try again.');
        }

        return $this->returnToApp(['error' => 'cancelled'], $stateData['returnUri'] ?? null);
    }

    public function returnUriForState(string $state): ?string
    {
        $stateData = Cache::get($this->stateKey($state));

        return is_array($stateData) && is_string($stateData['returnUri'] ?? null)
            ? $stateData['returnUri']
            : null;
    }

    public function failureRedirect(?string $returnUri = null): string
    {
        return $this->returnToApp(['error' => 'failed'], $returnUri);
    }

    public function identityForTicket(string $ticket): ?array
    {
        $identity = Cache::get($this->ticketKey($ticket));

        return is_array($identity) ? $identity : null;
    }

    public function forgetTicket(string $ticket): void
    {
        Cache::forget($this->ticketKey($ticket));
    }

    private function clientSecret(): string
    {
        $configuration = config('services.apple');
        $privateKey = str_replace('\\n', "\n", (string) $configuration['private_key']);
        $now = time();

        return JWT::encode([
            'iss' => $configuration['team_id'],
            'iat' => $now,
            'exp' => $now + 300,
            'aud' => 'https://appleid.apple.com',
            'sub' => $configuration['service_id'],
        ], $privateKey, 'ES256', (string) $configuration['key_id']);
    }

    private function stateKey(string $state): string
    {
        return 'social-auth:apple:state:'.hash('sha256', $state);
    }

    private function ticketKey(string $ticket): string
    {
        return 'social-auth:apple:ticket:'.hash('sha256', $ticket);
    }

    private function returnToApp(array $query, ?string $returnUri = null): string
    {
        $returnUri ??= (string) config('services.apple.mobile_redirect_uri');

        return $returnUri.(str_contains($returnUri, '?') ? '&' : '?').http_build_query(
            $query,
            '',
            '&',
            PHP_QUERY_RFC3986,
        );
    }
}
