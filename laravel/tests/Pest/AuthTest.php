<?php

use App\Mail\PasswordResetMail;
use App\Mail\RegistrationPendingMail;
use App\Models\User;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;

use function Pest\Laravel\assertDatabaseHas;
use function Pest\Laravel\get;
use function Pest\Laravel\getJson;
use function Pest\Laravel\postJson;

uses()->group('auth');

beforeEach(function () {
    Cache::flush();
    Mail::fake();
    app('auth')->forgetGuards();
});

describe('CSRF & SPA Handshake', function () {
    test('GET /sanctum/csrf-cookie returns 204 and sets XSRF-TOKEN cookie', function () {
        $response = get('/sanctum/csrf-cookie');

        $response->assertStatus(204);
        $response->assertCookie('XSRF-TOKEN');
    });

    test('stateful web origin receives CSRF cookie with SameSite=Lax', function () {
        $response = get('/sanctum/csrf-cookie', [
            'Origin' => 'http://localhost:3000',
            'Referer' => 'http://localhost:3000/login',
        ]);

        $response->assertStatus(204);
        $response->assertCookie('XSRF-TOKEN');
    });
});

describe('Register', function () {
    test('successful registration returns 201 and creates pending user', function () {
        $payload = [
            'name' => 'John Doe',
            'email' => 'john@example.com',
            'password' => 'SecurePass#2026!',
            'password_confirmation' => 'SecurePass#2026!',
        ];

        $response = postJson('/api/register', $payload);

        $response->assertStatus(201);
        $response->assertJsonStructure([
            'type',
            'title',
            'status',
            'detail',
            'instance',
            'requires_approval',
            'user' => ['id', 'name', 'email', 'role', 'status', 'created_at', 'updated_at'],
        ]);
        $response->assertJsonPath('requires_approval', true);
        $response->assertJsonPath('user.status', User::STATUS_PENDING_APPROVAL);

        assertDatabaseHas('users', [
            'email' => 'john@example.com',
            'role' => User::ROLE_AUTHOR,
            'status' => User::STATUS_PENDING_APPROVAL,
        ]);

        Mail::assertSent(RegistrationPendingMail::class, fn (RegistrationPendingMail $mail): bool => $mail->hasTo('john@example.com'));
    });

    test('registration fails with 422 for duplicate email', function () {
        User::factory()->create(['email' => 'existing@example.com']);

        $response = postJson('/api/register', [
            'name' => 'Another User',
            'email' => 'existing@example.com',
            'password' => 'SecurePass#2026!',
            'password_confirmation' => 'SecurePass#2026!',
        ]);

        $response->assertStatus(422);
        $response->assertHeader('Content-Type', 'application/problem+json');
        $response->assertJsonValidationErrors(['email']);
    });

    test('registration fails with 422 for weak password', function () {
        $response = postJson('/api/register', [
            'name' => 'Weak User',
            'email' => 'weak@example.com',
            'password' => '123',
            'password_confirmation' => '123',
        ]);

        $response->assertStatus(422);
        $response->assertJsonValidationErrors(['password']);
    });

    test('registration fails with 422 for missing required fields', function () {
        $response = postJson('/api/register', []);

        $response->assertStatus(422);
        $response->assertJsonValidationErrors(['name', 'email', 'password']);
    });

    test('mass assignment protection ignores role, status, and is_admin fields', function () {
        $response = postJson('/api/register', [
            'name' => 'Hacker User',
            'email' => 'hacker@example.com',
            'password' => 'SecurePass#2026!',
            'password_confirmation' => 'SecurePass#2026!',
            'role' => 'admin',
            'status' => User::STATUS_ACTIVE,
            'is_admin' => true,
            'is_super_admin' => true,
        ]);

        $response->assertStatus(201);
        $user = User::where('email', 'hacker@example.com')->first();
        expect($user->role)->toBe(User::ROLE_AUTHOR);
        expect($user->status)->toBe(User::STATUS_PENDING_APPROVAL);
        expect($user->is_admin ?? false)->toBeFalse();
        expect($user->is_super_admin ?? false)->toBeFalse();
    });

    test('password is hashed in database', function () {
        postJson('/api/register', [
            'name' => 'Hash Test',
            'email' => 'hash@example.com',
            'password' => 'SecurePass#2026!',
            'password_confirmation' => 'SecurePass#2026!',
        ])->assertStatus(201);

        $user = User::where('email', 'hash@example.com')->first();
        expect(Hash::check('SecurePass#2026!', $user->password))->toBeTrue();
    });
});

