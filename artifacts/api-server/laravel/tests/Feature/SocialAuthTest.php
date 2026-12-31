<?php

namespace Tests\Feature;

use Firebase\JWT\JWT;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

final class SocialAuthTest extends TestCase
{
    use RefreshDatabase;

    private mixed $rsaPrivateKey;

    private string $rsaPrivatePem = '';

    private string $applePrivatePem = '';

    private ?string $googleIdToken = null;

    private array $jwks;

    private ?string $appleIdToken = null;

    protected function setUp(): void
    {
        parent::setUp();
        config(['app.env' => 'testing']);
        $this->app['env'] = 'testing';

        $this->rsaPrivateKey = openssl_pkey_new([
            'private_key_bits' => 2048,
            'private_key_type' => OPENSSL_KEYTYPE_RSA,
        ]);
        $this->assertNotFalse($this->rsaPrivateKey);
        openssl_pkey_export($this->rsaPrivateKey, $this->rsaPrivatePem);
        $rsaDetails = openssl_pkey_get_details($this->rsaPrivateKey);
        $this->assertIsArray($rsaDetails);

        $applePrivateKey = openssl_pkey_new([
            'private_key_type' => OPENSSL_KEYTYPE_EC,
            'curve_name' => 'prime256v1',
        ]);
        $this->assertNotFalse($applePrivateKey);
        openssl_pkey_export($applePrivateKey, $this->applePrivatePem);

        $this->jwks = ['keys' => [[
            'kty' => 'RSA',
            'kid' => 'social-test-key',
            'use' => 'sig',
            'alg' => 'RS256',
            'n' => JWT::urlsafeB64Encode($rsaDetails['rsa']['n']),
            'e' => JWT::urlsafeB64Encode($rsaDetails['rsa']['e']),
        ]]];

        config([
            'services.google.jwks_url' => 'https://www.googleapis.com/oauth2/v3/certs',
            'services.google.issuers' => ['https://accounts.google.com', 'accounts.google.com'],
            'services.google.client_ids' => ['google-client-id'],
            'services.google.client_secret' => 'test-google-client-secret',
            'services.google.redirect_uri' => 'https://api.example.test/api/auth/google/callback',
            'services.expo.preview_host' => 'preview.expo.pike.replit.dev',
            'services.apple.jwks_url' => 'https://appleid.apple.com/auth/keys',
            'services.apple.issuers' => ['https://appleid.apple.com'],
            'services.apple.client_ids' => ['com.oglandmark.app', 'com.oglandmark.web'],
            'services.apple.team_id' => 'TEAMID123',
            'services.apple.key_id' => 'KEYID123',
            'services.apple.service_id' => 'com.oglandmark.web',
            'services.apple.private_key' => $this->applePrivatePem,
            'services.apple.redirect_uri' => 'https://api.example.test/api/auth/apple/callback',
            'services.apple.mobile_redirect_uri' => 'og-land-mobile://auth/apple',
        ]);
        Cache::flush();
        Http::fake([
            'https://www.googleapis.com/oauth2/v3/certs' => Http::response($this->jwks),
            'https://oauth2.googleapis.com/token' => function () {
                return Http::response(['id_token' => $this->googleIdToken], 200);
            },
            'https://appleid.apple.com/auth/keys' => Http::response($this->jwks),
            'https://appleid.apple.com/auth/token' => function () {
                return Http::response(['id_token' => $this->appleIdToken], 200);
            },
        ]);

        DB::table('app_data')->insert([
            'id' => 1,
            'data' => json_encode([
                'nextId' => 100,
                'users' => [
                    [
                        'id' => 42,
                        'name' => 'Existing User',
                        'email' => 'user@example.test',
                        'username' => 'existinguser',
                        'phone' => '03001234567',
                        'role' => 'User',
                        'status' => 'Active',
                        'permissions' => [],
                        'emailVerifiedAt' => '2026-01-01T00:00:00Z',
                        'password' => 'keep-private',
                    ],
                    [
                        'id' => 7,
                        'name' => 'Admin User',
                        'email' => 'admin@example.test',
                        'username' => 'testadmin',
                        'role' => 'User',
                        'status' => 'Active',
                        'permissions' => ['admin'],
                        'password' => 'keep-private',
                    ],
                ],
                'pendingRegistrations' => [],
            ], JSON_THROW_ON_ERROR),
            'updated_at' => now(),
        ]);
    }

