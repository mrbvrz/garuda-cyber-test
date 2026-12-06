<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Route;
use RuntimeException;
use Tests\TestCase;

class ApiErrorHandlingTest extends TestCase
{
    public function test_unhandled_api_errors_return_safe_problem_json(): void
    {
        Route::get('/api/_test/server-error', static function (): never {
            throw new RuntimeException('SQLSTATE[HY000]: select * from users where email = secret@example.com');
        });

        $response = $this->getJson('/api/_test/server-error')
            ->assertStatus(500)
            ->assertHeader('Content-Type', 'application/problem+json');

        $response->assertExactJson([
            'type' => 'about:blank',
            'title' => 'Gangguan Server',
            'status' => 500,
            'detail' => 'Terjadi kesalahan pada server. Silakan coba beberapa saat lagi.',
            'instance' => '/api/_test/server-error',
        ]);
    }

    public function test_unknown_api_routes_return_safe_problem_json(): void
    {
        $this->getJson('/api/tidak-ada')
            ->assertStatus(404)
            ->assertHeader('Content-Type', 'application/problem+json')
            ->assertExactJson([
                'type' => 'about:blank',
                'title' => 'Data Tidak Ditemukan',
                'status' => 404,
                'detail' => 'Sumber daya atau artikel yang Anda minta tidak tersedia.',
                'instance' => '/api/tidak-ada',
            ]);
    }
}
