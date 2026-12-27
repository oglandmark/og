<?php

namespace Tests\Feature;

use App\Mail\SignupVerificationOtp;
use App\Mail\PasswordResetOtp;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

final class OgLandmarkApiTest extends TestCase
{
    use RefreshDatabase;

    private const PASSWORD = 'TestPass123';

    protected function setUp(): void
    {
        parent::setUp();
        config(['app.env' => 'testing']);
        $this->app['env'] = 'testing';

        DB::table('app_data')->insert([
            'id' => 1,
            'data' => json_encode([
                'nextId' => 200,
                'users' => [[
                    'id' => 42,
                    'name' => 'Test User',
                    'email' => 'user@example.test',
                    'username' => 'testuser',
                    'phone' => '03001234567',
                    'role' => 'User',
                    'status' => 'Active',
                    'permissions' => [],
                    'password' => 'pbkdf2:test-salt:'.hash_pbkdf2('sha512', self::PASSWORD, 'test-salt', 100000, 128),
                ], [
                    'id' => 7,
                    'name' => 'Admin User',
                    'email' => 'admin@example.test',
                    'username' => 'testadmin',
                    'role' => 'User',
                    'status' => 'Active',
                    'permissions' => ['admin'],
                    'password' => 'pbkdf2:admin-salt:'.hash_pbkdf2('sha512', self::PASSWORD, 'admin-salt', 100000, 128),
                ]],
                'reports' => [
                    ['id' => 301, 'reporterId' => 42, 'propertyId' => 101, 'status' => 'Pending', 'reportedAt' => '2026-02-01T00:00:00Z', 'reason' => 'Incorrect details'],
                    ['id' => 302, 'reporterId' => 99, 'propertyId' => 102, 'status' => 'Resolved', 'reportedAt' => '2026-02-02T00:00:00Z', 'reason' => 'Duplicate'],
                ],
                'buyerRequests' => [
                    ['id' => 401, 'userId' => 42, 'createdAt' => '2026-02-03T00:00:00Z', 'action' => 'submitted'],
                    ['id' => 402, 'userId' => 99, 'createdAt' => '2026-02-04T00:00:00Z', 'action' => 'other user'],
                ],
                'auditLog' => [],
                'cityAgents' => [[
                    'id' => 501, 'name' => 'City Agent', 'city' => 'Okara',
                    'phone' => '03001234567', 'password' => 'never-return-this',
                ]],
                'developerProjects' => [[
                    'id' => 601, 'name' => 'Test Project', 'status' => 'Live',
                ]],
                'mobileBanners' => [
                    ['id' => 701, 'title' => 'Later', 'active' => true, 'order' => 2],
                    ['id' => 702, 'title' => 'First', 'active' => false, 'order' => 1],
                ],
                'properties' => [[
                    'id' => 101,
                    'title' => 'Approved house',
                    'city' => 'Okara',
                    'type' => 'House',
                    'price' => 15000000,
                    'sellerId' => 42,
                    'approvalStatus' => 'Active',
                    'listingStatus' => 'Active',
                    'createdAt' => '2026-01-01T00:00:00Z',
                ], [
                    'id' => 102,
                    'title' => 'Other seller draft',
                    'city' => 'Okara',
                    'sellerId' => 99,
                    'approvalStatus' => 'Draft',
                    'listingStatus' => 'Draft',
                ]],
                'mobileAgents' => [
                    ['id' => 1, 'name' => 'Approved Agent', 'createdByAdmin' => true, 'status' => 'Active', 'approvalStatus' => 'Approved', 'visible' => true, 'areas' => ['Okara'], 'specialties' => ['Residential']],
                    ['id' => 2, 'name' => 'Pending Agent', 'status' => 'Active', 'approvalStatus' => 'Pending', 'visible' => true],
                    ['id' => 3, 'name' => 'Hidden Agent', 'status' => 'Active', 'approvalStatus' => 'Approved', 'visible' => false],
                    ['id' => 4, 'name' => 'Legacy Demo Agent', 'status' => 'Active', 'approvalStatus' => 'Approved', 'visible' => true],
                    ['id' => 5, 'name' => 'Audited Admin Agent', 'status' => 'Active', 'approvalStatus' => 'Approved', 'visible' => true],
                ],
                'adminAudit' => [['action' => 'mobile_agent_created', 'entityId' => 5]],
            ], JSON_THROW_ON_ERROR),
            'updated_at' => now(),
        ]);
    }

    public function test_health_requires_the_existing_canonical_data_row(): void
    {
        $this->getJson('/api/health')
            ->assertOk()
            ->assertJsonPath('status', 'ok')
            ->assertJsonPath('database', 'connected');
    }

    public function test_public_project_feed_matches_mobile_shape_and_excludes_non_public_statuses(): void
    {
        $this->seedDeveloperProjectsForPublicFeed();

        $this->getJson('/api/projects')
            ->assertOk()
            ->assertJsonCount(4)
            ->assertJsonPath('0.id', 'project-live')
            ->assertJsonPath('0.developerId', 'developer-42')
            ->assertJsonPath('0.name', 'Public Project')
            ->assertJsonPath('0.shortDescription', 'A public mobile-feed project.')
            ->assertJsonPath('0.photos.0', 'https://www.oglandmark.com/media/project-cover.jpg')
            ->assertJsonPath('0.status', 'Live')
            ->assertJsonMissing(['id' => 'project-draft'])
            ->assertJsonMissing(['id' => 'project-archived']);
    }

    public function test_public_project_details_hide_non_public_projects(): void
    {
        $this->seedDeveloperProjectsForPublicFeed();

        $this->getJson('/api/projects/project-live')
            ->assertOk()
            ->assertJsonPath('id', 'project-live')
            ->assertJsonPath('name', 'Public Project')
            ->assertJsonPath('fullDescription', 'Full project details for the buyer-facing mobile screen.')
            ->assertJsonPath('amenities.0', 'Park');

        $this->getJson('/api/projects/project-draft')
            ->assertNotFound()
            ->assertJsonPath('error', 'Not found');
        $this->getJson('/api/projects/does-not-exist')->assertNotFound();
    }

    private function seedDeveloperProjectsForPublicFeed(): void
    {
        $data = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true, 512, JSON_THROW_ON_ERROR);
        $data['developerProjects'] = [];
        foreach ([
            'live' => 'Live',
            'approved' => 'Approved',
            'coming-soon' => 'Coming Soon',
            'under-development' => 'Under Development',
            'draft' => 'Draft',
            'archived' => 'Archived',
        ] as $slug => $status) {
            $data['developerProjects'][] = [
                'id' => 'project-'.$slug,
                'developerId' => 'developer-42',
                'name' => 'Public Project',
                'type' => 'Housing Society',
                'tagline' => 'A test project',
                'shortDescription' => 'A public mobile-feed project.',
                'fullDescription' => 'Full project details for the buyer-facing mobile screen.',
                'highlights' => ['Test highlight'],
                'district' => 'Okara',
                'city' => 'Okara',
                'tehsil' => 'Okara',
                'area' => 'GT Road',
                'address' => 'Okara, Pakistan',
                'googleMapsLink' => '',
                'projectOfficePhone' => '03001234567',
                'startingPrice' => 1250000,
                'maxPrice' => 2500000,
                'totalUnits' => 200,
                'availableUnits' => 120,
                'reservedUnits' => 30,
                'soldUnits' => 50,
                'plotSizes' => ['5 Marla'],
                'paymentPlanAvailable' => true,
                'downPaymentPct' => 20,
                'installmentMonths' => 36,
                'totalArea' => '100 acres',
                'totalBlocks' => 4,
                'developmentStatus' => 'Under Construction',
                'launchDate' => '2026-01-01',
                'expectedCompletion' => '2028-01-01',
                'possessionStatus' => 'Partial',
                'nocStatus' => 'Approved',
                'approvedBy' => ['TMA'],
                'registrationNumber' => 'TEST-001',
                'status' => $status,
                'verificationStatus' => 'Verified',
                'coverImageUri' => 'https://www.oglandmark.com/media/project-cover.jpg',
                'photos' => ['https://www.oglandmark.com/media/project-cover.jpg'],
                'videoLinks' => [],
                'facebookPage' => '',
                'website' => '',
                'youtubeChannel' => '',
                'amenities' => ['Park'],
                'createdAt' => '2026-01-01T00:00:00Z',
                'updatedAt' => '2026-01-02T00:00:00Z',
            ];
        }