    public function test_google_social_login_links_a_verified_email_and_issues_the_existing_session_format(): void
    {
        $idToken = $this->googleToken([
            'sub' => 'google-sub-existing',
            'email' => 'user@example.test',
            'email_verified' => true,
            'name' => 'Existing User',
        ]);

        $response = $this->postJson('/api/auth/social', [
            'provider' => 'google',
            'idToken' => $idToken,
        ])->assertOk()
            ->assertJsonPath('user.id', 42)
            ->assertJsonPath('user.googleId', 'google-sub-existing')
            ->assertJsonPath('isNewUser', false)
            ->assertJsonMissingPath('user.password');

        $token = $response->json('token');
        $this->assertNotEmpty($token);
        $this->assertDatabaseHas('auth_sessions', [
            'token_hash' => hash('sha256', $token),
            'user_id' => 42,
        ]);
        $this->withToken($token)->getJson('/api/auth/me')
            ->assertOk()
            ->assertJsonPath('user.email', 'user@example.test');
    }

    public function test_google_and_apple_login_do_not_register_unknown_accounts(): void
    {
        $googleToken = $this->googleToken([
            'sub' => 'google-sub-unregistered',
            'email' => 'unregistered.google@example.test',
            'email_verified' => true,
        ]);
        $this->postJson('/api/auth/social', [
            'provider' => 'google',
            'intent' => 'login',
            'idToken' => $googleToken,
        ])->assertNotFound()
            ->assertJsonPath('code', 'SOCIAL_ACCOUNT_NOT_FOUND');

        $appleNonce = 'unregistered-apple-nonce';
        $appleToken = $this->appleToken([
            'sub' => 'apple-sub-unregistered',
            'email' => 'unregistered.apple@example.test',
            'email_verified' => 'true',
            'nonce' => $appleNonce,
        ]);
        $this->postJson('/api/auth/social', [
            'provider' => 'apple',
            'intent' => 'login',
            'idToken' => $appleToken,
            'nonce' => $appleNonce,
        ])->assertNotFound()
            ->assertJsonPath('code', 'SOCIAL_ACCOUNT_NOT_FOUND');

        $this->assertSame(2, count($this->readUsers()));
        $this->assertSame(0, DB::table('auth_sessions')->count());
        $this->assertEmpty($this->readData()['notifications'] ?? []);
    }

