<?php

namespace Tests\Feature;

use App\Mail\PasswordResetMail;
use App\Mail\RegistrationPendingMail;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

class AuthTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_can_login_with_valid_credentials_and_receive_token(): void
    {
        $user = User::factory()->create([
            'name' => 'Nadira Kusuma',
            'email' => 'nadira@hsrtech.id',
            'password' => 'password123',
        ]);

        $response = $this->postJson('/api/login', [
            'email' => 'nadira@hsrtech.id',
            'password' => 'password123',
        ]);

        $response
            ->assertStatus(200)
            ->assertJson($this->expectedMessagePayload(
                'Berhasil Masuk',
                'Selamat datang kembali, Nadira Kusuma. Anda berhasil masuk ke akun Anda.',
                200,
                '/api/login',
            ))
            ->assertJsonStructure([
                'type',
                'title',
                'status',
                'detail',
                'instance',
                'user' => ['id', 'name', 'email', 'created_at', 'updated_at'],
                'token',
            ])
            ->assertJsonMissingPath('header')
            ->assertJsonMissingPath('body')
            ->assertJsonMissingPath('message')
            ->assertJsonPath('user.id', $user->id)
            ->assertJsonPath('user.email', 'nadira@hsrtech.id');

        $this->assertNotNull($user->fresh()->last_login_at);
        $this->assertNotNull($response->json('user.last_login_at'));

        $this->assertDatabaseCount('personal_access_tokens', 1);
    }

    public function test_login_returns_401_for_invalid_credentials(): void
    {
        User::factory()->create([
            'email' => 'nadira@hsrtech.id',
            'password' => 'password123',
        ]);

        $expectedUnauthorized = $this->expectedMessagePayload(
            'Gagal Masuk',
            'Email atau kata sandi yang Anda masukkan tidak sesuai.',
            401,
            '/api/login',
        );

        $this->postJson('/api/login', [
            'email' => 'nadira@hsrtech.id',
            'password' => 'wrong-password',
        ])
            ->assertStatus(401)
            ->assertHeader('Content-Type', 'application/problem+json')
            ->assertExactJson($expectedUnauthorized);

        $this->postJson('/api/login', [
            'email' => 'unknown@hsrtech.id',
            'password' => 'password123',
        ])
            ->assertStatus(401)
            ->assertHeader('Content-Type', 'application/problem+json')
            ->assertExactJson($expectedUnauthorized);
    }

    public function test_login_returns_422_when_validation_fails(): void
    {
        $expectedValidation = $this->expectedMessagePayload(
            'Validasi Gagal',
            'Periksa kembali isian formulir yang ditandai sebelum melanjutkan.',
            422,
            '/api/login',
        );

        $this->postJson('/api/login', [])
            ->assertStatus(422)
            ->assertHeader('Content-Type', 'application/problem+json')
            ->assertJson($expectedValidation)
            ->assertJsonStructure([
                'type',
                'title',
                'status',
                'detail',
                'instance',
                'errors',
            ])
            ->assertJsonValidationErrors(['email', 'password']);

        $this->postJson('/api/login', [
            'email' => 'not-an-email',
            'password' => 'password123',
        ])
            ->assertStatus(422)
            ->assertHeader('Content-Type', 'application/problem+json')
            ->assertJson($expectedValidation)
            ->assertJsonValidationErrors(['email']);
    }

    public function test_user_can_register_and_duplicate_or_invalid_input_returns_422(): void
    {
        Mail::fake();

        $response = $this->postJson('/api/register', [
            'name' => 'Raka Wijaya',
            'email' => 'raka@hsrtech.id',
            'password' => 'HsrTechId#2026',
            'password_confirmation' => 'HsrTechId#2026',
        ]);

        $response
            ->assertStatus(201)
            ->assertJson($this->expectedMessagePayload(
                'Pendaftaran Berhasil',
                'Akun penulis Raka Wijaya berhasil didaftarkan dan menunggu persetujuan administrator. Notifikasi telah dikirim ke raka@hsrtech.id.',
                201,
                '/api/register',
            ))
            ->assertJsonStructure([
                'type',
                'title',
                'status',
                'detail',
                'instance',
                'requires_approval',
                'user' => ['id', 'name', 'email', 'role', 'status', 'created_at', 'updated_at'],
            ])
            ->assertJsonMissingPath('token')
            ->assertJsonPath('requires_approval', true)
            ->assertJsonPath('user.email', 'raka@hsrtech.id')
            ->assertJsonPath('user.status', User::STATUS_PENDING_APPROVAL);

        $this->assertDatabaseHas('users', [
            'email' => 'raka@hsrtech.id',
            'status' => User::STATUS_PENDING_APPROVAL,
        ]);

        Mail::assertSent(RegistrationPendingMail::class, fn (RegistrationPendingMail $mail): bool => $mail->hasTo('raka@hsrtech.id'));

        // Pending user cannot login until approved by an administrator
        $this->postJson('/api/login', [
            'email' => 'raka@hsrtech.id',
            'password' => 'HsrTechId#2026',
        ])
            ->assertStatus(403)
            ->assertHeader('Content-Type', 'application/problem+json')
            ->assertJsonPath('title', 'Akun Menunggu Persetujuan');

        $this->postJson('/api/register', [
            'name' => 'Raka Duplikat',
            'email' => 'raka@hsrtech.id',
            'password' => 'short',
            'password_confirmation' => 'mismatch',
        ])
            ->assertStatus(422)
            ->assertHeader('Content-Type', 'application/problem+json')
            ->assertJson($this->expectedMessagePayload(
                'Validasi Gagal',
                'Periksa kembali isian formulir yang ditandai sebelum melanjutkan.',
                422,
                '/api/register',
            ))
            ->assertJsonValidationErrors(['email', 'password']);
    }

    public function test_register_enforces_12_character_complex_password_policy(): void
    {
        $expectedValidation = $this->expectedMessagePayload(
            'Validasi Gagal',
            'Periksa kembali isian formulir yang ditandai sebelum melanjutkan.',
            422,
            '/api/register',
        );

        $invalidPasswordCases = [
            'shorter than 12 chars' => [
                'password' => 'HsrTech#26',
                'confirmation' => 'HsrTech#26',
                'message' => 'Kata sandi minimal 12 karakter.',
            ],
            'missing uppercase' => [
                'password' => 'hsrtechid#2026',
                'confirmation' => 'hsrtechid#2026',
                'message' => 'Kata sandi wajib mengandung huruf besar, huruf kecil, angka, dan simbol.',
            ],
            'missing lowercase' => [
                'password' => 'HSRTECHID#2026',
                'confirmation' => 'HSRTECHID#2026',
                'message' => 'Kata sandi wajib mengandung huruf besar, huruf kecil, angka, dan simbol.',
            ],
            'missing number' => [
                'password' => 'HsrTechId#Test',
                'confirmation' => 'HsrTechId#Test',
                'message' => 'Kata sandi wajib mengandung huruf besar, huruf kecil, angka, dan simbol.',
            ],
            'missing symbol' => [
                'password' => 'HsrTechId2026',
                'confirmation' => 'HsrTechId2026',
                'message' => 'Kata sandi wajib mengandung huruf besar, huruf kecil, angka, dan simbol.',
            ],
            'confirmation mismatch' => [
                'password' => 'HsrTechId#2026',
                'confirmation' => 'HsrTechId#2027',
                'message' => 'Konfirmasi kata sandi tidak cocok.',
            ],
        ];

        foreach ($invalidPasswordCases as $index => $case) {
            $response = $this->postJson('/api/register', [
                'name' => 'Penulis Uji',
                'email' => "penulis-{$index}@hsrtech.id",
                'password' => $case['password'],
                'password_confirmation' => $case['confirmation'],
            ]);

            $response
                ->assertStatus(422)
                ->assertHeader('Content-Type', 'application/problem+json')
                ->assertJson($expectedValidation)
                ->assertJsonValidationErrors(['password']);

            $this->assertSame($case['message'], $response->json('errors.password.0'));
        }

        $shortNameResponse = $this->postJson('/api/register', [
            'name' => 'Ab',
            'email' => 'nama-pendek@hsrtech.id',
            'password' => 'HsrTechId#2026',
            'password_confirmation' => 'HsrTechId#2026',
        ]);

        $shortNameResponse
            ->assertStatus(422)
            ->assertJson($expectedValidation)
            ->assertJsonValidationErrors(['name']);

        $this->assertSame('Nama lengkap minimal 3 karakter.', $shortNameResponse->json('errors.name.0'));
        $this->assertDatabaseCount('users', 0);
    }

    public function test_authenticated_user_can_logout_and_unauthenticated_fails_with_401(): void
    {
        $this->postJson('/api/logout')
            ->assertStatus(401)
            ->assertHeader('Content-Type', 'application/problem+json')
            ->assertExactJson($this->expectedMessagePayload(
                'Sesi Tidak Valid',
                'Silakan masuk terlebih dahulu untuk mengakses layanan redaksi.',
                401,
                '/api/logout',
            ));

        User::factory()->create([
            'email' => 'nadira@hsrtech.id',
            'password' => 'password123',
        ]);

        $loginResponse = $this->postJson('/api/login', [
            'email' => 'nadira@hsrtech.id',
            'password' => 'password123',
        ])->assertStatus(200);

        $token = $loginResponse->json('token');

        $this->withToken($token)
            ->postJson('/api/logout')
            ->assertStatus(200)
            ->assertExactJson($this->expectedMessagePayload(
                'Berhasil Keluar',
                'Anda telah keluar dari akun.',
                200,
                '/api/logout',
            ));

        $this->assertDatabaseCount('personal_access_tokens', 0);

        $this->app['auth']->forgetGuards();

        $this->withToken($token)
            ->getJson('/api/user')
            ->assertStatus(401)
            ->assertHeader('Content-Type', 'application/problem+json')
            ->assertExactJson($this->expectedMessagePayload(
                'Sesi Tidak Valid',
                'Silakan masuk terlebih dahulu untuk mengakses layanan redaksi.',
                401,
                '/api/user',
            ));
    }

    public function test_roles_and_profile_and_password_endpoints_work_correctly(): void
    {
        $admin = User::factory()->create([
            'name' => 'Nadira Kusuma',
            'email' => 'nadira@hsrtech.id',
            'password' => 'password123',
        ]);

        $author = User::factory()->create([
            'name' => 'Bagas Pratama',
            'email' => 'bagas@hsrtech.id',
            'password' => 'password123',
        ]);

        $this->postJson('/api/login', [
            'email' => 'nadira@hsrtech.id',
            'password' => 'password123',
        ])
            ->assertStatus(200)
            ->assertJsonPath('user.role', 'admin');

        $authorLogin = $this->postJson('/api/login', [
            'email' => 'bagas@hsrtech.id',
            'password' => 'password123',
        ])
            ->assertStatus(200)
            ->assertJsonPath('user.role', 'author');

        $authorToken = $authorLogin->json('token');

        // Profile update
        $this->withToken($authorToken)
            ->putJson('/api/profile', [
                'name' => 'Bagas Pratama Putra',
                'email' => 'bagas@hsrtech.id',
            ])
            ->assertStatus(200)
            ->assertJsonPath('title', 'Profil Diperbarui')
            ->assertJsonPath('user.name', 'Bagas Pratama Putra')
            ->assertJsonPath('user.role', 'author');

        // Duplicate email rejected with 422
        $this->withToken($authorToken)
            ->putJson('/api/profile', [
                'name' => 'Bagas Pratama Putra',
                'email' => $admin->email,
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['email']);

        // Wrong current password rejected with 422
        $this->withToken($authorToken)
            ->putJson('/api/profile/password', [
                'current_password' => 'wrong-pass-123',
                'password' => 'BagasBaru#2026',
                'password_confirmation' => 'BagasBaru#2026',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['current_password']);

        // Valid password update succeeds
        $this->withToken($authorToken)
            ->putJson('/api/profile/password', [
                'current_password' => 'password123',
                'password' => 'BagasBaru#2026',
                'password_confirmation' => 'BagasBaru#2026',
            ])
            ->assertStatus(200)
            ->assertJsonPath('title', 'Kata Sandi Diperbarui');

        $this->postJson('/api/login', [
            'email' => 'bagas@hsrtech.id',
            'password' => 'BagasBaru#2026',
        ])->assertStatus(200);
    }

    public function test_invited_user_can_verify_and_accept_invitation_email_link(): void
    {
        $rawToken = Str::random(64);
        $user = User::factory()->invited($rawToken)->create([
            'name' => 'Dina Marlina',
            'email' => 'dina@hsrtech.id',
            'role' => User::ROLE_AUTHOR,
        ]);

        // Cannot login before clicking activation link
        $this->postJson('/api/login', [
            'email' => 'dina@hsrtech.id',
            'password' => 'password',
        ])->assertStatus(403)->assertJsonPath('title', 'Undangan Belum Diaktifkan');

        // Verify valid invitation
        $this->getJson('/api/invitations/verify?email=dina%40hsrtech.id&token='.urlencode($rawToken))
            ->assertStatus(200)
            ->assertJsonPath('user.email', 'dina@hsrtech.id')
            ->assertJsonPath('user.status', User::STATUS_INVITED);

        // Invalid token fails with 422
        $this->getJson('/api/invitations/verify?email=dina%40hsrtech.id&token=invalid-token')
            ->assertStatus(422);

        // Accept invitation sets password and activates user
        $acceptResponse = $this->postJson('/api/invitations/accept', [
            'email' => 'dina@hsrtech.id',
            'token' => $rawToken,
            'password' => 'DinaAktif#2026',
            'password_confirmation' => 'DinaAktif#2026',
        ])
            ->assertStatus(200)
            ->assertJsonPath('title', 'Akun Berhasil Diaktifkan')
            ->assertJsonPath('user.status', User::STATUS_ACTIVE)
            ->assertJsonStructure(['token', 'user']);

        $this->assertNotEmpty($acceptResponse->json('token'));
        $this->assertNotNull($user->fresh()->email_verified_at);
        $this->assertNull($user->fresh()->invitation_token);

        $this->postJson('/api/login', [
            'email' => 'dina@hsrtech.id',
            'password' => 'DinaAktif#2026',
        ])->assertStatus(200);
    }

    public function test_forgot_and_reset_password_sends_styled_email_and_resets_password(): void
    {
        Mail::fake();

        $user = User::factory()->create([
            'name' => 'Bagas Pratama',
            'email' => 'bagas@hsrtech.id',
            'password' => 'PasswordLama#2026',
        ]);

        $sentResetUrl = '';

        $this->postJson('/api/forgot-password', [
            'email' => 'bagas@hsrtech.id',
        ])
            ->assertStatus(200)
            ->assertJsonPath('title', 'Permintaan Reset Dikirim');

        Mail::assertSent(PasswordResetMail::class, function (PasswordResetMail $mail) use (&$sentResetUrl): bool {
            $sentResetUrl = $mail->resetUrl;

            return $mail->hasTo('bagas@hsrtech.id');
        });

        $query = [];
        parse_str((string) parse_url($sentResetUrl, PHP_URL_QUERY), $query);
        $this->assertArrayHasKey('token', $query);

        // Invalid token fails with 422
        $this->postJson('/api/reset-password', [
            'email' => 'bagas@hsrtech.id',
            'token' => 'wrong-reset-token',
            'password' => 'PasswordBaru#2026',
            'password_confirmation' => 'PasswordBaru#2026',
        ])->assertStatus(422)->assertJsonValidationErrors(['token']);

        // Valid token resets password
        $this->postJson('/api/reset-password', [
            'email' => 'bagas@hsrtech.id',
            'token' => $query['token'],
            'password' => 'PasswordBaru#2026',
            'password_confirmation' => 'PasswordBaru#2026',
        ])
            ->assertStatus(200)
            ->assertJsonPath('title', 'Kata Sandi Diatur Ulang');

        $this->assertTrue(Hash::check('PasswordBaru#2026', $user->fresh()->password));
        $this->assertDatabaseMissing('password_reset_tokens', ['email' => 'bagas@hsrtech.id']);

        // Unknown email still responds safely with 200 without sending email
        Mail::fake();
        $this->postJson('/api/forgot-password', [
            'email' => 'tidak-ada@hsrtech.id',
        ])->assertStatus(200);
        Mail::assertNothingSent();
        $this->assertSame(0, DB::table('password_reset_tokens')->count());
    }

    public function test_authenticated_user_receives_five_most_recent_logins(): void
    {
        $user = User::factory()->create([
            'name' => 'Bagas Penulis',
            'email' => 'bagas-login@hsrtech.id',
            'password' => 'BagasPass#2026',
        ]);
        $otherUser = User::factory()->create([
            'name' => 'User Lain',
            'email' => 'other@hsrtech.id',
            'password' => 'OtherPass#2026',
        ]);

        // Unauthenticated cannot access
        $this->getJson('/api/profile/login-history')->assertStatus(401);

        for ($i = 1; $i <= 6; $i++) {
            $this->withServerVariables(['REMOTE_ADDR' => "10.0.0.{$i}"])
                ->postJson('/api/login', [
                    'email' => 'bagas-login@hsrtech.id',
                    'password' => 'BagasPass#2026',
                ], ['User-Agent' => "BrowserTest/{$i}.0"])
                ->assertStatus(200);
        }

        // Another user's login should never leak into the authenticated user's history
        $this->withServerVariables(['REMOTE_ADDR' => '192.168.1.99'])
            ->postJson('/api/login', [
                'email' => 'other@hsrtech.id',
                'password' => 'OtherPass#2026',
            ])
            ->assertStatus(200);

        $token = $user->createToken('history_check')->plainTextToken;

        $response = $this->withToken($token)
            ->getJson('/api/profile/login-history')
            ->assertStatus(200)
            ->assertJsonCount(5, 'data');

        $ips = array_column($response->json('data'), 'ip_address');
        $this->assertSame(['10.0.0.6', '10.0.0.5', '10.0.0.4', '10.0.0.3', '10.0.0.2'], $ips);
        $this->assertSame('BrowserTest/6.0', $response->json('data.0.user_agent'));
        $this->assertNotEmpty($response->json('data.0.created_at'));
    }

    public function test_avatar_upload_stores_file_under_uploads_avatar_subdirectory(): void
    {
        Storage::fake('public');

        $user = User::factory()->create();
        $token = $user->createToken('test-token')->plainTextToken;

        $avatarFile = UploadedFile::fake()->image('avatar.png', 400, 400);

        $response = $this->withToken($token)->post('/api/uploads', [
            'file' => $avatarFile,
            'type' => 'avatar',
        ]);

        $response->assertCreated();
        $url = (string) $response->json('url');

        $this->assertMatchesRegularExpression(
            '#/storage/uploads/avatar/avatar-'.$user->id.'-[a-f0-9]{12}\.(png|webp|jpg)$#',
            $url,
        );

        $relativePath = ltrim((string) parse_url($url, PHP_URL_PATH), '/');
        $relativePath = Str::after($relativePath, 'storage/');
        Storage::disk('public')->assertExists($relativePath);
    }

    public function test_resend_mailer_sends_emails_via_resend_api_endpoint(): void
    {
        Http::fake([
            'https://api.resend.com/emails' => Http::response(['id' => 'email_mock_123'], 200),
        ]);

        config()->set('mail.default', 'resend');
        config()->set('services.resend.key', 'resend-mock-token-for-unit-test');
        config()->set('mail.from.address', 'onboarding@resend.dev');
        config()->set('mail.from.name', 'HSRTECH Blog');

        $user = User::factory()->create([
            'name' => 'Nadira Kusuma',
            'email' => 'nadira@hsrtech.id',
        ]);

        Mail::mailer('resend')->to($user->email)->send(new PasswordResetMail($user, 'https://hsrtech.id/reset?token=abc'));

        Http::assertSent(function (Request $request): bool {
            $attachments = $request['attachments'] ?? [];
            $hasInlineLogo = is_array($attachments)
                && count($attachments) === 1
                && ($attachments[0]['filename'] ?? null) === 'hsrtech-logo.png'
                && ($attachments[0]['content_type'] ?? null) === 'image/png'
                && is_string($attachments[0]['content_id'] ?? null)
                && str_contains((string) $request['html'], 'cid:'.$attachments[0]['content_id']);

            return $request->url() === 'https://api.resend.com/emails'
                && $request->hasHeader('Authorization', 'Bearer resend-mock-token-for-unit-test')
                && $request['to'] === ['nadira@hsrtech.id']
                && is_string($request['html'])
                && str_contains($request['html'], 'https://hsrtech.id/reset?token=abc')
                && $hasInlineLogo;
        });
    }

    /**
     * Build the expected RFC 9457 payload.
     *
     * @return array<string, mixed>
     */
    private function expectedMessagePayload(string $title, string $detail, int $status, string $instance): array
    {
        return [
            'type' => 'about:blank',
            'title' => $title,
            'status' => $status,
            'detail' => $detail,
            'instance' => $instance,
        ];
    }
}
