<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class AuthRateLimitTest extends TestCase
{
    use RefreshDatabase;

    public function test_login_is_throttled_after_five_failed_attempts(): void
    {
        User::factory()->create([
            'email' => 'nadira@hsrtech.id',
            'password' => 'password123',
        ]);

        for ($attempt = 1; $attempt <= 5; $attempt++) {
            $this->postJson('/api/login', [
                'email' => 'nadira@hsrtech.id',
                'password' => 'wrong-password',
            ])->assertStatus(401);
        }

        $response = $this->postJson('/api/login', [
            'email' => 'nadira@hsrtech.id',
            'password' => 'wrong-password',
        ]);

        $response
            ->assertStatus(429)
            ->assertHeader('Content-Type', 'application/problem+json')
            ->assertJsonPath('title', 'Terlalu Banyak Permintaan')
            ->assertJsonPath('status', 429);

        $this->assertNotNull($response->headers->get('Retry-After'));
    }

    public function test_successful_login_resets_the_failed_attempt_counter(): void
    {
        User::factory()->create([
            'email' => 'nadira@hsrtech.id',
            'password' => 'password123',
        ]);

        for ($attempt = 1; $attempt <= 4; $attempt++) {
            $this->postJson('/api/login', [
                'email' => 'nadira@hsrtech.id',
                'password' => 'wrong-password',
            ])->assertStatus(401);
        }

        $this->postJson('/api/login', [
            'email' => 'nadira@hsrtech.id',
            'password' => 'password123',
        ])->assertStatus(200);

        // Tanpa reset, 4 kegagalan berikutnya akan berjumlah 8 dan memicu 429.
        for ($attempt = 1; $attempt <= 4; $attempt++) {
            $this->postJson('/api/login', [
                'email' => 'nadira@hsrtech.id',
                'password' => 'wrong-password',
            ])->assertStatus(401);
        }
    }

    public function test_register_treats_email_aliases_as_the_same_identity(): void
    {
        Mail::fake();

        $password = 'Str0ng!Passw0rd#';

        foreach (['ab@gmail.com', 'a.b@gmail.com', 'ab+1@gmail.com'] as $email) {
            $this->postJson('/api/register', [
                'name' => 'Penulis Uji',
                'email' => $email,
                'password' => $password,
                'password_confirmation' => $password,
            ])->assertStatus(201);
        }

        $this->postJson('/api/register', [
            'name' => 'Penulis Uji',
            'email' => 'a.b+2@gmail.com',
            'password' => $password,
            'password_confirmation' => $password,
        ])->assertStatus(429);
    }

    public function test_password_reset_is_throttled_and_keeps_the_generic_message(): void
    {
        Mail::fake();

        $genericMessage = 'Jika alamat email Anda terdaftar dan aktif, tautan pengaturan ulang kata sandi telah dikirimkan ke kotak masuk email Anda.';

        for ($attempt = 1; $attempt <= 3; $attempt++) {
            $this->postJson('/api/forgot-password', [
                'email' => 'tidak-ada@hsrtech.id',
            ])
                ->assertStatus(200)
                ->assertJsonPath('detail', $genericMessage);
        }

        $this->postJson('/api/forgot-password', [
            'email' => 'tidak-ada@hsrtech.id',
        ])->assertStatus(429);
    }
}