    public function test_new_social_account_requires_phone_and_terms_before_creation(): void
    {
        $idToken = $this->googleToken([
            'sub' => 'google-sub-new',
            'email' => 'new.person@example.test',
            'email_verified' => true,
            'name' => 'New Person',
        ]);

        $this->postJson('/api/auth/social', [
            'provider' => 'google',
            'intent' => 'signup',
            'idToken' => $idToken,
        ])->assertOk()
            ->assertJsonPath('profileCompletionRequired', true)
            ->assertJsonPath('identity.email', 'new.person@example.test');

        $this->assertSame(2, count($this->readUsers()));
        $this->assertSame(0, DB::table('auth_sessions')->count());

        $response = $this->postJson('/api/auth/social', [
            'provider' => 'google',
            'intent' => 'signup',
            'idToken' => $idToken,
            'displayName' => 'New Person',
            'phone' => '03123456789',
            'termsAccepted' => true,
        ])->assertOk()
            ->assertJsonPath('user.name', 'New Person')
            ->assertJsonPath('user.phone', '03123456789')
            ->assertJsonPath('user.role', 'User')
            ->assertJsonPath('isNewUser', true)
            ->assertJsonMissingPath('user.password');

        $user = collect($this->readUsers())->firstWhere('email', 'new.person@example.test');
        $this->assertIsArray($user);
        $this->assertSame('User', $user['accountType']);
        $this->assertSame('google-sub-new', $user['googleId']);
        $this->assertNotEmpty($user['termsAcceptedAt']);
        $this->assertNotEmpty($user['privacyPolicyAcceptedAt']);
        $this->assertNotEmpty($response->json('token'));

        $data = $this->readData();
        $welcome = array_values(array_filter(
            $data['notifications'] ?? [],
            fn (array $item): bool => (int) ($item['userId'] ?? 0) === (int) $user['id']
                && ($item['type'] ?? null) === 'WELCOME',
        ));
        $this->assertCount(1, $welcome);
        $this->assertTrue($welcome[0]['pushPendingForDevice']);
        $this->assertSame('/(tabs)/home', $welcome[0]['deepLink']);

        $this->withToken($response->json('token'))->patchJson('/api/users/'.$user['id'].'/push-token', [
            'pushToken' => 'ExpoPushToken[social-first-device]',
            'deviceId' => 'social-first-device',
            'platform' => 'android',
        ])->assertOk()->assertJsonPath('active', true);

        $saved = $this->readData();
        $savedWelcome = array_values(array_filter(
            $saved['notifications'] ?? [],
            fn (array $item): bool => (int) ($item['userId'] ?? 0) === (int) $user['id']
                && ($item['type'] ?? null) === 'WELCOME',
        ));
        $this->assertCount(1, $savedWelcome);
        $this->assertFalse($savedWelcome[0]['pushPendingForDevice']);
        Http::assertSent(fn ($request): bool =>
            ($request->data()['data']['type'] ?? null) === 'WELCOME'
            && $request->data()['to'] === 'ExpoPushToken[social-first-device]'
        );
    }

    public function test_google_token_with_wrong_audience_is_rejected_and_does_not_create_an_account(): void
    {
        $idToken = $this->googleToken([
            'sub' => 'google-sub-attacker',
            'aud' => 'untrusted-client-id',
            'email' => 'attacker@example.test',
            'email_verified' => true,
        ]);

        $this->postJson('/api/auth/social', [
            'provider' => 'google',
            'idToken' => $idToken,
        ])->assertUnauthorized();

        $this->assertSame(2, count($this->readUsers()));
        $this->assertSame(0, DB::table('auth_sessions')->count());
    }

    public function test_public_social_login_cannot_be_used_for_admin_accounts(): void
    {
        $idToken = $this->googleToken([
            'sub' => 'google-sub-admin',
            'email' => 'admin@example.test',
            'email_verified' => true,
        ]);

        $this->postJson('/api/auth/social', [
            'provider' => 'google',
            'idToken' => $idToken,
        ])->assertForbidden()
            ->assertJsonPath('error', 'This account must use its existing staff sign-in.');

        $this->assertSame(0, DB::table('auth_sessions')->count());
    }