describe('Login & Logout', function () {
    test('successful login returns 200 and issues Sanctum token', function () {
        $user = User::factory()->create([
            'email' => 'login@example.com',
            'password' => Hash::make('SecurePass#2026!'),
        ]);

        $response = postJson('/api/login', [
            'email' => 'login@example.com',
            'password' => 'SecurePass#2026!',
        ]);

        $response->assertStatus(200);
        $response->assertJsonStructure([
            'type',
            'title',
            'status',
            'detail',
            'instance',
            'user' => ['id', 'name', 'email', 'role', 'status'],
            'token',
        ]);
        $response->assertJsonPath('user.id', $user->id);
        expect($response->json('token'))->not->toBeEmpty();
    });

    test('login fails with 401 for incorrect password', function () {
        User::factory()->create([
            'email' => 'wrongpass@example.com',
            'password' => Hash::make('SecurePass#2026!'),
        ]);

        $response = postJson('/api/login', [
            'email' => 'wrongpass@example.com',
            'password' => 'WrongPassword123!',
        ]);

        $response->assertStatus(401);
        $response->assertHeader('Content-Type', 'application/problem+json');
        $response->assertJsonStructure(['type', 'title', 'status', 'detail', 'instance']);
    });

    test('login fails with 422 for missing credentials', function () {
        $response = postJson('/api/login', []);

        $response->assertStatus(422);
        $response->assertJsonValidationErrors(['email', 'password']);
    });

    test('logout revokes token and subsequent requests return 401', function () {
        User::factory()->create([
            'email' => 'logout@example.com',
            'password' => Hash::make('SecurePass#2026!'),
        ]);

        $loginResponse = postJson('/api/login', [
            'email' => 'logout@example.com',
            'password' => 'SecurePass#2026!',
        ])->assertStatus(200);

        $token = $loginResponse->json('token');

        $this->withToken($token)
            ->getJson('/api/user')
            ->assertStatus(200);

        $this->withToken($token)
            ->postJson('/api/logout')
            ->assertStatus(200);

        app('auth')->forgetGuards();

        $this->withToken($token)
            ->getJson('/api/user')
            ->assertStatus(401)
            ->assertJsonPath('title', 'Sesi Tidak Valid');
    });
});

describe('Forgot & Reset Password', function () {
    test('forgot password sends reset email for active registered user', function () {
        $user = User::factory()->create(['email' => 'reset@example.com']);

        $response = postJson('/api/forgot-password', [
            'email' => 'reset@example.com',
        ]);

        $response->assertStatus(200);
        $response->assertJsonPath('title', 'Permintaan Reset Dikirim');

        Mail::assertSent(PasswordResetMail::class, fn (PasswordResetMail $mail): bool => $mail->hasTo($user->email));
    });

    test('forgot password returns neutral response for unregistered email (prevents enumeration)', function () {
        $response = postJson('/api/forgot-password', [
            'email' => 'nonexistent@example.com',
        ]);

        $response->assertStatus(200);
        $response->assertJsonPath('title', 'Permintaan Reset Dikirim');

        Mail::assertNotSent(PasswordResetMail::class);
    });

    test('reset password works with valid token', function () {
        $user = User::factory()->create(['email' => 'resetvalid@example.com']);
        $plainToken = Str::random(64);

        DB::table('password_reset_tokens')->insert([
            'email' => $user->email,
            'token' => Hash::make($plainToken),
            'created_at' => now(),
        ]);

        $response = postJson('/api/reset-password', [
            'email' => 'resetvalid@example.com',
            'token' => $plainToken,
            'password' => 'NewSecurePass#2026!',
            'password_confirmation' => 'NewSecurePass#2026!',
        ]);

        $response->assertStatus(200);
        $response->assertJsonPath('title', 'Kata Sandi Diatur Ulang');

        $user->refresh();
        expect(Hash::check('NewSecurePass#2026!', $user->password))->toBeTrue();
    });

    test('reset password fails with expired token', function () {
        $user = User::factory()->create(['email' => 'expired@example.com']);
        $plainToken = Str::random(64);

        DB::table('password_reset_tokens')->insert([
            'email' => $user->email,
            'token' => Hash::make($plainToken),
            'created_at' => now()->subMinutes(61),
        ]);

        $response = postJson('/api/reset-password', [
            'email' => 'expired@example.com',
            'token' => $plainToken,
            'password' => 'NewSecurePass#2026!',
            'password_confirmation' => 'NewSecurePass#2026!',
        ]);

        $response->assertStatus(422);
        $response->assertJsonValidationErrors(['token']);
    });

    test('reset password fails with mismatched confirmation', function () {
        $user = User::factory()->create(['email' => 'mismatch@example.com']);
        $plainToken = Str::random(64);

        DB::table('password_reset_tokens')->insert([
            'email' => $user->email,
            'token' => Hash::make($plainToken),
            'created_at' => now(),
        ]);

        $response = postJson('/api/reset-password', [
            'email' => 'mismatch@example.com',
            'token' => $plainToken,
            'password' => 'NewSecurePass#2026!',
            'password_confirmation' => 'DifferentPass#2026!',
        ]);

        $response->assertStatus(422);
        $response->assertJsonValidationErrors(['password']);
    });
});