        DB::table('app_data')->where('id', 1)->update([
            'data' => json_encode($data, JSON_THROW_ON_ERROR),
            'updated_at' => now(),
        ]);
    }

    public function test_login_accepts_legacy_password_hash_and_returns_a_safe_user(): void
    {
        $response = $this->postJson('/api/auth/login', [
            'identifier' => 'testuser',
            'password' => self::PASSWORD,
        ])->assertOk()
            ->assertJsonPath('user.id', 42)
            ->assertJsonMissingPath('user.password');

        $token = $response->json('token');
        $this->assertNotEmpty($token);
        $this->assertDatabaseHas('auth_sessions', [
            'token_hash' => hash('sha256', $token),
            'user_id' => 42,
        ]);
        $this->withToken($token)->getJson('/api/auth/me')->assertOk()->assertJsonPath('user.email', 'user@example.test');
    }

    public function test_mobile_forgot_password_sends_code_resets_password_and_revokes_sessions(): void
    {
        Mail::fake();
        config([
            'mail.mailers.smtp.username' => 'no-reply@example.test',
            'mail.mailers.smtp.password' => 'test-password',
            'mail.from.address' => 'no-reply@example.test',
        ]);

        $this->postJson('/api/auth/login', [
            'identifier' => 'user@example.test',
            'password' => self::PASSWORD,
        ])->assertOk();
        $sessionToken = DB::table('auth_sessions')->where('user_id', 42)->value('token_hash');
        $this->assertNotEmpty($sessionToken);

        $this->postJson('/api/auth/forgot-password', ['email' => 'USER@example.test'])
            ->assertOk()
            ->assertJsonPath('success', true);

        $resetCode = null;
        Mail::assertSent(PasswordResetOtp::class, function (PasswordResetOtp $mail) use (&$resetCode): bool {
            $resetCode = $mail->code;
            return true;
        });
        $this->assertMatchesRegularExpression('/^\d{6}$/', (string) $resetCode);
        $this->assertDatabaseHas('auth_challenges', [
            'email' => 'user@example.test',
            'purpose' => 'password-reset',
            'code_hash' => hash_hmac('sha256', (string) $resetCode, (string) config('app.key')),
        ]);

        $incorrectCode = $resetCode === '000000' ? '000001' : '000000';
        $this->postJson('/api/auth/verify-reset-code', [
            'email' => 'user@example.test',
            'code' => $incorrectCode,
        ])->assertStatus(422)->assertJsonPath('error', 'Invalid or expired reset code.');
        $this->assertDatabaseHas('auth_challenges', [
            'email' => 'user@example.test',
            'purpose' => 'password-reset',
            'attempts' => 1,
        ]);

        $this->postJson('/api/auth/verify-reset-code', [
            'email' => 'user@example.test',
            'code' => $resetCode,
        ])->assertOk()->assertJsonPath('success', true);
        $this->assertDatabaseHas('auth_challenges', [
            'email' => 'user@example.test',
            'purpose' => 'password-reset',
        ]);

        $this->postJson('/api/auth/reset-password', [
            'email' => 'user@example.test',
            'code' => $incorrectCode,
            'newPassword' => 'NewPassword123',
        ])->assertStatus(422)->assertJsonPath('error', 'Invalid or expired reset code.');
        $this->assertDatabaseHas('auth_challenges', [
            'email' => 'user@example.test',
            'purpose' => 'password-reset',
            'attempts' => 2,
        ]);

        $this->postJson('/api/auth/reset-password', [
            'email' => 'user@example.test',
            'code' => $resetCode,
            'newPassword' => 'NewPassword123',
        ])->assertOk()->assertJsonPath('success', true);

        $this->assertDatabaseMissing('auth_challenges', [
            'email' => 'user@example.test',
            'purpose' => 'password-reset',
        ]);
        $this->postJson('/api/auth/reset-password', [
            'email' => 'user@example.test',
            'code' => $resetCode,
            'newPassword' => 'AnotherPassword456',
        ])->assertStatus(422)->assertJsonPath('error', 'Invalid or expired reset code.');
        $this->assertDatabaseMissing('auth_sessions', ['user_id' => 42]);
        $this->withToken((string) $sessionToken)->getJson('/api/auth/me')->assertUnauthorized();

        $this->postJson('/api/auth/login', [
            'identifier' => 'user@example.test',
            'password' => self::PASSWORD,
        ])->assertUnauthorized();
        $this->postJson('/api/auth/login', [
            'identifier' => 'user@example.test',
            'password' => 'NewPassword123',
        ])->assertOk();
    }

    public function test_mobile_forgot_password_does_not_reveal_unknown_accounts(): void
    {
        Mail::fake();
        config([
            'mail.mailers.smtp.username' => 'no-reply@example.test',
            'mail.mailers.smtp.password' => 'test-password',
            'mail.from.address' => 'no-reply@example.test',
        ]);

        $this->postJson('/api/auth/forgot-password', ['email' => 'unknown@example.test'])
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonMissingPath('smtpOff');
        Mail::assertNothingSent();

        DB::table('auth_challenges')->insert([
            'email' => 'user@example.test',
            'purpose' => 'password-reset',
            'code_hash' => hash_hmac('sha256', '123456', (string) config('app.key')),
            'attempts' => 0,
            'expires_at' => now()->addMinutes(15),
        ]);

        $knownWrongCode = $this->postJson('/api/auth/verify-reset-code', [
            'email' => 'user@example.test',
            'code' => '000000',
        ])->assertStatus(422);
        $unknownEmail = $this->postJson('/api/auth/verify-reset-code', [
            'email' => 'unknown@example.test',
            'code' => '000000',
        ])->assertStatus(422);
        $this->assertSame($knownWrongCode->json('error'), $unknownEmail->json('error'));
    }

    public function test_mobile_password_reset_code_stops_after_five_incorrect_attempts(): void
    {
        DB::table('auth_challenges')->insert([
            'email' => 'user@example.test',
            'purpose' => 'password-reset',
            'code_hash' => hash_hmac('sha256', '123456', (string) config('app.key')),
            'attempts' => 0,
            'expires_at' => now()->addMinutes(15),
        ]);

        for ($attempt = 0; $attempt < 5; $attempt++) {
            $this->postJson('/api/auth/verify-reset-code', [
                'email' => 'user@example.test',
                'code' => '000000',
            ])->assertStatus(422)->assertJsonPath('error', 'Invalid or expired reset code.');
        }

        $this->postJson('/api/auth/verify-reset-code', [
            'email' => 'user@example.test',
            'code' => '123456',
        ])->assertStatus(422)->assertJsonPath('error', 'Invalid or expired reset code.');
        $this->assertDatabaseHas('auth_challenges', [
            'email' => 'user@example.test',
            'purpose' => 'password-reset',
            'attempts' => 5,
        ]);
    }

    public function test_mobile_password_reset_code_expiration_is_enforced_before_password_step(): void
    {
        DB::table('auth_challenges')->insert([
            'email' => 'user@example.test',
            'purpose' => 'password-reset',
            'code_hash' => hash_hmac('sha256', '123456', (string) config('app.key')),
            'attempts' => 0,
            'expires_at' => now()->subMinute(),
        ]);

        $this->postJson('/api/auth/verify-reset-code', [
            'email' => 'user@example.test',
            'code' => '123456',
        ])->assertStatus(422)->assertJsonPath('error', 'Invalid or expired reset code.');
        $this->assertDatabaseMissing('auth_challenges', [
            'email' => 'user@example.test',
            'purpose' => 'password-reset',
        ]);
    }

    public function test_mobile_registration_creates_an_admin_visible_user_and_admin_delete_revokes_access(): void
    {
        Mail::fake();
        config([
            'mail.mailers.smtp.username' => 'no-reply@example.test',
            'mail.mailers.smtp.password' => 'test-password',
            'mail.from.address' => 'no-reply@example.test',
        ]);
        $this->postJson('/api/auth/register', [
            'firstName' => 'Mobile',
            'lastName' => 'Member',
            'username' => 'mobile.member',
            'email' => 'mobile.member@example.test',
            'phone' => '03121234567',
            'password' => 'MobilePass123',
            'confirmPassword' => 'MobilePass123',
            'role' => 'Admin',
        ])->assertStatus(202)
            ->assertJsonPath('verificationRequired', true)
            ->assertJsonPath('email', 'mobile.member@example.test');
        $registrationCode = null;
        Mail::assertSent(SignupVerificationOtp::class, function (SignupVerificationOtp $mail) use (&$registrationCode): bool {
            $registrationCode = $mail->code;
            return true;
        });
        $this->assertNotEmpty($registrationCode);
        $wrongCode = $registrationCode === '000000' ? '000001' : '000000';
        $this->postJson('/api/auth/verify-email', [
            'email' => 'mobile.member@example.test',
            'otp' => $wrongCode,
        ])->assertStatus(422);
        $registration = $this->postJson('/api/auth/verify-email', [
            'email' => 'mobile.member@example.test',
            'otp' => $registrationCode,
        ])->assertOk()
            ->assertJsonPath('user.name', 'Mobile Member')
            ->assertJsonPath('user.role', 'User')
            ->assertJsonPath('user.accountType', 'User')
            ->assertJsonPath('user.verificationStatus', 'verified')
            ->assertJsonMissingPath('user.password');

        $userId = $registration->json('user.id');
        $registrationToken = $registration->json('token');
        $saved = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true, 512, JSON_THROW_ON_ERROR);
        $welcomeNotifications = array_values(array_filter(
            $saved['notifications'] ?? [],
            fn (array $item): bool => (int) ($item['userId'] ?? 0) === (int) $userId
                && ($item['type'] ?? null) === 'WELCOME',
        ));
        $this->assertCount(1, $welcomeNotifications);
        $this->assertSame('Welcome to OG Landmark', $welcomeNotifications[0]['title']);
        $this->assertSame(
            'Your property journey starts here. Explore listings, save the options that interest you, and connect with confidence—all from one place.',
            $welcomeNotifications[0]['message'],
        );
        $this->assertSame('account', $welcomeNotifications[0]['category']);
        $this->assertSame('/(tabs)/home', $welcomeNotifications[0]['deepLink']);
        $this->assertTrue($welcomeNotifications[0]['pushPendingForDevice']);

        Http::fake();
        $this->withToken($registrationToken)->patchJson('/api/users/'.$userId.'/push-token', [
            'pushToken' => 'ExpoPushToken[email-first-device]',
            'deviceId' => 'email-first-device',
            'platform' => 'ios',
        ])->assertOk()->assertJsonPath('active', true);
        Http::assertSent(fn ($request): bool =>
            ($request->data()['data']['type'] ?? null) === 'WELCOME'
            && $request->data()['to'] === 'ExpoPushToken[email-first-device]'
        );
        $afterPushRegistration = json_decode(
            DB::table('app_data')->where('id', 1)->value('data'),
            true,
            512,
            JSON_THROW_ON_ERROR,
        );
        $deliveredWelcome = array_values(array_filter(
            $afterPushRegistration['notifications'] ?? [],
            fn (array $item): bool => (int) ($item['userId'] ?? 0) === (int) $userId
                && ($item['type'] ?? null) === 'WELCOME',
        ));
        $this->assertCount(1, $deliveredWelcome);
        $this->assertFalse($deliveredWelcome[0]['pushPendingForDevice']);
        $this->assertNotEmpty($deliveredWelcome[0]['pushDeliveredAt']);

        $this->withToken($registrationToken)->getJson('/api/auth/me')
            ->assertOk()->assertJsonPath('user.id', $userId);
        $login = $this->postJson('/api/auth/login', [
            'identifier' => 'mobile.member@example.test',
            'password' => 'MobilePass123',
        ])->assertOk()->assertJsonPath('user.id', $userId);
        $adminToken = $this->adminToken();
        $this->withToken($adminToken)->getJson('/api/users')
            ->assertOk()
            ->assertJsonFragment(['id' => $userId, 'email' => 'mobile.member@example.test']);

        $this->withToken($adminToken)->putJson('/api/users/'.$userId, ['status' => 'Suspended'])
            ->assertOk()->assertJsonPath('status', 'Suspended');
        $this->withToken($registrationToken)->getJson('/api/auth/me')->assertUnauthorized();
        $this->withToken($adminToken)->putJson('/api/users/'.$userId, ['status' => 'Active'])
            ->assertOk()->assertJsonPath('status', 'Active');
        $this->withToken($registrationToken)->getJson('/api/auth/me')->assertOk();

        $this->postJson('/api/auth/register', [
            'firstName' => 'Duplicate',
            'phone' => '+92 312 1234567',
            'password' => 'MobilePass123',
            'email' => 'another.member@example.test',
        ])->assertStatus(409);

        $this->withToken($adminToken)->deleteJson('/api/users/'.$userId)
            ->assertOk()->assertJsonPath('success', true);
        $this->withToken($registrationToken)->getJson('/api/auth/me')->assertUnauthorized();
        $this->withToken($adminToken)->getJson('/api/users')
            ->assertOk()
            ->assertJsonMissing(['id' => $userId, 'email' => 'mobile.member@example.test']);
        $this->assertDatabaseMissing('auth_sessions', [
            'user_id' => $userId,
            'token_hash' => hash('sha256', $registrationToken),
        ]);
        $this->assertDatabaseMissing('auth_sessions', [
            'user_id' => $userId,
            'token_hash' => hash('sha256', $login->json('token')),
        ]);
    }

    public function test_admin_logout_revokes_only_the_signed_out_session(): void
    {
        $signedOutToken = $this->adminToken();
        $activeToken = $this->adminToken();

        $this->withToken($signedOutToken)->getJson('/api/admin/properties')->assertOk();
        $this->withToken($activeToken)->getJson('/api/admin/properties')->assertOk();

        $this->withToken($signedOutToken)->postJson('/api/auth/logout')
            ->assertOk()
            ->assertJsonPath('success', true);

        $this->assertDatabaseMissing('auth_sessions', [
            'token_hash' => hash('sha256', $signedOutToken),
        ]);
        $this->withToken($signedOutToken)->getJson('/api/admin/properties')->assertUnauthorized();
        $this->withToken($activeToken)->getJson('/api/admin/properties')->assertOk();
    }

    public function test_expired_admin_session_is_rejected_while_an_active_session_still_works(): void
    {
        $expiredToken = 'expired-admin-session-token';
        DB::table('auth_sessions')->insert([
            'token_hash' => hash('sha256', $expiredToken),
            'user_id' => 7,
            'expires_at' => now()->subSecond(),
            'created_at' => now()->subHours(2),
        ]);
        $activeToken = $this->adminToken();

        $this->withToken($expiredToken)->getJson('/api/admin/properties')->assertUnauthorized();
        $this->withToken($activeToken)->getJson('/api/admin/properties')->assertOk();
    }

    public function test_local_admin_verify_rejects_invalid_credentials_without_creating_a_user_or_session(): void
    {
        $this->app->detectEnvironment(static fn (): string => 'local');
        putenv('LOCAL_PREVIEW_ADMIN_PASSWORD=local-test-password');

        try {
            $this->postJson('/api/auth/admin-verify', [
                'email' => 'new-local-admin@example.test',
                'password' => 'incorrect-password',
            ])->assertUnauthorized();

            $data = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true, 512, JSON_THROW_ON_ERROR);
            $this->assertCount(2, $data['users']);
            $this->assertNotContains('new-local-admin@example.test', array_column($data['users'], 'email'));
            $this->assertSame(0, DB::table('auth_sessions')->count());
        } finally {
            putenv('LOCAL_PREVIEW_ADMIN_PASSWORD');
        }
    }

    public function test_local_admin_verify_returns_a_sanitized_admin_and_creates_a_usable_session(): void
    {
        $this->app->detectEnvironment(static fn (): string => 'local');
        putenv('LOCAL_PREVIEW_ADMIN_PASSWORD=local-test-password');

        try {
            $data = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true, 512, JSON_THROW_ON_ERROR);
            $data['users'][1]['resetToken'] = 'reset-token-value';
            $data['users'][1]['resetTokenHash'] = 'reset-token-hash-value';
            $data['users'][1]['otp'] = '123456';
            $data['users'][1]['secret'] = 'private-secret-value';
            DB::table('app_data')->where('id', 1)->update(['data' => json_encode($data, JSON_THROW_ON_ERROR)]);

            $response = $this->postJson('/api/auth/admin-verify', [
                'email' => ' ADMIN@example.test ',
                'password' => 'local-test-password',
            ])->assertOk()
                ->assertJsonPath('success', true)
                ->assertJsonPath('user.id', 7)
                ->assertJsonPath('user.email', 'admin@example.test')
                ->assertJsonPath('user.role', 'Admin')
                ->assertJsonPath('user.status', 'Active')
                ->assertJsonMissingPath('user.password')
                ->assertJsonMissingPath('user.resetToken')
                ->assertJsonMissingPath('user.resetTokenHash')
                ->assertJsonMissingPath('user.otp')
                ->assertJsonMissingPath('user.secret');

            $token = $response->json('token');
            $this->assertNotEmpty($token);
            $this->assertDatabaseHas('auth_sessions', [
                'token_hash' => hash('sha256', $token),
                'user_id' => 7,
            ]);
            $this->assertSame(1, DB::table('auth_sessions')->count());
            $this->withToken($token)->getJson('/api/auth/me')
                ->assertOk()
                ->assertJsonPath('user.id', 7)
                ->assertJsonPath('user.role', 'Admin')
                ->assertJsonMissingPath('user.password');
        } finally {
            putenv('LOCAL_PREVIEW_ADMIN_PASSWORD');
        }
    }

    public function test_admin_verify_is_unavailable_outside_local_environment(): void
    {
        $this->app->detectEnvironment(static fn (): string => 'production');
        putenv('LOCAL_PREVIEW_ADMIN_PASSWORD=local-test-password');

        try {
            $this->postJson('/api/auth/admin-verify', [
                'email' => 'new-local-admin@example.test',
                'password' => 'local-test-password',
            ])->assertNotFound();

            $data = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true, 512, JSON_THROW_ON_ERROR);
            $this->assertCount(2, $data['users']);
            $this->assertNotContains('new-local-admin@example.test', array_column($data['users'], 'email'));
            $this->assertSame(0, DB::table('auth_sessions')->count());
        } finally {
            putenv('LOCAL_PREVIEW_ADMIN_PASSWORD');
        }
    }

    public function test_mobile_agent_directory_returns_only_admin_created_approved_active_visible_agents(): void
    {
        $this->getJson('/api/mobile-agents')
            ->assertOk()
            ->assertJsonCount(2)
            ->assertJsonPath('0.displayName', 'Approved Agent')
            ->assertJsonPath('1.displayName', 'Audited Admin Agent')
            ->assertJsonMissing(['displayName' => 'Legacy Demo Agent'])
            ->assertJsonMissingPath('0.createdByAdmin');
    }

    public function test_my_properties_is_scoped_and_listing_updates_require_ownership(): void
    {
        $login = $this->postJson('/api/auth/login', [
            'identifier' => 'user@example.test',
            'password' => self::PASSWORD,
        ])->assertOk();
        $token = $login->json('token');

        $this->withToken($token)->getJson('/api/my-properties')
            ->assertOk()->assertJsonCount(1)->assertJsonPath('0.id', 101);

        $this->withToken($token)->patchJson('/api/properties/101/listing-status', ['listingStatus' => 'Paused'])
            ->assertOk()->assertJsonPath('listingStatus', 'Paused');
        $this->withToken($token)->patchJson('/api/properties/102/listing-status', ['listingStatus' => 'Active'])
            ->assertForbidden();
    }

    public function test_public_property_catalog_hides_drafts_and_supports_keyword_search(): void
    {
        $this->getJson('/api/properties?search=approved')
            ->assertOk()->assertJsonCount(1)->assertJsonPath('0.id', 101);
        $this->getJson('/api/properties/102')->assertNotFound();
    }

    public function test_admin_can_hide_and_restore_a_listing_without_deleting_its_history(): void
    {
        $token = $this->adminToken();
        $this->withToken($token)->patchJson('/api-legacy/api/admin/properties/101/visibility', [
            'hidden' => true,
        ])->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('property.adminHidden', true)
            ->assertJsonPath('property.adminHiddenBy', 7)
            ->assertJsonPath('property.reviewHistory.0.action', 'listing_hidden');

        $this->getJson('/api/properties')->assertOk()->assertJsonCount(0);
        $this->getJson('/api/properties/101')->assertNotFound();
        $this->withToken($token)->getJson('/api/admin/properties')
            ->assertOk()->assertJsonCount(2)->assertJsonPath('0.adminHidden', true);
        $this->withToken($token)->getJson('/api/admin/properties/101/review')
            ->assertOk()->assertJsonPath('property.adminHidden', true)
            ->assertJsonPath('property.reviewHistory.0.action', 'listing_hidden')
            ->assertJsonPath('audit.0.action', 'listing_hidden');

        $userToken = $this->postJson('/api/auth/login', [
            'identifier' => 'user@example.test',
            'password' => self::PASSWORD,
        ])->assertOk()->json('token');
        $this->withToken($userToken)->getJson('/api/my-properties')
            ->assertOk()->assertJsonCount(1)->assertJsonPath('0.adminHidden', true);

        $this->withToken($token)->patchJson('/api/admin/properties/101/visibility', [
            'hidden' => false,
        ])->assertOk()
            ->assertJsonPath('property.adminHidden', false)
            ->assertJsonPath('property.adminHiddenAt', null)
            ->assertJsonPath('property.reviewHistory.1.action', 'listing_restored');
        $this->getJson('/api/properties')->assertOk()->assertJsonCount(1)->assertJsonPath('0.id', 101);
        $this->getJson('/api/properties/101')->assertOk()->assertJsonPath('id', 101);

        $data = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true);
        $this->assertSame(['listing_restored', 'listing_hidden'], array_column($data['auditLog'], 'action'));
        $this->assertSame(2, count($data['properties']));
    }

    public function test_listing_visibility_changes_require_admin_access_and_a_valid_boolean(): void
    {
        $userToken = $this->postJson('/api/auth/login', [
            'identifier' => 'user@example.test',
            'password' => self::PASSWORD,
        ])->assertOk()->json('token');
        $this->withToken($userToken)->patchJson('/api/admin/properties/101/visibility', [
            'hidden' => true,
        ])->assertForbidden();

        $adminToken = $this->adminToken();
        $this->withToken($adminToken)->patchJson('/api/admin/properties/101/visibility', [])
            ->assertUnprocessable();
        $this->withToken($adminToken)->patchJson('/api/admin/properties/101/visibility', [
            'hidden' => 'yes',
        ])->assertUnprocessable();
        $this->withToken($adminToken)->patchJson('/api/admin/properties/999/visibility', [
            'hidden' => true,
        ])->assertNotFound();

        $this->getJson('/api/properties/101')->assertOk();
        $data = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true);
        $this->assertEmpty($data['auditLog']);
    }

    public function test_every_listing_status_transition_notifies_its_owner(): void
    {
        Http::fake();
        $data = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true, 512, JSON_THROW_ON_ERROR);
        $data['notifications'] = [];
        $data['notificationEvents'] = [];
        $data['pushDevices'] = [[
            'userId' => 42,
            'pushToken' => 'ExpoPushToken[listing-owner-device]',
            'isActive' => true,
        ]];
        DB::table('app_data')->where('id', 1)->update(['data' => json_encode($data, JSON_THROW_ON_ERROR)]);

        $token = $this->postJson('/api/auth/login', [
            'identifier' => 'testuser',
            'password' => self::PASSWORD,
        ])->assertOk()->json('token');

        foreach (['Under Offer', 'Paused', 'Sold', 'Rented', 'Active'] as $status) {
            $this->withToken($token)->patchJson('/api/properties/101/listing-status', [
                'listingStatus' => $status,
            ])->assertOk()->assertJsonPath('listingStatus', $status);
        }

        $saved = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true, 512, JSON_THROW_ON_ERROR);
        $ownerNotifications = array_values(array_filter(
            $saved['notifications'] ?? [],
            fn (array $item): bool => (int) ($item['userId'] ?? 0) === 42,
        ));
        $this->assertEqualsCanonicalizing([
            'PROPERTY_STATUS_UPDATED',
            'PROPERTY_STATUS_UPDATED',
            'PROPERTY_SOLD',
            'PROPERTY_RENTED',
            'PROPERTY_LIVE',
        ], array_column($ownerNotifications, 'type'));
        Http::assertSentCount(5);
    }

    public function test_admin_hiding_and_restoring_a_listing_notifies_its_owner(): void
    {
        Http::fake();
        $data = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true, 512, JSON_THROW_ON_ERROR);
        $data['notifications'] = [];
        $data['notificationEvents'] = [];
        $data['pushDevices'] = [[
            'userId' => 42,
            'pushToken' => 'ExpoPushToken[listing-owner-device]',
            'isActive' => true,
        ]];
        DB::table('app_data')->where('id', 1)->update(['data' => json_encode($data, JSON_THROW_ON_ERROR)]);
        $adminToken = $this->adminToken();

        $this->withToken($adminToken)->patchJson('/api/admin/properties/101/visibility', [
            'hidden' => true,
        ])->assertOk();
        $this->withToken($adminToken)->patchJson('/api/admin/properties/101/visibility', [
            'hidden' => false,
        ])->assertOk();

        $saved = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true, 512, JSON_THROW_ON_ERROR);
        $ownerNotifications = array_values(array_filter(
            $saved['notifications'] ?? [],
            fn (array $item): bool => (int) ($item['userId'] ?? 0) === 42,
        ));
        $this->assertEqualsCanonicalizing([
            'Your listing was hidden',
            'Your listing is visible again',
        ], array_column($ownerNotifications, 'title'));
        Http::assertSentCount(2);
    }

    public function test_owner_edit_that_returns_a_listing_to_review_notifies_owner(): void
    {
        Http::fake();
        $data = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true, 512, JSON_THROW_ON_ERROR);
        $data['notifications'] = [];
        $data['notificationEvents'] = [];
        $data['pushDevices'] = [[
            'userId' => 42,
            'pushToken' => 'ExpoPushToken[listing-owner-device]',
            'isActive' => true,
        ]];
        DB::table('app_data')->where('id', 1)->update(['data' => json_encode($data, JSON_THROW_ON_ERROR)]);
        $token = $this->postJson('/api/auth/login', [
            'identifier' => 'testuser',
            'password' => self::PASSWORD,
        ])->assertOk()->json('token');

        $this->withToken($token)->putJson('/api/properties/101', [
            'title' => 'Updated approved house',
        ])->assertOk()
            ->assertJsonPath('approvalStatus', 'Pending')
            ->assertJsonPath('listingStatus', 'Pending');

        $saved = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true, 512, JSON_THROW_ON_ERROR);
        $ownerNotifications = array_values(array_filter(
            $saved['notifications'] ?? [],
            fn (array $item): bool => (int) ($item['userId'] ?? 0) === 42,
        ));
        $this->assertCount(1, $ownerNotifications);
        $this->assertSame('PROPERTY_SUBMITTED', $ownerNotifications[0]['type']);
        $this->assertSame('properties', $ownerNotifications[0]['category']);
        Http::assertSentCount(1);
    }

    public function test_resubmitting_a_rejected_listing_notifies_its_owner(): void
    {
        Http::fake();
        $data = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true, 512, JSON_THROW_ON_ERROR);
        $data['properties'][0]['approvalStatus'] = 'Rejected';
        $data['properties'][0]['listingStatus'] = 'Rejected';
        $data['notifications'] = [];
        $data['notificationEvents'] = [];
        $data['pushDevices'] = [[
            'userId' => 42,
            'pushToken' => 'ExpoPushToken[listing-owner-device]',
            'isActive' => true,
        ]];
        DB::table('app_data')->where('id', 1)->update(['data' => json_encode($data, JSON_THROW_ON_ERROR)]);
        $token = $this->postJson('/api/auth/login', [
            'identifier' => 'testuser',
            'password' => self::PASSWORD,
        ])->assertOk()->json('token');

        $this->withToken($token)->patchJson('/api/properties/101/resubmit')
            ->assertOk()->assertJsonPath('property.approvalStatus', 'Pending');

        $saved = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true, 512, JSON_THROW_ON_ERROR);
        $ownerNotifications = array_values(array_filter(
            $saved['notifications'] ?? [],
            fn (array $item): bool => (int) ($item['userId'] ?? 0) === 42,
        ));
        $this->assertCount(1, $ownerNotifications);
        $this->assertSame('PROPERTY_SUBMITTED', $ownerNotifications[0]['type']);
        $this->assertSame('properties', $ownerNotifications[0]['category']);
        Http::assertSentCount(1);
    }

    public function test_property_owners_cannot_spoof_review_or_promotion_fields(): void
    {
        $token = $this->postJson('/api/auth/login', [
            'identifier' => 'user@example.test',
            'password' => self::PASSWORD,
        ])->assertOk()->json('token');

        $created = $this->withToken($token)->postJson('/api/properties', [
            'title' => 'New owner listing',
            'city' => 'Okara',
            'price' => 5000000,
            'sellerId' => 7,
            'agentId' => 7,
            'approvalStatus' => 'Active',
            'listingStatus' => 'Active',
            'featured' => true,
            'recommended' => true,
            'priority' => true,
            'adminHidden' => true,
            'isDemo' => true,
            'isProject' => true,
            'reviewHistory' => [['action' => 'forged']],
            'rejectionReason' => 'forged',
        ])->assertCreated()
            ->assertJsonPath('sellerId', 42)
            ->assertJsonPath('agentId', null)
            ->assertJsonPath('approvalStatus', 'Pending')
            ->assertJsonPath('listingStatus', 'Pending')
            ->assertJsonPath('featured', false)
            ->assertJsonPath('recommended', false)
            ->assertJsonPath('priority', false)
            ->assertJsonPath('adminHidden', false)
            ->assertJsonPath('isDemo', false)
            ->assertJsonPath('isProject', false)
            ->assertJsonPath('reviewHistory.0.action', 'submitted')
            ->assertJsonPath('rejectionReason', null);

        $this->withToken($token)->putJson('/api/properties/101', [
            'title' => 'Updated listing',
            'featured' => true,
            'recommended' => true,
            'adminHidden' => true,
            'approvalStatus' => 'Active',
            'listingStatus' => 'Active',
            'sellerId' => 7,
            'reviewHistory' => [['action' => 'forged']],
        ])->assertOk()
            ->assertJsonPath('sellerId', 42)
            ->assertJsonPath('approvalStatus', 'Pending')
            ->assertJsonPath('listingStatus', 'Pending')
            ->assertJsonPath('featured', false)
            ->assertJsonPath('recommended', false)
            ->assertJsonMissing(['action' => 'forged']);
    }

    public function test_admin_property_promotions_require_approved_active_listings_and_are_audited(): void
    {
        $adminToken = $this->adminToken();
        $userToken = $this->postJson('/api/auth/login', [
            'identifier' => 'user@example.test',
            'password' => self::PASSWORD,
        ])->assertOk()->json('token');

        $this->withToken($adminToken)->patchJson('/api/admin/properties/101/feature', ['featured' => true])
            ->assertOk()->assertJsonPath('property.featured', true);
        $this->withToken($adminToken)->patchJson('/api/admin/properties/101/recommend', ['recommended' => true])
            ->assertOk()->assertJsonPath('property.recommended', true);
        $this->getJson('/api/properties?featured=true')
            ->assertOk()->assertJsonCount(1)->assertJsonPath('0.id', 101);
        $this->getJson('/api/properties?recommended=true')
            ->assertOk()->assertJsonCount(1)->assertJsonPath('0.id', 101);
        $this->withToken($adminToken)->patchJson('/api/admin/properties/102/feature', ['featured' => true])
            ->assertStatus(409);
        $this->withToken($adminToken)->patchJson('/api/admin/properties/102/recommend', ['recommended' => true])
            ->assertStatus(409);
        $this->withToken($adminToken)->patchJson('/api/admin/properties/101/feature', [])
            ->assertUnprocessable();
        $this->withToken($userToken)->patchJson('/api/admin/properties/101/recommend', ['recommended' => true])
            ->assertForbidden();
        $this->withToken($adminToken)->patchJson('/api/admin/properties/101/feature', ['featured' => false])
            ->assertOk()->assertJsonPath('property.featured', false);

        $data = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true);
        $actions = array_column($data['auditLog'], 'action');
        $this->assertContains('featured_updated', $actions);
        $this->assertContains('recommended_updated', $actions);
    }

    public function test_admin_permission_can_review_properties_and_update_agent_visibility(): void
    {
        DB::table('app_data')->update(['data' => json_encode(array_replace(
            json_decode(DB::table('app_data')->where('id', 1)->value('data'), true),
            ['mobileAgents' => [['id' => 9, 'name' => 'Managed Agent', 'createdByAdmin' => true, 'status' => 'Pending', 'approvalStatus' => 'Pending', 'visible' => false]]],
        ), JSON_THROW_ON_ERROR)]);
        $token = $this->postJson('/api/auth/login', [
            'identifier' => 'testadmin',
            'password' => self::PASSWORD,
        ])->assertOk()->json('token');

        $this->withToken($token)->getJson('/api/admin/properties')->assertOk()->assertJsonCount(2);
        $this->withToken($token)->getJson('/api/admin/properties/101/review')
            ->assertOk()->assertJsonPath('property.id', 101)
            ->assertJsonPath('seller.email', 'user@example.test');
        $this->withToken($token)->patchJson('/api/properties/102/approve')
            ->assertOk()->assertJsonPath('property.approvalStatus', 'Active');
        $this->getJson('/api/properties')
            ->assertOk()
            ->assertJsonFragment(['id' => 102, 'approvalStatus' => 'Active', 'listingStatus' => 'Active']);
        $this->withToken($token)->patchJson('/api/properties/102/request-changes', ['reason' => 'Please add ownership documents.'])
            ->assertOk()->assertJsonPath('property.approvalStatus', 'Changes Requested')
            ->assertJsonPath('property.changeRequest', 'Please add ownership documents.');
        $this->withToken($token)->patchJson('/api/admin/mobile-agents/9', [
            'name' => 'Updated Agent', 'about' => 'Updated profile',
            'approvalStatus' => 'Approved', 'status' => 'Active', 'visible' => true,
        ])->assertOk()->assertJsonPath('agent.visible', true)
            ->assertJsonPath('agent.name', 'Updated Agent')
            ->assertJsonPath('agent.about', 'Updated profile');
        $this->withToken($token)->getJson('/api/mobile-agents')->assertJsonCount(1);
        $this->withToken($token)->patchJson('/api/admin/mobile-agents/9', [
            'status' => 'Suspended', 'visible' => false,
        ])->assertOk()->assertJsonPath('agent.status', 'Suspended')
            ->assertJsonPath('agent.visible', false);

        $this->withToken($token)->getJson('/api/mobile-agents')->assertJsonCount(0);
    }

    public function test_property_rejections_require_a_reason_and_bulk_review_returns_per_listing_results(): void
    {
        $token = $this->adminToken();
        $this->withToken($token)->patchJson('/api/properties/102/reject')
            ->assertUnprocessable();

        $this->withToken($token)->postJson('/api/admin/properties/bulk-review', [
            'ids' => [101, 102, 999],
            'action' => 'reject',
            'reason' => 'The submitted ownership details do not match.',
        ])->assertOk()
            ->assertJsonPath('summary.succeeded', 2)
            ->assertJsonPath('summary.failed', 1)
            ->assertJsonPath('results.0.property.approvalStatus', 'Rejected')
            ->assertJsonPath('results.2.success', false);

        $data = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true);
        $this->assertSame('The submitted ownership details do not match.', $data['properties'][0]['rejectionReason']);
    }

    public function test_admin_property_media_upload_update_and_cleanup_use_laravel_storage(): void
    {
        Storage::fake('public');
        $existingUrl = '/api/admin/property-media/old-photo.jpg';
        $data = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true);
        $data['properties'][0]['images'] = [$existingUrl];
        $data['properties'][0]['coverImage'] = $existingUrl;
        $data['properties'][1]['videoUrl'] = 'https://www.oglandmark.com/images/uploads/production-tour.mp4';
        DB::table('app_data')->where('id', 1)->update(['data' => json_encode($data, JSON_THROW_ON_ERROR)]);
        Storage::disk('public')->put('listing-media/old-photo.jpg', 'old photo');
        $token = $this->adminToken();
        $video = UploadedFile::fake()->createWithContent('property-tour.mp4', '0123456789');
        $video->mimeType('video/mp4');

        $upload = $this->call('POST', '/api/admin/properties/101/media', [
            '_method' => 'PATCH',
            'images' => json_encode([$existingUrl]),
            'videoUrl' => '',
        ], [], [
            'newImages' => [UploadedFile::fake()->image('new-photo.jpg')],
            'video' => $video,
        ], ['HTTP_ACCEPT' => 'application/json', 'HTTP_AUTHORIZATION' => 'Bearer '.$token])
            ->assertOk()
            ->assertJsonPath('success', true);
        $photoUrl = $upload->json('property.images.1');
        $videoUrl = $upload->json('property.videoUrl');
        $this->assertStringStartsWith('/api/admin/property-media/', $photoUrl);
        $this->assertStringStartsWith('/api/admin/property-media/', $videoUrl);
        $filename = basename(parse_url($photoUrl, PHP_URL_PATH));
        $videoFilename = basename(parse_url($videoUrl, PHP_URL_PATH));
        Storage::disk('public')->assertExists('listing-media/'.$filename);
        Storage::disk('public')->assertExists('listing-media/'.$videoFilename);
        Storage::disk('public')->assertExists('listing-media/old-photo.jpg');

        $this->getJson('/api-legacy/api/properties')
            ->assertOk()
            ->assertJsonPath('0.videoUrl', $videoUrl);
        $this->getJson('/api-legacy/api/properties/101')
            ->assertOk()
            ->assertJsonPath('videoUrl', $videoUrl);
        $this->withToken($token)->getJson('/api-legacy/api/admin/properties')
            ->assertOk()
            ->assertJsonPath('0.videoUrl', $videoUrl)
            ->assertJsonPath('1.videoUrl', 'https://www.oglandmark.com/images/uploads/production-tour.mp4');

        $this->get($videoUrl)
            ->assertOk()
            ->assertStreamedContent('0123456789');
        $this->get($videoUrl, ['Range' => 'bytes=0-3'])
            ->assertStatus(206)
            ->assertHeader('Accept-Ranges', 'bytes')
            ->assertHeader('Content-Range', 'bytes 0-3/10')
            ->assertHeader('Content-Length', '4')
            ->assertStreamedContent('0123');

        $this->withToken($token)->patchJson('/api/admin/properties/101/media', [
            'images' => [],
            'videoUrl' => null,
        ])->assertOk()->assertJsonPath('property.images', []);
        Storage::disk('public')->assertMissing('listing-media/'.$filename);
        Storage::disk('public')->assertMissing('listing-media/'.$videoFilename);
        Storage::disk('public')->assertMissing('listing-media/old-photo.jpg');
    }

    public function test_mobile_and_admin_upload_routes_store_authenticated_media_in_shared_storage(): void
    {
        Storage::fake('public');
        $token = $this->postJson('/api/auth/login', [
            'identifier' => 'user@example.test',
            'password' => self::PASSWORD,
        ])->assertOk()->json('token');
        $image = UploadedFile::fake()->image('agent-photo.jpg');

        $single = $this->call('POST', '/api/upload/single', [], [], ['image' => $image], [
            'HTTP_ACCEPT' => 'application/json',
            'HTTP_AUTHORIZATION' => 'Bearer '.$token,
        ])->assertOk()->assertJsonStructure(['url']);
        $singleUrl = $single->json('url');
        $this->assertStringStartsWith('/api/admin/property-media/', $singleUrl);
        Storage::disk('public')->assertExists('listing-media/'.basename(parse_url($singleUrl, PHP_URL_PATH)));
        $this->get($singleUrl)->assertOk();

        $legacy = $this->call('POST', '/api/upload', [], [], [
            'images' => [UploadedFile::fake()->image('legacy-photo.png')],
        ], [
            'HTTP_ACCEPT' => 'application/json',
            'HTTP_AUTHORIZATION' => 'Bearer '.$token,
        ])->assertOk()->assertJsonCount(1, 'urls');
        $this->assertStringStartsWith('/api/admin/property-media/', $legacy->json('urls.0'));

        $video = UploadedFile::fake()->createWithContent('property-tour.mp4', 'test-video');
        $video->mimeType('video/mp4');
        $videoResponse = $this->call('POST', '/api/upload/video', [], [], ['video' => $video], [
            'HTTP_ACCEPT' => 'application/json',
            'HTTP_AUTHORIZATION' => 'Bearer '.$token,
        ])->assertOk()->assertJsonStructure(['url']);
        $this->assertStringStartsWith('/api/admin/property-media/', $videoResponse->json('url'));
    }

    public function test_admin_can_upload_banner_media_then_save_both_banner_types(): void
    {
        config(['app.env' => 'local']);
        $this->app['env'] = 'local';
        Storage::fake('public');
        $token = $this->adminToken();

        $headers = [
            'HTTP_ACCEPT' => 'application/json',
            'HTTP_AUTHORIZATION' => 'Bearer '.$token,
        ];
        $this->withToken($token)->getJson('/api/admin/mobile/banners')->assertOk();
        $imageUpload = $this->call('POST', '/api/upload/single', [], [], [
            'image' => UploadedFile::fake()->image('banner.jpg'),
        ], $headers)->assertOk();
        $imageUrl = $imageUpload->json('url');
        $imageSave = $this->withToken($token)->postJson('/api/admin/mobile/banners', [
            'type' => 'image',
            'category' => 'homes',
            'title' => 'Uploaded image banner',
            'imageUrl' => $imageUrl,
            'active' => true,
            'order' => 1,
        ]);
        $imageBanner = $imageSave->assertCreated()->json('banner');

        $video = UploadedFile::fake()->createWithContent('banner.mp4', 'test-video');
        $video->mimeType('video/mp4');
        $videoUpload = $this->call('POST', '/api/upload/video', [], [], [
            'video' => $video,
        ], $headers)->assertOk();
        $videoUrl = $videoUpload->json('url');
        $videoBanner = $this->withToken($token)->postJson('/api/admin/mobile/banners', [
            'type' => 'video',
            'category' => 'homes',
            'title' => 'Uploaded video banner',
            'videoUrl' => $videoUrl,
            'active' => true,
            'order' => 2,
        ])->assertCreated()->json('banner');

        $this->assertSame($imageUrl, $imageBanner['imageUrl']);
        $this->assertSame($videoUrl, $videoBanner['videoUrl']);
        foreach ([$imageUrl, $videoUrl] as $url) {
            $this->assertStringStartsWith('/api/admin/property-media/', $url);
            Storage::disk('public')->assertExists('listing-media/'.basename(parse_url($url, PHP_URL_PATH)));
            $this->get($url)->assertOk();
        }
    }

    public function test_mobile_media_upload_requires_authentication_and_rejects_unsupported_files(): void
    {
        Storage::fake('public');
        $this->postJson('/api/upload/single')->assertUnauthorized();

        $token = $this->postJson('/api/auth/login', [
            'identifier' => 'user@example.test',
            'password' => self::PASSWORD,
        ])->assertOk()->json('token');
        $invalid = UploadedFile::fake()->create('script.txt', 2, 'text/plain');
        $this->call('POST', '/api/upload/single', [], [], ['image' => $invalid], [
            'HTTP_ACCEPT' => 'application/json',
            'HTTP_AUTHORIZATION' => 'Bearer '.$token,
        ])->assertUnprocessable();

        $oversizedByPhp = new UploadedFile('', 'banner.mp4', 'video/mp4', UPLOAD_ERR_INI_SIZE);
        $this->call('POST', '/api/upload/video', [], [], ['video' => $oversizedByPhp], [
            'HTTP_ACCEPT' => 'application/json',
            'HTTP_AUTHORIZATION' => 'Bearer '.$token,
        ])->assertUnprocessable()->assertJsonValidationErrors('video');
        Storage::disk('public')->assertDirectoryEmpty('listing-media');
    }

    public function test_local_website_auth_validation_is_cached_to_avoid_rate_limits(): void
    {
        $token = 'local-preview-bridge-cache-test-token';
        $cacheKey = 'og-local-auth-bridge:'.hash('sha256', $token);
        Cache::store('file')->forget($cacheKey);
        config(['app.env' => 'local']);
        $this->app['env'] = 'local';
        config(['services.og_landmark.website_auth_url' => 'http://127.0.0.1:25189/api/auth/me']);
        Http::fake([
            'http://127.0.0.1:25189/api/auth/me' => Http::response([
                'id' => 'local-admin',
                'name' => 'Local Admin',
                'email' => 'local-admin@example.test',
                'role' => 'Admin',
                'status' => 'Active',
                'permissions' => ['admin'],
            ]),
        ]);

        $this->withToken($token)->getJson('/api/auth/me')->assertOk();
        $this->withToken($token)->getJson('/api/admin/mobile/banners')->assertOk();

        Http::assertSentCount(1);
        Cache::store('file')->forget($cacheKey);
    }

    public function test_mobile_account_photos_are_saved_to_the_existing_user_record(): void
    {
        Storage::fake('public');
        $token = $this->postJson('/api/auth/login', [
            'identifier' => 'user@example.test',
            'password' => self::PASSWORD,
        ])->assertOk()->json('token');
        $uploaded = $this->call('POST', '/api/upload/single', [], [], [
            'image' => UploadedFile::fake()->image('profile.jpg'),
        ], [
            'HTTP_ACCEPT' => 'application/json',
            'HTTP_AUTHORIZATION' => 'Bearer '.$token,
        ])->assertOk()->json('url');

        $this->withToken($token)->putJson('/api/account/profile-photo', ['url' => $uploaded])->assertOk();
        $this->withToken($token)->putJson('/api/account/cover-photo', ['url' => $uploaded])->assertOk();
        $this->withToken($token)->getJson('/api/auth/me')
            ->assertOk()
            ->assertJsonPath('user.profilePhoto', $uploaded)
            ->assertJsonPath('user.avatarUrl', $uploaded)
            ->assertJsonPath('user.coverPhoto', $uploaded);
        $this->withToken($token)->putJson('/api/account/profile-photo', [
            'url' => 'https://untrusted.example/photo.jpg',
        ])->assertUnprocessable();
    }

    public function test_admin_listing_edits_update_the_public_property_record_without_changing_moderation(): void
    {
        $data = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true);
        $data['users'][] = [
            'id' => 43,
            'name' => 'Assigned Agent',
            'email' => 'agent@example.test',
            'role' => 'User',
            'status' => 'Active',
            'permissions' => ['agent'],
        ];
        $data['mobileAgents'][] = [
            'id' => 902, 'userId' => 43, 'name' => 'Assigned Agent',
            'city' => 'Depalpur', 'status' => 'Active', 'approvalStatus' => 'Approved', 'visible' => true,
        ];
        DB::table('app_data')->where('id', 1)->update(['data' => json_encode($data, JSON_THROW_ON_ERROR)]);
        $token = $this->adminToken();
        $payload = [
            'title' => 'Updated family home',
            'type' => 'House',
            'purpose' => 'Sale',
            'city' => 'Depalpur',
            'district' => 'Okara',
            'tehsil' => 'Depalpur',
            'locality' => 'Main Bazar',
            'society' => 'Garden Town',
            'address' => 'Street 5',
            'lat' => 30.67,
            'lng' => 73.65,
            'latitude' => 30.67,
            'longitude' => 73.65,
            'price' => 18500000,
            'area' => '10 Marla',
            'areaUnit' => 'Marla',
            'bedrooms' => 4,
            'bathrooms' => 3,
            'yearBuilt' => 2020,
            'furnishing' => 'Furnished',
            'availability' => 'Ready',
            'description' => 'Updated listing details',
            'amenities' => ['Parking', 'Gas'],
            'assignedAgent' => [
                'id' => '8',
                'userId' => '43',
                'city' => 'Depalpur',
                'name' => 'Assigned Agent',
                'phone' => '03001234567',
                'profileType' => 'mobile',
            ],
            // These client-supplied server-owned values must be ignored.
            'sellerId' => 999,
            'agentId' => 999,
            'approvalStatus' => 'Rejected',
            'listingStatus' => 'Paused',
        ];

        $this->withToken($token)->patchJson('/api-legacy/api/admin/properties/101', $payload)
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('property.title', 'Updated family home')
            ->assertJsonPath('property.city', 'Depalpur')
            ->assertJsonPath('property.assignedAgent.name', 'Assigned Agent')
            ->assertJsonPath('property.agentId', '43')
            ->assertJsonPath('property.approvalStatus', 'Active')
            ->assertJsonPath('property.listingStatus', 'Active');

        $this->getJson('/api/properties/101')
            ->assertOk()
            ->assertJsonPath('title', 'Updated family home')
            ->assertJsonPath('price', 18500000)
            ->assertJsonPath('amenities.0', 'Parking')
            ->assertJsonPath('locality', 'Main Bazar')
            ->assertJsonPath('assignedAgent.name', 'Assigned Agent');
        $this->getJson('/api-legacy/api/properties/101')
            ->assertOk()
            ->assertJsonPath('title', 'Updated family home')
            ->assertJsonPath('price', 18500000)
            ->assertJsonPath('description', 'Updated listing details');
        $this->getJson('/api/admin/properties/101/review')
            ->assertOk()
            ->assertJsonPath('property.approvalStatus', 'Active')
            ->assertJsonPath('property.sellerId', 42)
            ->assertJsonPath('property.reviewHistory.0.action', 'details_updated');

        $data = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true);
        $this->assertSame('details_updated', $data['auditLog'][0]['action']);
        $this->assertSame('properties', $data['auditLog'][0]['resource']);
    }

    public function test_admin_listing_edit_requires_admin_permission_and_valid_values(): void
    {
        $userToken = $this->postJson('/api/auth/login', [
            'identifier' => 'user@example.test',
            'password' => self::PASSWORD,
        ])->assertOk()->json('token');
        $this->withToken($userToken)->patchJson('/api/admin/properties/101', [
            'title' => 'Unauthorized edit',
            'city' => 'Okara',
            'amenities' => [],
            'assignedAgent' => null,
        ])->assertForbidden();

        $this->withToken($this->adminToken())->patchJson('/api/admin/properties/101', [
            'title' => 'Invalid coordinates',
            'city' => 'Okara',
            'lat' => 100,
            'lng' => 73,
            'amenities' => [],
            'assignedAgent' => null,
        ])->assertUnprocessable();
        $this->getJson('/api/properties/101')
            ->assertOk()
            ->assertJsonPath('title', 'Approved house');
    }

    public function test_admin_assignment_uses_only_active_linked_mobile_agent_profiles(): void
    {
        $data = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true);
        $data['users'][] = [
            'id' => 43, 'name' => 'Linked Agent', 'role' => 'User',
            'status' => 'Active', 'permissions' => ['agent'],
        ];
        $data['mobileAgents'][] = [
            'id' => 901, 'userId' => 43, 'name' => 'Linked Agent',
            'city' => 'Okara', 'status' => 'Active', 'approvalStatus' => 'Approved', 'visible' => true,
        ];
        DB::table('app_data')->where('id', 1)->update(['data' => json_encode($data, JSON_THROW_ON_ERROR)]);
        $token = $this->adminToken();

        $this->withToken($token)->patchJson('/api/admin/properties/101/agent', ['userId' => '43'])
            ->assertOk()
            ->assertJsonPath('property.agentId', '43')
            ->assertJsonPath('property.assignedAgent.name', 'Linked Agent')
            ->assertJsonPath('property.assignedAgent.city', 'Okara');
        $this->withToken($token)->patchJson('/api/admin/properties/101/agent', ['userId' => '42'])
            ->assertUnprocessable();
        $this->getJson('/api/properties/101')->assertOk()->assertJsonPath('agentId', '43');
    }

    public function test_admin_can_delete_a_local_listing_and_preserve_an_audit_record(): void
    {
        $token = $this->adminToken();
        $this->withToken($token)->deleteJson('/api/admin/properties/101')
            ->assertOk()
            ->assertJsonPath('deletedId', '101');
        $this->withToken($token)->getJson('/api/admin/properties')->assertOk()->assertJsonMissing(['id' => 101]);
        $this->getJson('/api/properties')->assertOk()->assertJsonMissing(['id' => 101]);

        $data = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true);
        $this->assertFalse(collect($data['properties'])->contains(fn ($property) => (string) $property['id'] === '101'));
        $this->assertContains('101', array_map('strval', $data['previewDeletedPropertyIds']));
        $this->assertSame('property_deleted', collect($data['auditLog'])->first()['action']);
    }

    public function test_admin_deleted_preview_property_does_not_return_after_mirror_sync(): void
    {
        config(['app.env' => 'local']);
        $this->app['env'] = 'local';
        Http::fake([
            'www.oglandmark.com/api/properties*' => Http::response([
                [
                    'id' => 101, 'title' => 'Approved house', 'city' => 'Okara',
                    'approvalStatus' => 'Active', 'listingStatus' => 'Active',
                ],
            ]),
        ]);

        $token = $this->adminToken();
        $this->withToken($token)->deleteJson('/api/admin/properties/101')->assertOk();

        $store = app(\App\Services\LegacyDataStore::class);
        $store->mutate(function (array &$data): void {
            $data['previewImportedPropertyIds'] = [];
            $data['previewPropertiesSyncedAt'] = now()->subMinutes(11)->toIso8601String();
        });
        app(\App\Services\PreviewPropertyMirror::class)->sync($store);

        $this->getJson('/api/properties')
            ->assertOk()
            ->assertJsonMissing(['id' => 101]);
    }

    public function test_local_mobile_property_feed_mirrors_public_listings_into_local_store(): void
    {
        config(['app.env' => 'local']);
        $this->app['env'] = 'local';
        Http::fake([
            'www.oglandmark.com/api/properties*' => Http::response([
                [
                    'id' => 551, 'title' => 'Preview mirror listing', 'city' => 'Okara',
                    'approvalStatus' => 'Active', 'listingStatus' => 'Active',
                    'images' => ['/storage/listing/photo.webp'],
                ],
            ]),
        ]);

        app(\App\Services\PreviewPropertyMirror::class)->sync(app(\App\Services\LegacyDataStore::class));

        $this->getJson('/api/properties')->assertOk()->assertJsonFragment([
            'id' => 551, 'title' => 'Preview mirror listing',
        ]);

        $data = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true);
        $mirrored = collect($data['properties'])->firstWhere('id', 551);
        $this->assertSame('https://www.oglandmark.com/storage/listing/photo.webp', $mirrored['images'][0]);
        $this->assertContains(551, $data['previewImportedPropertyIds']);
        Http::assertSent(fn (\Illuminate\Http\Client\Request $request): bool =>
            $request->method() === 'GET'
            && str_starts_with($request->url(), 'https://www.oglandmark.com/api/properties')
        );
    }

    public function test_admin_property_media_rejects_unsupported_uploads_without_changing_media(): void
    {
        Storage::fake('public');
        $token = $this->adminToken();

        $this->call('POST', '/api/admin/properties/101/media', [
            '_method' => 'PATCH',
            'images' => '[]',
        ], [], [
            'newImages' => [UploadedFile::fake()->create('script.txt', 2, 'text/plain')],
        ], ['HTTP_ACCEPT' => 'application/json', 'HTTP_AUTHORIZATION' => 'Bearer '.$token])->assertUnprocessable();

        $data = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true);
        $this->assertEmpty($data['properties'][0]['images'] ?? []);
        Storage::disk('public')->assertDirectoryEmpty('listing-media');
    }

    public function test_admin_can_create_and_delete_mobile_agent_profiles_without_deleting_linked_accounts(): void
    {
        DB::table('app_data')->update(['data' => json_encode(array_replace_recursive(
            json_decode(DB::table('app_data')->where('id', 1)->value('data'), true),
            ['users' => [[
                'id' => 42,
                'name' => 'Linked Agent',
                'email' => 'linked-agent@example.test',
                'role' => 'Agent',
                'status' => 'Active',
                'permissions' => [],
            ]]],
        ), JSON_THROW_ON_ERROR)]);
        $token = $this->postJson('/api/auth/login', [
            'identifier' => 'testadmin',
            'password' => self::PASSWORD,
        ])->assertOk()->json('token');

        $this->withToken($token)->postJson('/api/admin/mobile-agents', [
            'name' => 'Standalone Agent',
            'email' => '',
        ])->assertCreated()->assertJsonPath('agent.name', 'Standalone Agent')
            ->assertJsonPath('agent.email', null);

        $created = $this->withToken($token)->postJson('/api/admin/mobile-agents', [
            'name' => 'Linked Agent',
            'email' => 'LINKED-AGENT@example.test',
            'city' => 'Okara',
            'areas' => ['Okara'],
            'status' => 'Active',
            'approvalStatus' => 'Approved',
            'visible' => true,
            'sourcePreviewId' => 'live-preview-42',
        ])->assertCreated()
            ->assertJsonPath('success', true)
            ->assertJsonPath('agent.name', 'Linked Agent')
            ->assertJsonPath('agent.city', 'Okara')
            ->assertJsonPath('agent.sourcePreviewId', 'live-preview-42')
            ->assertJsonMissingPath('agent.authUserId');

        $agentId = $created->json('agent.id');
        $data = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true);
        $storedAgent = collect($data['mobileAgents'])->firstWhere('id', $agentId);
        $this->assertSame(42, $storedAgent['authUserId']);
        $this->withToken($token)->getJson('/api/mobile-agents')
            ->assertOk()->assertJsonMissingPath('0.sourcePreviewId');
        $this->withToken($token)->postJson('/api/admin/mobile-agents', [
            'name' => 'Duplicate snapshot',
            'sourcePreviewId' => 'live-preview-42',
        ])->assertCreated()->assertJsonPath('agent.id', $agentId)
            ->assertJsonPath('agent.name', 'Linked Agent');
        $data = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true);
        $this->assertSame(1, collect($data['mobileAgents'])->where('sourcePreviewId', 'live-preview-42')->count());

        $this->withToken($token)->deleteJson('/api/admin/mobile-agents/'.$agentId)
            ->assertOk()->assertJsonPath('success', true);
        $this->assertDatabaseHas('app_data', ['id' => 1]);
        $data = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true);
        $this->assertSame([], array_values(array_filter(
            $data['mobileAgents'],
            fn (array $agent): bool => (string) $agent['id'] === (string) $agentId,
        )));
        $this->assertSame(['live-preview-42'], $data['mobileAgentPreviewHiddenIds']);
        $this->assertSame(42, collect($data['users'])->firstWhere('id', 42)['id']);

        $this->withToken($token)->postJson('/api/admin/mobile-agent-preview-hidden', ['id' => 'live-preview-only'])
            ->assertOk()->assertJsonPath('success', true);
        $this->withToken($token)->getJson('/api/admin/mobile-agent-preview-hidden')
            ->assertOk()->assertExactJson(['live-preview-42', 'live-preview-only']);

        $this->withToken($token)->deleteJson('/api/admin/mobile-agents/'.$agentId)->assertNotFound();
    }

    public function test_mobile_agent_create_and_delete_still_require_admin_permissions(): void
    {
        $userToken = $this->postJson('/api/auth/login', [
            'identifier' => 'user@example.test',
            'password' => self::PASSWORD,
        ])->assertOk()->json('token');

        $this->withToken($userToken)->postJson('/api/admin/mobile-agents', ['name' => 'Unauthorized'])
            ->assertForbidden();
        $this->withToken($userToken)->deleteJson('/api/admin/mobile-agents/1')->assertForbidden();
        $this->withToken($userToken)->getJson('/api/admin/mobile-agent-preview-hidden')->assertForbidden();
        $this->withToken($userToken)->postJson('/api/admin/mobile-agent-preview-hidden', ['id' => 'live-1'])->assertForbidden();
        $this->postJson('/api/admin/mobile-agents', ['name' => 'Unauthenticated'])->assertForbidden();
    }

    public function test_local_admin_routes_validate_the_existing_website_session_and_permissions(): void
    {
        $this->app->detectEnvironment(fn () => 'local');
        config(['services.og_landmark.website_auth_url' => 'http://website.test/api/auth/me']);
        Http::fake([
            'http://website.test/api/auth/me' => Http::sequence()
                ->push(['user' => ['id' => 7, 'name' => 'Admin User', 'role' => 'Admin', 'permissions' => ['admin'], 'status' => 'Active']])
                ->push(['user' => ['id' => 42, 'name' => 'Test User', 'role' => 'User', 'permissions' => [], 'status' => 'Active']])
                ->push(['id' => 8, 'name' => 'Preview Admin', 'role' => 'User', 'permissions' => ['admin'], 'status' => 'Active']),
        ]);

        $this->withToken('existing-local-admin-session')->getJson('/api/admin/properties')->assertOk();
        $this->withToken('existing-local-user-session')->getJson('/api/admin/properties')->assertForbidden();
        $this->withToken('direct-express-admin-session')->getJson('/api/admin/users')->assertOk();
        Http::assertSentCount(3);
    }

    public function test_regular_users_cannot_open_admin_moderation_routes(): void
    {
        $token = $this->postJson('/api/auth/login', [
            'identifier' => 'testuser',
            'password' => self::PASSWORD,
        ])->assertOk()->json('token');
        $this->withToken($token)->getJson('/api/admin/properties')->assertForbidden();
    }

    public function test_admin_can_list_users_and_inspect_paginated_account_activity(): void
    {
        $token = $this->adminToken();

        $this->withToken($token)->getJson('/api/admin/users?role=user&limit=1')
            ->assertOk()
            ->assertJsonCount(1)
            ->assertJsonPath('0.id', 42)
            ->assertJsonMissingPath('0.password');

        $this->withToken($token)->getJson('/api/admin/users/42/activity?limit=1&page=1')
            ->assertOk()
            ->assertHeader('X-Total-Count', '1')
            ->assertJsonCount(1)
            ->assertJsonPath('0.resource', 'buyerRequests')
            ->assertJsonPath('0.id', 401);

        $this->withToken($token)->getJson('/api/admin/users/999/activity')
            ->assertNotFound()->assertJsonPath('error', 'User not found');
    }

    public function test_admin_dashboard_collections_are_available_and_public_banners_hide_inactive_records(): void
    {
        $token = $this->adminToken();

        $this->withToken($token)->getJson('/api/admin/city-agents')
            ->assertOk()
            ->assertJsonPath('0.id', 501)
            ->assertJsonMissingPath('0.password');
        $this->withToken($token)->getJson('/api/admin/developer-projects')
            ->assertOk()
            ->assertJsonPath('0.name', 'Test Project');
        $this->withToken($token)->getJson('/api/admin/mobile/banners')
            ->assertOk()
            ->assertJsonCount(2)
            ->assertJsonPath('0.title', 'First');

        $this->getJson('/api/mobile/banners')
            ->assertOk()
            ->assertJsonCount(1)
            ->assertJsonPath('0.title', 'Later');

        $created = $this->withToken($token)->postJson('/api/admin/mobile/banners', [
            'type' => 'image',
            'category' => 'homes',
            'title' => 'Admin home banner',
            'imageUrl' => '/api/admin/property-media/home-banner.jpg',
            'active' => true,
            'order' => 3,
            'startDate' => '2026-01-01',
            'endDate' => '2026-12-31',
        ])->assertCreated()->assertJsonPath('banner.id', 703)->assertJsonPath('banner.type', 'image');

        $updated = $this->withToken($token)->putJson('/api/admin/mobile/banners/703', [
            'type' => 'video',
            'category' => 'homes',
            'title' => 'Admin video banner',
            'videoUrl' => '/api/admin/property-media/home-banner.mp4',
            'active' => true,
            'order' => null,
        ])->assertOk()->assertJsonPath('banner.type', 'video')->assertJsonPath('banner.imageUrl', null);
        $this->assertSame(3, $updated->json('banner.order'));

        $this->getJson('/api/mobile/banners')->assertOk()->assertJsonFragment(['title' => 'Admin video banner']);
        $this->withToken($token)->deleteJson('/api/admin/mobile/banners/703')->assertOk();
        $this->withToken($token)->getJson('/api/mobile/banners/all')->assertJsonMissing(['id' => 703]);
        $created = $this->withToken($token)->postJson('/api/admin/mobile/banners', [
            'type' => 'video', 'category' => 'homes', 'title' => 'Missing media',
        ])->assertUnprocessable();

        $this->withToken('invalid-session')->getJson('/api/admin/city-agents')->assertUnauthorized();
    }

    public function test_local_admin_can_manage_the_bundled_home_banners_without_touching_live_data(): void
    {
        config(['app.env' => 'local']);
        $this->app['env'] = 'local';
        $token = $this->adminToken();

        $this->withToken($token)->getJson('/api/mobile/banners/all')
            ->assertOk()->assertJsonCount(7)
            ->assertJsonPath('0.sourcePreviewId', 'bundled:homes')
            ->assertJsonPath('0.isPreviewOnly', true);

        $created = $this->withToken($token)->postJson('/api/admin/mobile/banners', [
            'type' => 'video',
            'category' => 'homes',
            'title' => 'Local homes video',
            'videoUrl' => '/api/admin/property-media/local-homes.mp4',
            'sourcePreviewId' => 'bundled:homes',
            'active' => true,
            'order' => null,
        ])->assertCreated();
        $this->assertSame(2, $created->json('banner.order'));

        $this->withToken($token)->getJson('/api/mobile/banners/all')
            ->assertOk()->assertJsonCount(7)
            ->assertJsonFragment(['title' => 'Local homes video', 'isPreviewOnly' => false]);
        $this->getJson('/api/mobile/banners')
            ->assertOk()->assertJsonFragment(['title' => 'Local homes video'])
            ->assertJsonMissingPath('0.sourcePreviewId');

        $localId = $created->json('banner.id');
        $this->withToken($token)->deleteJson('/api/admin/mobile/banners/'.$localId)->assertOk();
        $this->withToken($token)->getJson('/api/mobile/banners/all')
            ->assertOk()->assertJsonCount(6)
            ->assertJsonMissing(['sourcePreviewId' => 'bundled:homes']);
        $this->getJson('/api/mobile/banners')->assertJsonMissing(['title' => 'Local homes video']);
    }

    public function test_admin_can_update_validated_staff_permissions_with_audit_history(): void
    {
        $token = $this->adminToken();

        $this->withToken($token)->patchJson('/api/admin/users/42/permissions', [
            'permissions' => ['developer', 'agent'],
        ])->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('user.id', 42)
            ->assertJsonPath('user.permissions', ['agent', 'developer'])
            ->assertJsonMissingPath('user.password');

        $this->withToken($token)->patchJson('/api/admin/users/42/permissions', [
            'permissions' => ['superuser'],
        ])->assertUnprocessable();
        $this->withToken($token)->patchJson('/api/admin/users/42/permissions', [
            'permissions' => ['admin', 'admin'],
        ])->assertUnprocessable();
        $this->withToken($token)->patchJson('/api/admin/users/7/permissions', [
            'permissions' => [],
        ])->assertUnprocessable();

        $data = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true);
        $this->assertSame('user_permissions_updated', $data['auditLog'][0]['action']);
        $this->assertSame('42', $data['auditLog'][0]['recordId']);
        $this->assertSame(['agent', 'developer'], $data['auditLog'][0]['detail']['toPermissions']);
    }

    public function test_admin_can_update_role_without_removing_own_admin_access(): void
    {
        $token = $this->adminToken();
        $this->withToken($token)->patchJson('/api/admin/users/42/role', ['role' => 'Agent'])
            ->assertOk()
            ->assertJsonPath('user.role', 'Agent')
            ->assertJsonPath('user.permissions', ['agent']);
        $this->withToken($token)->patchJson('/api/admin/users/42/role', ['role' => 'Root'])
            ->assertUnprocessable();
        $this->withToken($token)->patchJson('/api/admin/users/7/role', ['role' => 'User'])
            ->assertUnprocessable();
    }

    public function test_admin_can_edit_and_delete_users_with_audit_history(): void
    {
        $token = $this->adminToken();
        $this->withToken($token)->putJson('/api/admin/users/42', [
            'name' => 'Updated User',
            'email' => 'updated@example.test',
            'status' => 'Suspended',
            'role' => 'Developer',
        ])->assertOk()
            ->assertJsonPath('id', 42)
            ->assertJsonPath('name', 'Updated User')
            ->assertJsonPath('role', 'Developer')
            ->assertJsonPath('permissions', ['developer'])
            ->assertJsonPath('status', 'Suspended')
            ->assertJsonMissingPath('password');
        $this->withToken($token)->putJson('/api/admin/users/42', ['role' => 'Root'])
            ->assertUnprocessable();

        $this->withToken($token)->deleteJson('/api/admin/users/42')
            ->assertOk()->assertJsonPath('success', true);
        $this->withToken($token)->getJson('/api/admin/users/42/activity')->assertNotFound();

        $data = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true);
        $this->assertSame(['user_deleted', 'user_updated'], array_column($data['auditLog'], 'action'));
        $this->assertSame('42', $data['auditLog'][0]['recordId']);
    }

    public function test_admin_account_status_changes_create_a_mandatory_push_for_the_affected_user(): void
    {
        Http::fake();
        $data = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true, 512, JSON_THROW_ON_ERROR);
        $data['pushDevices'] = [[
            'userId' => 42,
            'deviceId' => 'account-status-device',
            'pushToken' => 'ExpoPushToken[account-status-device]',
            'isActive' => true,
        ]];
        $data['notificationPreferences']['42'] = [
            'account' => false,
            'frequency' => 'weekly',
        ];
        DB::table('app_data')->where('id', 1)->update(['data' => json_encode($data, JSON_THROW_ON_ERROR)]);

        $token = $this->adminToken();
        $this->withToken($token)->putJson('/api/admin/users/42', ['status' => 'Inactive'])
            ->assertOk()->assertJsonPath('status', 'Inactive');

        Http::assertSentCount(1);
        Http::assertSent(fn ($request): bool =>
            $request->url() === 'https://exp.host/--/api/v2/push/send'
            && ($request->data()['to'] ?? null) === 'ExpoPushToken[account-status-device]'
            && ($request->data()['data']['type'] ?? null) === 'ACCOUNT_STATUS_UPDATED'
        );

        $saved = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true, 512, JSON_THROW_ON_ERROR);
        $statusNotifications = array_values(array_filter(
            $saved['notifications'] ?? [],
            fn (array $item): bool => ($item['type'] ?? null) === 'ACCOUNT_STATUS_UPDATED',
        ));
        $this->assertCount(1, $statusNotifications);
        $this->assertSame(42, (int) ($statusNotifications[0]['recipientUserId'] ?? 0));
        $this->assertSame('Inactive', $statusNotifications[0]['metadata']['toStatus'] ?? null);

        $this->withToken($token)->putJson('/api/admin/users/42', ['status' => 'Inactive'])
            ->assertOk()->assertJsonPath('status', 'Inactive');
        Http::assertSentCount(1);
    }

    public function test_admin_can_review_reports_and_mutations_are_audited(): void
    {
        $token = $this->adminToken();
        $this->withToken($token)->getJson('/api/admin/reports?status=Pending')
            ->assertOk()->assertJsonCount(1)->assertJsonPath('0.id', 301);
        $this->withToken($token)->getJson('/api/admin/reports')
            ->assertOk()->assertJsonPath('0.id', 302);

        $this->withToken($token)->patchJson('/api/admin/reports/301', [
            'status' => 'Resolved',
            'adminNote' => 'Confirmed and resolved.',
        ])->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('report.status', 'Resolved')
            ->assertJsonPath('report.adminNote', 'Confirmed and resolved.')
            ->assertJsonStructure(['report' => ['resolvedAt']]);

        $this->withToken($token)->patchJson('/api/admin/reports/301', ['status' => 'Closed'])
            ->assertUnprocessable();
        $this->withToken($token)->patchJson('/api/admin/reports/999', ['status' => 'Resolved'])
            ->assertNotFound()->assertJsonPath('error', 'Report not found');

        $data = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true);
        $this->assertSame('report_updated', $data['auditLog'][0]['action']);
        $this->assertSame('reports', $data['auditLog'][0]['resource']);
        $this->assertSame('301', $data['auditLog'][0]['recordId']);
    }

    public function test_regular_users_cannot_access_user_or_report_moderation(): void
    {
        $token = $this->postJson('/api/auth/login', [
            'identifier' => 'testuser',
            'password' => self::PASSWORD,
        ])->assertOk()->json('token');

        $this->withToken($token)->getJson('/api/admin/users')->assertForbidden();
        $this->withToken($token)->getJson('/api/admin/reports')->assertForbidden();
        $this->withToken($token)->patchJson('/api/admin/users/42/permissions', ['permissions' => ['admin']])->assertForbidden();
        $this->withToken($token)->patchJson('/api/admin/reports/301', ['status' => 'Resolved'])->assertForbidden();
    }

    public function test_user_dashboard_profile_saved_compare_alerts_notifications_and_messages_are_account_scoped(): void
    {
        $data = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true);
        $data['savedProperties'] = ['42' => [101], '7' => [101]];
        $data['notifications'] = [
            [
                'id' => 801, 'userId' => 42, 'type' => 'PROPERTY_SUBMITTED',
                'category' => 'account', 'message' => 'Your listing was submitted.', 'read' => false,
            ],
            [
                'id' => 803, 'userId' => 42, 'type' => 'WELCOME',
                'category' => 'account', 'message' => 'Welcome.', 'read' => false,
            ],
            ['id' => 802, 'userId' => 7, 'message' => 'Private to another account.', 'read' => false],
        ];
        $data['conversations'] = [[
            'id' => 901, 'participants' => [42, 7], 'propertyTitle' => 'Approved house',
            'messages' => [['id' => 902, 'senderId' => 7, 'text' => 'Hello', 'createdAt' => now()->toIso8601String()]],
        ]];
        $data['savedSearches'] = [];
        $data['notificationPreferences'] = [];
        $data['visitHistory'] = [['id' => 903, 'userId' => 42], ['id' => 904, 'userId' => 7]];
        DB::table('app_data')->where('id', 1)->update(['data' => json_encode($data)]);

        $token = $this->postJson('/api/auth/login', [
            'identifier' => 'testuser', 'password' => self::PASSWORD,
        ])->assertOk()->json('token');

        $this->withToken($token)->getJson('/api/account')->assertOk()
            ->assertJsonPath('id', 42)->assertJsonMissingPath('password');
        $this->withToken($token)->putJson('/api/account', [
            'name' => 'Updated Buyer', 'phone' => '03000000000', 'city' => 'Okara',
        ])->assertOk()->assertJsonPath('name', 'Updated Buyer');

        $this->withToken($token)->getJson('/api/saved/42')->assertOk()->assertExactJson([101]);
        $this->withToken($token)->getJson('/api/saved/7')->assertForbidden();
        $this->withToken($token)->postJson('/api/saved/42/101')->assertOk()->assertJsonPath('saved', false);
        $this->withToken($token)->putJson('/api/comparison', ['propertyIds' => [101, 102]])
            ->assertOk()->assertExactJson([101, 102]);
        $this->withToken($token)->getJson('/api/comparison')->assertOk()->assertExactJson([101, 102]);

        $alert = $this->withToken($token)->postJson('/api/saved-searches', [
            'label' => 'Okara houses', 'query' => 'house', 'filters' => ['city' => 'Okara'],
        ])->assertCreated()->assertJsonPath('userId', 42)->json();
        $this->withToken($token)->getJson('/api/saved-searches')->assertOk()->assertJsonCount(1);
        $this->withToken($token)->deleteJson('/api/saved-searches/'.$alert['id'])->assertNoContent();

        $this->withToken($token)->getJson('/api/notifications')
            ->assertOk()->assertJsonCount(2)
            ->assertJsonFragment(['id' => 801, 'category' => 'properties'])
            ->assertJsonFragment(['id' => 803, 'category' => 'account']);
        $this->withToken($token)->getJson('/api/notifications?page=1&limit=10&category=all')
            ->assertOk()
            ->assertJsonPath('page', 1)
            ->assertJsonPath('limit', 10)
            ->assertJsonPath('total', 2)
            ->assertJsonPath('unreadCount', 2)
            ->assertJsonFragment(['id' => 801, 'category' => 'properties'])
            ->assertJsonFragment(['id' => 803, 'category' => 'account']);
        $this->withToken($token)->getJson('/api/notifications?page=1&limit=10&category=properties')
            ->assertOk()->assertJsonPath('total', 1)
            ->assertJsonPath('items.0.category', 'properties')
            ->assertJsonPath('items.0.id', 801);
        $this->withToken($token)->getJson('/api/notifications?page=1&limit=10&category=account')
            ->assertOk()->assertJsonPath('total', 1)
            ->assertJsonPath('items.0.category', 'account')
            ->assertJsonPath('items.0.id', 803);
        $this->withToken($token)->getJson('/api/notifications?page=1&limit=10&category=messages')
            ->assertOk()->assertJsonPath('items', []);
        $this->withToken($token)->patchJson('/api/notifications/mark-all-read', ['category' => 'properties'])
            ->assertOk()->assertJsonPath('updated', 1);
        $categoryReadState = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true);
        $this->assertTrue(collect($categoryReadState['notifications'])->firstWhere('id', 801)['read']);
        $this->assertFalse(collect($categoryReadState['notifications'])->firstWhere('id', 803)['read']);
        $this->withToken($token)->getJson('/api/notifications/unread-count')->assertOk()
            ->assertJsonPath('unreadCount', 1);
        $this->withToken($token)->patchJson('/api/notifications/801/read')->assertOk()->assertJsonPath('read', true);
        $this->withToken($token)->getJson('/api/notifications/unread-count')->assertOk()
            ->assertJsonPath('unreadCount', 1);
        $this->withToken($token)->patchJson('/api/notifications/mark-all-read', ['category' => 'all'])
            ->assertOk()->assertJsonPath('success', true);
        $this->withToken($token)->getJson('/api/notifications/unread-count')->assertOk()
            ->assertJsonPath('unreadCount', 0);
        $this->withToken($token)->deleteJson('/api/notifications/801')->assertNoContent();
        $this->withToken($token)->deleteJson('/api/notifications/803')->assertNoContent();
        $this->withToken($token)->getJson('/api/notifications')->assertOk()->assertJsonCount(0);
        $savedAfterDelete = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true);
        $this->assertNotEmpty(array_filter(
            $savedAfterDelete['notifications'],
            fn (array $item): bool => (int) ($item['userId'] ?? 0) === 7 && empty($item['userDeletedAt']),
        ));
        $this->withToken($token)->getJson('/api/conversations')->assertOk()->assertJsonCount(1);
        $this->withToken($token)->getJson('/api/conversations/901/messages')->assertOk()->assertJsonCount(1);
        $this->withToken($token)->postJson('/api/conversations/901/messages', [
            'senderId' => 7, 'text' => 'Reply from the signed-in buyer',
        ])->assertCreated()->assertJsonPath('senderId', 42);

        $this->withToken($token)->getJson('/api/visit-history')->assertOk()->assertJsonCount(1);
        $this->withToken($token)->putJson('/api/notification-preferences', [
            'properties' => false, 'messages' => false, 'visits' => false, 'frequency' => 'weekly',
        ])->assertOk()->assertJsonPath('properties', false)->assertJsonPath('messages', false)
            ->assertJsonPath('visits', false)->assertJsonPath('frequency', 'weekly');

        $this->withToken($token)->postJson('/api/appointments', [
            'propertyId' => 101, 'date' => now()->addDays(2)->toDateString(),
            'time' => '10:30', 'type' => 'Site Visit',
        ])->assertCreated()->assertJsonPath('buyerId', 42);

        $this->withToken($token)->postJson('/api/appointments', [
            'propertyId' => 101, 'date' => now()->addDays(2)->toDateString(),
            'time' => '10:30 AM', 'type' => 'Site Visit',
        ])->assertUnprocessable()->assertJsonValidationErrors('time');

        $this->withToken($token)->postJson('/api/inquiries', [
            'propertyId' => 101,
            'clientName' => 'Test Buyer',
            'email' => 'buyer@example.test',
            'phone' => '03001234567',
            'message' => 'Please share the available viewing times.',
            'buyerId' => 7,
            'sellerId' => 7,
        ])->assertCreated()
            ->assertJsonPath('buyerId', 42)
            ->assertJsonPath('sellerId', 42)
            ->assertJsonPath('status', 'Pending');
    }

    public function test_visit_requests_direct_messages_and_admin_broadcasts_create_scoped_pushes(): void
    {
        Http::fake();
        $data = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true, 512, JSON_THROW_ON_ERROR);
        $data['properties'][0]['sellerId'] = 7;
        $data['conversations'] = [[
            'id' => 901,
            'participants' => [42, 7],
            'propertyTitle' => 'Approved house',
            'messages' => [],
        ]];
        DB::table('app_data')->where('id', 1)->update(['data' => json_encode($data, JSON_THROW_ON_ERROR)]);

        $adminToken = $this->adminToken();
        $this->withToken($adminToken)->patchJson('/api/users/7/push-token', [
            'pushToken' => 'ExpoPushToken[admin-device]',
            'deviceId' => 'admin-test-device',
            'platform' => 'android',
            'appVersion' => '1.0.0',
        ])->assertOk()->assertJsonPath('active', true);

        $userToken = $this->postJson('/api/auth/login', [
            'identifier' => 'testuser',
            'password' => self::PASSWORD,
        ])->assertOk()->json('token');

        $this->withToken($userToken)->postJson('/api/appointments', [
            'propertyId' => 101,
            'date' => now()->addDays(2)->toDateString(),
            'time' => '10:30',
            'type' => 'Site Visit',
        ])->assertCreated();

        $this->withToken($userToken)->postJson('/api/conversations/901/messages', [
            'text' => 'Can I confirm the viewing time?',
        ])->assertCreated()->assertJsonPath('senderId', 42);

        $this->withToken($adminToken)->postJson('/api/mobile/push', [
            'title' => 'Office update',
            'body' => 'The support team has shared an update.',
        ])->assertOk()->assertJsonPath('success', true);

        Http::assertSentCount(3);
        Http::assertSent(fn ($request): bool =>
            $request->url() === 'https://exp.host/--/api/v2/push/send'
            && ($request->data()['data']['category'] ?? null) === 'visits'
        );
        Http::assertSent(fn ($request): bool =>
            $request->url() === 'https://exp.host/--/api/v2/push/send'
            && ($request->data()['data']['category'] ?? null) === 'messages'
        );

        $saved = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true, 512, JSON_THROW_ON_ERROR);
        $adminNotifications = array_values(array_filter(
            $saved['notifications'] ?? [],
            fn (array $item): bool => (int) ($item['userId'] ?? 0) === 7,
        ));
        $this->assertContains('VISIT_REQUESTED', array_column($adminNotifications, 'type'));
        $this->assertContains('NEW_MESSAGE', array_column($adminNotifications, 'type'));
        $this->assertContains('ADMIN_MESSAGE', array_column($adminNotifications, 'type'));
    }

    public function test_official_favourite_and_visit_reminders_dispatch_once_with_exact_copy(): void
    {
        Http::fake();
        $data = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true, 512, JSON_THROW_ON_ERROR);
        foreach ($data['properties'] as &$property) {
            if ((int) ($property['id'] ?? 0) === 101) {
                $property['approvalStatus'] = 'Active';
                $property['listingStatus'] = 'Active';
                $property['sellerId'] = 7;
                break;
            }
        }
        unset($property);
        $data['notificationPreferences'] = [];
        $data['notifications'] = [];
        $data['notificationEvents'] = [];
        $data['pushDevices'] = [
            ['userId' => 42, 'pushToken' => 'ExpoPushToken[favourite-device]', 'isActive' => true],
            ['userId' => 7, 'pushToken' => 'ExpoPushToken[seller-device]', 'isActive' => true],
        ];
        $data['savedProperties'] = ['42' => []];
        $data['savedPropertyAt'] = [];
        DB::table('app_data')->where('id', 1)->update(['data' => json_encode($data, JSON_THROW_ON_ERROR)]);

        $userToken = $this->postJson('/api/auth/login', [
            'identifier' => 'testuser',
            'password' => self::PASSWORD,
        ])->assertOk()->json('token');
        $this->withToken($userToken)->postJson('/api/saved/42/101')
            ->assertOk()->assertJsonPath('saved', true);

        $data = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true, 512, JSON_THROW_ON_ERROR);
        $data['savedPropertyAt']['42']['101'] = now()->subHours(25)->toIso8601String();
        $data['appointments'] = [[
            'id' => 901,
            'propertyId' => 101,
            'buyerId' => 42,
            'sellerId' => 7,
            'status' => 'Upcoming',
            'date' => now()->addHours(23)->format('Y-m-d'),
            'time' => now()->addHours(23)->format('H:i'),
            'updatedAt' => now()->toIso8601String(),
        ]];
        DB::table('app_data')->where('id', 1)->update(['data' => json_encode($data, JSON_THROW_ON_ERROR)]);

        $reminders = app(\App\Services\ScheduledPushReminderService::class);
        $this->assertSame(2, $reminders->dispatchDue());
        $this->assertSame(0, $reminders->dispatchDue());

        $saved = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true, 512, JSON_THROW_ON_ERROR);
        $userNotifications = array_values(array_filter(
            $saved['notifications'] ?? [],
            fn (array $item): bool => (int) ($item['userId'] ?? 0) === 42,
        ));
        $this->assertContains('PROPERTY_ADDED_TO_FAVOURITES', array_column($userNotifications, 'type'));
        $this->assertContains('SAVED_PROPERTY_REMINDER', array_column($userNotifications, 'type'));
        $this->assertSame(
            'Saved to Your Favourites!',
            collect($userNotifications)->firstWhere('type', 'PROPERTY_ADDED_TO_FAVOURITES')['title'],
        );
        $this->assertSame(
            'Your Saved Property Awaits!',
            collect($userNotifications)->firstWhere('type', 'SAVED_PROPERTY_REMINDER')['title'],
        );
        Http::assertSentCount(3);
    }

    public function test_daily_and_weekly_notification_digests_send_at_nine_pakistan_time_and_retry_failures(): void
    {
        Carbon::setTestNow(Carbon::parse('2026-06-01 03:59:00', 'UTC'));
        Http::fakeSequence()
            ->push(['data' => ['status' => 'ok']], 200)
            ->push(['data' => [['status' => 'error', 'message' => 'temporary failure']]], 200)
            ->push(['data' => ['status' => 'ok']], 200);

        $data = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true, 512, JSON_THROW_ON_ERROR);
        $data['notificationPreferences'] = [
            '42' => ['frequency' => 'daily', 'properties' => true, 'messages' => false],
            '7' => ['frequency' => 'weekly', 'projects' => true],
        ];
        $data['pushDevices'] = [
            ['userId' => 42, 'pushToken' => 'ExpoPushToken[daily-digest]', 'isActive' => true],
            ['userId' => 7, 'pushToken' => 'ExpoPushToken[weekly-digest]', 'isActive' => true],
        ];
        $data['notifications'] = [
            [
                'id' => 1101, 'userId' => 42, 'category' => 'properties', 'deliveryFrequency' => 'daily',
                'title' => 'New property', 'createdAt' => '2026-06-01T03:00:00+00:00',
                'isRead' => false, 'userDeletedAt' => null,
            ],
            [
                'id' => 1102, 'userId' => 7, 'category' => 'projects', 'deliveryFrequency' => 'weekly',
                'title' => 'Project update', 'createdAt' => '2026-05-25T04:30:00+00:00',
                'isRead' => false, 'userDeletedAt' => null,
            ],
            [
                'id' => 1103, 'userId' => 42, 'category' => 'messages', 'deliveryFrequency' => 'daily',
                'title' => 'Message update', 'createdAt' => '2026-06-01T03:00:00+00:00',
                'isRead' => false, 'userDeletedAt' => null,
            ],
        ];
        DB::table('app_data')->where('id', 1)->update(['data' => json_encode($data, JSON_THROW_ON_ERROR)]);

        $digests = app(\App\Services\ScheduledNotificationDigestService::class);
        $this->assertSame(0, $digests->dispatchDue());
        Carbon::setTestNow(Carbon::parse('2026-06-01 04:00:00', 'UTC'));
        $this->assertSame(1, $digests->dispatchDue());
        $savedAfterFirstRun = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true, 512, JSON_THROW_ON_ERROR);
        $this->assertNotEmpty($savedAfterFirstRun['notifications'][0]['pushDigestSentAt'] ?? null);
        $this->assertArrayNotHasKey('pushDigestSentAt', $savedAfterFirstRun['notifications'][1]);

        $this->assertSame(1, $digests->dispatchDue());
        $this->assertSame(0, $digests->dispatchDue());
        Http::assertSentCount(3);
        Http::assertSent(fn ($request): bool =>
            ($request->data()['title'] ?? null) === 'Your daily OG Landmark update'
            && ($request->data()['body'] ?? null) === '1 new notification is waiting in your inbox. Open OG Landmark to review it.'
            && ($request->data()['data']['deepLink'] ?? null) === '/notifications'
            && ($request->data()['to'] ?? null) === 'ExpoPushToken[daily-digest]'
        );
        Http::assertSent(fn ($request): bool =>
            ($request->data()['title'] ?? null) === 'Your weekly OG Landmark update'
            && ($request->data()['data']['deepLink'] ?? null) === '/notifications'
            && ($request->data()['to'] ?? null) === 'ExpoPushToken[weekly-digest]'
        );

        $savedAfterRetry = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true, 512, JSON_THROW_ON_ERROR);
        $this->assertNotEmpty($savedAfterRetry['notifications'][1]['pushDigestSentAt'] ?? null);
        Carbon::setTestNow();
    }

    public function test_seller_can_confirm_or_reschedule_a_visit_and_buyer_receives_the_official_copy(): void
    {
        Http::fake();
        $data = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true, 512, JSON_THROW_ON_ERROR);
        $data['notificationPreferences'] = [];
        $data['pushDevices'] = [
            ['userId' => 42, 'pushToken' => 'ExpoPushToken[buyer-device]', 'isActive' => true],
        ];
        $data['appointments'] = [[
            'id' => 901, 'propertyId' => 101, 'buyerId' => 42, 'sellerId' => 7,
            'date' => now()->addDays(2)->toDateString(), 'time' => '10:30', 'status' => 'Upcoming',
        ]];
        DB::table('app_data')->where('id', 1)->update(['data' => json_encode($data, JSON_THROW_ON_ERROR)]);

        $adminToken = $this->adminToken();
        $this->withToken($adminToken)->patchJson('/api/appointments/901/status', ['status' => 'Confirmed'])
            ->assertOk()->assertJsonPath('status', 'Confirmed');
        $this->withToken($adminToken)->patchJson('/api/appointments/901/status', [
            'status' => 'Rescheduled',
            'date' => now()->addDays(3)->toDateString(),
            'time' => '11:45',
        ])->assertOk()->assertJsonPath('status', 'Rescheduled')->assertJsonPath('time', '11:45');

        $saved = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true, 512, JSON_THROW_ON_ERROR);
        $buyerNotifications = array_values(array_filter(
            $saved['notifications'] ?? [],
            fn (array $item): bool => (int) ($item['userId'] ?? 0) === 42,
        ));
        $this->assertContains('PROPERTY_VISIT_CONFIRMED', array_column($buyerNotifications, 'type'));
        $this->assertContains('PROPERTY_VISIT_RESCHEDULED', array_column($buyerNotifications, 'type'));
        Http::assertSentCount(2);
    }

    public function test_saved_users_receive_price_offer_and_availability_updates(): void
    {
        Http::fake();
        $data = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true, 512, JSON_THROW_ON_ERROR);
        foreach ($data['properties'] as &$property) {
            if ((int) ($property['id'] ?? 0) === 101) {
                $property['approvalStatus'] = 'Active';
                $property['listingStatus'] = 'Active';
                $property['sellerId'] = 7;
                $property['price'] = 20000000;
                break;
            }
        }
        unset($property);
        $data['savedProperties'] = ['42' => [101]];
        $data['notificationPreferences'] = [];
        $data['notifications'] = [];
        $data['notificationEvents'] = [];
        $data['pushDevices'] = [
            ['userId' => 42, 'pushToken' => 'ExpoPushToken[saved-user-device]', 'isActive' => true],
        ];
        DB::table('app_data')->where('id', 1)->update(['data' => json_encode($data, JSON_THROW_ON_ERROR)]);

        $adminToken = $this->adminToken();
        $this->withToken($adminToken)->patchJson('/api/admin/properties/101', [
            'title' => 'Approved house',
            'city' => 'Depalpur',
            'price' => 15000000,
            'amenities' => [],
            'assignedAgent' => null,
        ])->assertOk();
        $this->withToken($adminToken)->patchJson('/api/properties/101/listing-status', [
            'listingStatus' => 'Under Offer',
        ])->assertOk()->assertJsonPath('listingStatus', 'Under Offer');
        $this->withToken($adminToken)->patchJson('/api/properties/101/listing-status', [
            'listingStatus' => 'Active',
        ])->assertOk()->assertJsonPath('listingStatus', 'Active');

        $saved = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true, 512, JSON_THROW_ON_ERROR);
        $userNotifications = array_values(array_filter(
            $saved['notifications'] ?? [],
            fn (array $item): bool => (int) ($item['userId'] ?? 0) === 42,
        ));
        $this->assertContains('PRICE_REDUCED', array_column($userNotifications, 'type'));
        $this->assertContains('FAVOURITE_PROPERTY_UNDER_OFFER', array_column($userNotifications, 'type'));
        $this->assertContains('FAVOURITE_PROPERTY_AVAILABLE', array_column($userNotifications, 'type'));
        Http::assertSentCount(3);
    }

    public function test_welcome_notification_waits_for_the_first_registered_device(): void
    {
        Http::fake();
        $data = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true, 512, JSON_THROW_ON_ERROR);
        $data['notifications'] = [[
            'id' => 991,
            'notificationId' => '991',
            'recipientUserId' => 42,
            'userId' => 42,
            'type' => 'WELCOME',
            'category' => 'account',
            'title' => 'Welcome to OG Landmark!',
            'body' => 'Your journey towards smarter property decisions starts here.',
            'deepLink' => '/(tabs)/home',
            'pushPendingForDevice' => true,
        ]];
        $data['pushDevices'] = [];
        DB::table('app_data')->where('id', 1)->update(['data' => json_encode($data, JSON_THROW_ON_ERROR)]);
        $token = $this->postJson('/api/auth/login', [
            'identifier' => 'testuser',
            'password' => self::PASSWORD,
        ])->assertOk()->json('token');

        $this->withToken($token)->patchJson('/api/users/42/push-token', [
            'pushToken' => 'ExpoPushToken[first-device]',
            'deviceId' => 'first-device',
            'platform' => 'ios',
        ])->assertOk()->assertJsonPath('active', true);

        $saved = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true, 512, JSON_THROW_ON_ERROR);
        $this->assertFalse($saved['notifications'][0]['pushPendingForDevice']);
        $this->assertNotEmpty($saved['notifications'][0]['pushDeliveredAt']);
        Http::assertSentCount(1);
        Http::assertSent(fn ($request): bool =>
            ($request->data()['data']['type'] ?? null) === 'WELCOME'
            && $request->data()['to'] === 'ExpoPushToken[first-device]'
        );
    }

    public function test_push_registration_is_scoped_and_logout_deactivates_only_its_device(): void
    {
        $userToken = $this->postJson('/api/auth/login', [
            'identifier' => 'testuser',
            'password' => self::PASSWORD,
        ])->assertOk()->json('token');

        $this->withToken($userToken)->patchJson('/api/users/42/push-token', [
            'pushToken' => 'ExpoPushToken[account-device]',
            'deviceId' => 'account-device-id',
            'platform' => 'ios',
        ])->assertOk()->assertJsonPath('active', true);

        $this->withToken($userToken)->patchJson('/api/users/7/push-token', [
            'pushToken' => 'ExpoPushToken[other-account-device]',
            'deviceId' => 'other-device-id',
            'platform' => 'ios',
        ])->assertForbidden();

        $this->withToken($userToken)->patchJson('/api/users/42/push-token', [
            'enabled' => false,
            'deviceId' => 'account-device-id',
        ])->assertOk()->assertJsonPath('active', false);

        $saved = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true, 512, JSON_THROW_ON_ERROR);
        $device = collect($saved['pushDevices'] ?? [])->firstWhere('deviceId', 'account-device-id');
        $this->assertFalse($device['isActive']);
        $this->assertArrayNotHasKey('pushToken', $saved['users'][0]);
    }

    public function test_property_approval_notifies_the_owner_and_matching_listing_audience(): void
    {
        Http::fake();
        $data = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true, 512, JSON_THROW_ON_ERROR);
        $data['properties'][] = [
            'id' => 103,
            'title' => 'New Okara home',
            'city' => 'Okara',
            'type' => 'House',
            'sellerId' => 42,
            'approvalStatus' => 'Pending',
            'listingStatus' => 'Pending',
            'images' => [],
        ];
        DB::table('app_data')->where('id', 1)->update(['data' => json_encode($data, JSON_THROW_ON_ERROR)]);

        $userToken = $this->postJson('/api/auth/login', [
            'identifier' => 'testuser',
            'password' => self::PASSWORD,
        ])->assertOk()->json('token');
        $this->withToken($userToken)->patchJson('/api/users/42/push-token', [
            'pushToken' => 'ExpoPushToken[seller-device]',
            'deviceId' => 'seller-test-device',
            'platform' => 'ios',
            'appVersion' => '1.0.0',
        ])->assertOk()->assertJsonPath('active', true);

        $this->withToken($this->adminToken())->patchJson('/api/properties/103/approve')
            ->assertOk()->assertJsonPath('property.approvalStatus', 'Active');

        Http::assertSentCount(2);
        Http::assertSent(fn ($request): bool =>
            $request->url() === 'https://exp.host/--/api/v2/push/send'
            && ($request->data()['data']['type'] ?? null) === 'PROPERTY_APPROVED'
            && ($request->data()['data']['propertyId'] ?? null) === 103
            && ($request->data()['data']['deepLink'] ?? null) === '/my-properties'
        );
        Http::assertSent(fn ($request): bool =>
            $request->url() === 'https://exp.host/--/api/v2/push/send'
            && ($request->data()['data']['type'] ?? null) === 'PROPERTY_LIVE'
            && ($request->data()['data']['propertyId'] ?? null) === 103
        );

        $saved = json_decode(DB::table('app_data')->where('id', 1)->value('data'), true, 512, JSON_THROW_ON_ERROR);
        $types = array_column($saved['notifications'] ?? [], 'type');
        $this->assertContains('PROPERTY_APPROVED', $types);
        $this->assertContains('PROPERTY_LIVE', $types);
        $this->assertContains('NEW_PROPERTY', $types);
        $listingNotifications = array_values(array_filter(
            $saved['notifications'] ?? [],
            fn (array $item): bool => ($item['type'] ?? null) === 'NEW_PROPERTY',
        ));
        $this->assertSame(7, (int) ($listingNotifications[0]['userId'] ?? 0));
    }

    private function adminToken(): string
    {
        return $this->postJson('/api/auth/login', [
            'identifier' => 'testadmin',
            'password' => self::PASSWORD,
        ])->assertOk()->json('token');
    }
}