    public function test_google_expo_go_callback_exchanges_code_and_consumes_a_one_time_ticket(): void
    {
        $returnUri = 'exps://preview.expo.pike.replit.dev/--/oauthredirect';
        $start = $this->postJson('/api/auth/google/start', [
            'clientId' => 'google-client-id',
            'returnUri' => $returnUri,
        ])->assertOk();

        parse_str((string) parse_url((string) $start->json('authorizationUrl'), PHP_URL_QUERY), $authorizationParams);
        $this->assertSame($returnUri, $start->json('redirectUri'));
        $this->assertSame('https://api.example.test/api/auth/google/callback', $authorizationParams['redirect_uri'] ?? null);
        $this->assertSame('code', $authorizationParams['response_type'] ?? null);
        $this->assertSame('S256', $authorizationParams['code_challenge_method'] ?? null);
        $this->assertNotEmpty($authorizationParams['state'] ?? null);
        $this->assertNotEmpty($authorizationParams['nonce'] ?? null);

        $this->googleIdToken = $this->googleToken([
            'sub' => 'google-sub-preview',
            'email' => 'preview.user@example.test',
            'email_verified' => true,
            'name' => 'Preview User',
            'nonce' => $authorizationParams['nonce'],
        ]);

        $callback = $this->get('/api/auth/google/callback?'.http_build_query([
            'code' => 'test-google-authorization-code',
            'state' => $authorizationParams['state'],
        ]))->assertRedirect();
        parse_str((string) parse_url((string) $callback->headers->get('Location'), PHP_URL_QUERY), $returnParams);
        $this->assertSame($returnUri, strtok((string) $callback->headers->get('Location'), '?'));
        $ticket = $returnParams['ticket'] ?? '';
        $this->assertNotSame('', $ticket);

        $this->postJson('/api/auth/social', [
            'provider' => 'google',
            'intent' => 'signup',
            'ticket' => $ticket,
        ])->assertOk()
            ->assertJsonPath('profileCompletionRequired', true)
            ->assertJsonPath('identity.email', 'preview.user@example.test');

        $this->postJson('/api/auth/social', [
            'provider' => 'google',
            'intent' => 'signup',
            'ticket' => $ticket,
            'displayName' => 'Preview User',
            'phone' => '03123456789',
            'termsAccepted' => true,
        ])->assertOk()
            ->assertJsonPath('user.googleId', 'google-sub-preview')
            ->assertJsonMissingPath('user.password');

        $this->postJson('/api/auth/social', [
            'provider' => 'google',
            'ticket' => $ticket,
        ])->assertUnauthorized();
    }

    public function test_google_expo_go_start_rejects_a_return_link_for_another_host(): void
    {
        $this->postJson('/api/auth/google/start', [
            'clientId' => 'google-client-id',
            'returnUri' => 'exp://attacker.exp.direct/--/oauthredirect',
        ])->assertUnprocessable();
    }

    public function test_apple_expo_go_callback_returns_to_the_validated_preview_link(): void
    {
        $returnUri = 'exp://preview.expo.pike.replit.dev/--/oauthredirect';
        $start = $this->postJson('/api/auth/apple/start', ['returnUri' => $returnUri])->assertOk();
        parse_str((string) parse_url((string) $start->json('authorizationUrl'), PHP_URL_QUERY), $authorizationParams);
        $this->assertSame($returnUri, $start->json('redirectUri'));

        $callback = $this->post('/api/auth/apple/callback', [
            'state' => $authorizationParams['state'],
            'error' => 'user_cancelled_authorize',
        ])->assertRedirect();

        $this->assertSame(
            $returnUri.'?error=cancelled',
            $callback->headers->get('Location'),
        );
    }