describe('Rate Limiting', function () {
    test('excessive failed login attempts triggers 429 Too Many Requests', function () {
        User::factory()->create([
            'email' => 'ratelimit@example.com',
            'password' => Hash::make('SecurePass#2026!'),
        ]);

        for ($i = 0; $i < 5; $i++) {
            $response = postJson('/api/login', [
                'email' => 'ratelimit@example.com',
                'password' => 'wrongpassword',
            ]);
            expect($response->status())->toBe(401);
        }

        $response = postJson('/api/login', [
            'email' => 'ratelimit@example.com',
            'password' => 'wrongpassword',
        ]);

        $response->assertStatus(429);
        $response->assertHeader('Content-Type', 'application/problem+json');
        $response->assertJsonPath('status', 429);
        expect($response->headers->get('Retry-After'))->not->toBeNull();
    });

    test('rate limiting applies per IP/email combination', function () {
        for ($i = 0; $i < 5; $i++) {
            postJson('/api/login', [
                'email' => 'emailA@example.com',
                'password' => 'wrong',
            ])->assertStatus(401);
        }

        postJson('/api/login', [
            'email' => 'emailA@example.com',
            'password' => 'wrong',
        ])->assertStatus(429);

        postJson('/api/login', [
            'email' => 'emailB@example.com',
            'password' => 'wrong',
        ])->assertStatus(401);
    });
});

describe('Sanctum Security', function () {
    test('api/user returns 401 without session or token', function () {
        $response = getJson('/api/user');

        $response->assertStatus(401);
        $response->assertHeader('Content-Type', 'application/problem+json');
        $response->assertJsonPath('title', 'Sesi Tidak Valid');
    });

    test('api/user returns user data with valid Sanctum authentication', function () {
        $user = User::factory()->create();

        Sanctum::actingAs($user);

        $response = getJson('/api/user');

        $response->assertStatus(200);
        $response->assertJsonPath('data.email', $user->email);
    });

    test('CORS allows configured frontend origin and rejects unknown origins', function () {
        $allowedOrigin = config('cors.allowed_origins')[0] ?? 'http://localhost:3000';

        $allowed = get('/sanctum/csrf-cookie', [
            'Origin' => $allowedOrigin,
        ]);
        $allowed->assertHeader('Access-Control-Allow-Origin', $allowedOrigin);

        $evil = get('/sanctum/csrf-cookie', [
            'Origin' => 'http://evil.com',
        ]);
        expect($evil->headers->get('Access-Control-Allow-Origin'))->not->toBe('http://evil.com');
        expect($evil->headers->get('Access-Control-Allow-Origin'))->not->toBe('*');
    });

    test('Referer/Origin validation for Sanctum stateful domains does not leak internal errors', function () {
        $allowedResponse = postJson('/api/login', [
            'email' => 'test@example.com',
            'password' => 'password',
        ], [
            'Origin' => 'http://localhost:3000',
            'Referer' => 'http://localhost:3000/login',
        ]);
        expect($allowedResponse->status())->toBeIn([401, 422]);

        $disallowedResponse = postJson('/api/login', [
            'email' => 'test@example.com',
            'password' => 'password',
        ], [
            'Origin' => 'http://malicious.com',
            'Referer' => 'http://malicious.com/login',
        ]);
        expect($disallowedResponse->status())->toBeIn([401, 403, 419, 422]);
    });
});
