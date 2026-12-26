<?php

namespace App\Services;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use InvalidArgumentException;
use RuntimeException;

final class GoogleOAuthService
{
    public function __construct(
        private readonly SocialIdentityVerifier $identities,
        private readonly ExpoGoOAuthReturnUri $returnUris,
    ) {}

    /** @return array{authorizationUrl: string, redirectUri: string} */
    public function start(string $clientId, string $returnUri): array
    {
        $clientId = trim($clientId);
        $allowedClientIds = array_map('strval', (array) config('services.google.client_ids', []));
        if ($clientId === '' || ! in_array($clientId, $allowedClientIds, true)) {
            throw new InvalidArgumentException('The Google web client is not allowed for this app.');
        }

        $clientSecret = trim((string) config('services.google.client_secret'));
        $redirectUri = trim((string) config('services.google.redirect_uri'));
        $redirectParts = parse_url($redirectUri);
        if (
            $clientSecret === ''
            || ! is_array($redirectParts)
            || strtolower((string) ($redirectParts['scheme'] ?? '')) !== 'https'
            || empty($redirectParts['host'])
        ) {
            throw new RuntimeException('Google server-side OAuth is not configured.');
        }

        $returnUri = $this->returnUris->validate($returnUri);
        $state = bin2hex(random_bytes(32));
        $nonce = bin2hex(random_bytes(32));
        $codeVerifier = $this->base64UrlEncode(random_bytes(32));
        $codeChallenge = $this->base64UrlEncode(hash('sha256', $codeVerifier, true));

        Cache::put($this->stateKey($state), [
            'clientId' => $clientId,
            'nonce' => $nonce,
            'codeVerifier' => $codeVerifier,
            'returnUri' => $returnUri,
        ], now()->addMinutes(10));

        $authorizationUrl = 'https://accounts.google.com/o/oauth2/v2/auth?'.http_build_query([
            'client_id' => $clientId,
            'redirect_uri' => $redirectUri,
            'response_type' => 'code',
            'scope' => 'openid email profile',
            'state' => $state,
            'nonce' => $nonce,
            'code_challenge' => $codeChallenge,
            'code_challenge_method' => 'S256',
            'prompt' => 'select_account',
        ], '', '&', PHP_QUERY_RFC3986);

        return [
            'authorizationUrl' => $authorizationUrl,
            'redirectUri' => $returnUri,
        ];
    }

    public function completeCallback(string $code, string $state): string
    {
        $stateData = Cache::pull($this->stateKey($state));
        if (
            ! is_array($stateData)
            || ! is_string($stateData['nonce'] ?? null)
            || ! is_string($stateData['codeVerifier'] ?? null)
            || ! is_string($stateData['clientId'] ?? null)
            || ! is_string($stateData['returnUri'] ?? null)
        ) {
            throw new RuntimeException('The Google sign-in session expired. Try again.');
        }

        try {
            $response = Http::asForm()->timeout(10)->post('https://oauth2.googleapis.com/token', [
                'client_id' => $stateData['clientId'],
                'client_secret' => (string) config('services.google.client_secret'),
                'code' => $code,
                'code_verifier' => $stateData['codeVerifier'],
                'grant_type' => 'authorization_code',
                'redirect_uri' => (string) config('services.google.redirect_uri'),
            ]);

            $idToken = $response->json('id_token');
            if (! $response->successful() || ! is_string($idToken) || $idToken === '') {
                throw new RuntimeException('Google did not return a valid identity token.');
            }

            $identity = $this->identities->verify('google', $idToken, $stateData['nonce']);
        } catch (\Throwable $error) {
            report($error);

            return $this->returnToApp($stateData['returnUri'], ['error' => 'failed']);
        }

        $ticket = bin2hex(random_bytes(32));
        Cache::put($this->ticketKey($ticket), $identity, now()->addMinutes(5));

        return $this->returnToApp($stateData['returnUri'], ['ticket' => $ticket]);
    }

    public function cancelCallback(string $state): string
    {
        $stateData = Cache::pull($this->stateKey($state));
        if (! is_array($stateData) || ! is_string($stateData['returnUri'] ?? null)) {
            throw new RuntimeException('The Google sign-in session expired. Try again.');
        }

        return $this->returnToApp($stateData['returnUri'], ['error' => 'cancelled']);
    }

    public function returnUriForState(string $state): ?string
    {
        $stateData = Cache::get($this->stateKey($state));

        return is_array($stateData) && is_string($stateData['returnUri'] ?? null)
            ? $stateData['returnUri']
            : null;
    }

    public function failureRedirect(string $returnUri): string
    {
        return $this->returnToApp($returnUri, ['error' => 'failed']);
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

    private function returnToApp(string $returnUri, array $query): string
    {
        return $returnUri.(str_contains($returnUri, '?') ? '&' : '?').http_build_query(
            $query,
            '',
            '&',
            PHP_QUERY_RFC3986,
        );
    }

    private function stateKey(string $state): string
    {
        return 'social-auth:google:state:'.hash('sha256', $state);
    }

    private function ticketKey(string $ticket): string
    {
        return 'social-auth:google:ticket:'.hash('sha256', $ticket);
    }

    private function base64UrlEncode(string $value): string
    {
        return rtrim(strtr(base64_encode($value), '+/', '-_'), '=');
    }
}