    public function test_android_apple_callback_uses_a_one_time_ticket_for_profile_completion(): void
    {
        $start = $this->postJson('/api/auth/apple/start')->assertOk();
        $authorizationQuery = parse_url((string) $start->json('authorizationUrl'), PHP_URL_QUERY);
        parse_str((string) $authorizationQuery, $authorizationParams);
        $this->assertSame('og-land-mobile://auth/apple', $start->json('redirectUri'));
        $this->assertNotEmpty($authorizationParams['state'] ?? null);
        $this->assertNotEmpty($authorizationParams['nonce'] ?? null);
        $this->assertSame('code', $authorizationParams['response_type'] ?? null);
        $this->assertSame('form_post', $authorizationParams['response_mode'] ?? null);

        $this->appleIdToken = $this->appleToken([
            'sub' => 'apple-sub-new',
            'aud' => 'com.oglandmark.web',
            'nonce' => $authorizationParams['nonce'],
            'email' => 'apple.new@example.test',
            'email_verified' => 'true',
        ]);

        $callback = $this->post('/api/auth/apple/callback', [
            'code' => 'test-authorization-code',
            'state' => $authorizationParams['state'],
        ])->assertRedirect();
        $redirectQuery = parse_url((string) $callback->headers->get('Location'), PHP_URL_QUERY);
        parse_str((string) $redirectQuery, $returnParams);
        $ticket = $returnParams['ticket'] ?? '';
        $this->assertNotSame('', $ticket);

        $this->postJson('/api/auth/social', [
            'provider' => 'apple',
            'intent' => 'signup',
            'ticket' => $ticket,
        ])->assertOk()
            ->assertJsonPath('profileCompletionRequired', true);

        $this->postJson('/api/auth/social', [
            'provider' => 'apple',
            'intent' => 'signup',
            'ticket' => $ticket,
            'displayName' => 'Apple User',
            'phone' => '03234567890',
            'termsAccepted' => true,
        ])->assertOk()
            ->assertJsonPath('user.appleId', 'apple-sub-new')
            ->assertJsonPath('user.name', 'Apple User')
            ->assertJsonPath('isNewUser', true)
            ->assertJsonMissingPath('user.password');

        $appleUser = collect($this->readUsers())->firstWhere('email', 'apple.new@example.test');
        $this->assertIsArray($appleUser);
        $appleWelcome = array_values(array_filter(
            $this->readData()['notifications'] ?? [],
            fn (array $item): bool => (int) ($item['userId'] ?? 0) === (int) $appleUser['id']
                && ($item['type'] ?? null) === 'WELCOME',
        ));
        $this->assertCount(1, $appleWelcome);
        $this->assertTrue($appleWelcome[0]['pushPendingForDevice']);

        $this->postJson('/api/auth/social', [
            'provider' => 'apple',
            'ticket' => $ticket,
        ])->assertUnauthorized();
    }

    public function test_apple_cancellation_returns_to_the_app_without_creating_an_account(): void
    {
        $start = $this->postJson('/api/auth/apple/start')->assertOk();
        parse_str((string) parse_url((string) $start->json('authorizationUrl'), PHP_URL_QUERY), $authorizationParams);

        $callback = $this->post('/api/auth/apple/callback', [
            'state' => $authorizationParams['state'],
            'error' => 'user_cancelled_authorize',
        ])->assertRedirect();

        $this->assertSame(
            'og-land-mobile://auth/apple?error=cancelled',
            $callback->headers->get('Location'),
        );
        $this->assertSame(2, count($this->readUsers()));
        $this->assertSame(0, DB::table('auth_sessions')->count());
    }

    private function googleToken(array $overrides = []): string
    {
        return $this->signedIdentityToken(array_merge([
            'iss' => 'https://accounts.google.com',
            'aud' => 'google-client-id',
            'sub' => 'google-sub-default',
            'email' => 'person@example.test',
            'email_verified' => true,
            'iat' => time(),
            'exp' => time() + 3600,
        ], $overrides));
    }

    private function appleToken(array $overrides = []): string
    {
        return $this->signedIdentityToken(array_merge([
            'iss' => 'https://appleid.apple.com',
            'aud' => 'com.oglandmark.web',
            'sub' => 'apple-sub-default',
            'email' => 'apple@example.test',
            'email_verified' => 'true',
            'iat' => time(),
            'exp' => time() + 3600,
        ], $overrides));
    }

    private function signedIdentityToken(array $claims): string
    {
        return JWT::encode($claims, $this->rsaPrivateKey, 'RS256', 'social-test-key');
    }

    private function readUsers(): array
    {
        $data = $this->readData();
        return is_array($data['users'] ?? null) ? $data['users'] : [];
    }

    private function readData(): array
    {
        $payload = DB::table('app_data')->where('id', 1)->value('data');
        $data = is_string($payload) ? json_decode($payload, true, 512, JSON_THROW_ON_ERROR) : $payload;

        return is_array($data) ? $data : [];
    }
}
