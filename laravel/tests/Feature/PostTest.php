<?php

namespace Tests\Feature;

use App\Models\Post;
use App\Models\User;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

class PostTest extends TestCase
{
    use RefreshDatabase;

    public function test_unauthenticated_users_can_read_posts_while_mutating_endpoints_return_401(): void
    {
        $post = Post::factory()->create();

        $this->getJson('/api/posts')
            ->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.id', $post->id)
            ->assertJsonPath('data.0.is_owner', false);

        $this->getJson('/api/posts?mine=1')
            ->assertStatus(200)
            ->assertJsonCount(0, 'data')
            ->assertJsonPath('meta.total', 0);

        $this->getJson("/api/posts/{$post->id}?track_view=0")
            ->assertStatus(200)
            ->assertJsonPath('data.id', $post->id)
            ->assertJsonPath('data.title', $post->title)
            ->assertJsonPath('data.is_owner', false);

        $protectedEndpoints = [
            ['post', '/api/posts', ['title' => 'Valid Post Title', 'content' => 'Valid post content with enough characters.']],
            ['put', "/api/posts/{$post->id}", ['title' => 'Updated Post Title', 'content' => 'Updated post content with enough characters.']],
            ['delete', "/api/posts/{$post->id}", []],
        ];

        foreach ($protectedEndpoints as [$method, $uri, $payload]) {
            $expectedUnauthenticated = $this->expectedMessagePayload(
                'Sesi Tidak Valid',
                'Silakan masuk terlebih dahulu untuk mengakses layanan redaksi.',
                401,
                $uri,
            );
            $jsonMethod = "{$method}Json";

            $this->{$jsonMethod}($uri, $payload)
                ->assertStatus(401)
                ->assertHeader('Content-Type', 'application/problem+json')
                ->assertExactJson($expectedUnauthenticated);

            $this->{$method}($uri, $payload)
                ->assertStatus(401)
                ->assertHeader('Content-Type', 'application/problem+json')
                ->assertExactJson($expectedUnauthenticated);
        }
    }

    public function test_authenticated_user_can_list_posts_with_server_side_pagination_and_ownership_flags(): void
    {
        $owner = User::factory()->create();
        $otherUser = User::factory()->create();

        for ($index = 1; $index <= 12; $index++) {
            Post::factory()
                ->for($index % 2 === 0 ? $owner : $otherUser)
                ->create();
        }

        $token = $this->issueTokenFor($owner);

        $pageOne = $this->withToken($token)
            ->getJson('/api/posts?per_page=5')
            ->assertStatus(200)
            ->assertJsonCount(5, 'data')
            ->assertJsonPath('meta.per_page', 5)
            ->assertJsonPath('meta.current_page', 1)
            ->assertJsonPath('meta.total', 12)
            ->assertJsonPath('meta.last_page', 3)
            ->assertJsonPath('links.prev', null)
            ->assertJsonStructure([
                'data' => ['*' => $this->postResourceStructure()],
                'links' => ['first', 'last', 'prev', 'next'],
                'meta' => ['current_page', 'last_page', 'per_page', 'total'],
            ]);

        $this->assertNotNull($pageOne->json('links.next'));

        $pageOneItems = $pageOne->json('data');
        $ownerFlags = array_column($pageOneItems, 'is_owner');
        $this->assertContains(true, $ownerFlags);
        $this->assertContains(false, $ownerFlags);

        foreach ($pageOneItems as $item) {
            $this->assertSame($item['user_id'] === $owner->id, $item['is_owner']);
            $this->assertSame($item['user_id'], $item['user']['id']);
        }

        $pageTwo = $this->withToken($token)
            ->getJson('/api/posts?per_page=5&page=2')
            ->assertStatus(200)
            ->assertJsonCount(5, 'data')
            ->assertJsonPath('meta.per_page', 5)
            ->assertJsonPath('meta.current_page', 2)
            ->assertJsonPath('meta.total', 12)
            ->assertJsonPath('meta.last_page', 3);

        $this->assertNotNull($pageTwo->json('links.prev'));
        $this->assertNotNull($pageTwo->json('links.next'));
        $this->assertEmpty(array_intersect(
            array_column($pageOneItems, 'id'),
            array_column($pageTwo->json('data'), 'id'),
        ));

        $this->withToken($token)
            ->getJson('/api/posts?per_page=10')
            ->assertStatus(200)
            ->assertJsonCount(10, 'data')
            ->assertJsonPath('meta.per_page', 10)
            ->assertJsonPath('meta.current_page', 1)
            ->assertJsonPath('meta.total', 12)
            ->assertJsonPath('meta.last_page', 2);

        $this->withToken($token)
            ->getJson('/api/posts?per_page=10&page=2')
            ->assertStatus(200)
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('meta.per_page', 10)
            ->assertJsonPath('meta.current_page', 2)
            ->assertJsonPath('meta.total', 12)
            ->assertJsonPath('meta.last_page', 2);
    }

    public function test_invalid_or_omitted_per_page_falls_back_to_ten(): void
    {
        $user = User::factory()->create();
        Post::factory()->count(12)->for($user)->create();

        $token = $this->issueTokenFor($user);

        foreach (['/api/posts', '/api/posts?per_page=25', '/api/posts?per_page=0', '/api/posts?per_page=invalid'] as $uri) {
            $this->withToken($token)
                ->getJson($uri)
                ->assertStatus(200)
                ->assertJsonCount(10, 'data')
                ->assertJsonPath('meta.per_page', 10)
                ->assertJsonPath('meta.current_page', 1)
                ->assertJsonPath('meta.total', 12)
                ->assertJsonPath('meta.last_page', 2);
        }
    }

    public function test_authenticated_user_can_view_post_detail_and_missing_post_returns_404(): void
    {
        $owner = User::factory()->create();
        $otherUser = User::factory()->create();
        $ownPost = Post::factory()->for($owner)->create();
        $otherPost = Post::factory()->for($otherUser)->create();

        $token = $this->issueTokenFor($owner);

        $this->withToken($token)
            ->getJson("/api/posts/{$ownPost->id}")
            ->assertStatus(200)
            ->assertJsonStructure(['data' => $this->postResourceStructure()])
            ->assertJsonPath('data.id', $ownPost->id)
            ->assertJsonPath('data.user_id', $owner->id)
            ->assertJsonPath('data.title', $ownPost->title)
            ->assertJsonPath('data.content', $ownPost->content)
            ->assertJsonPath('data.is_owner', true)
            ->assertJsonPath('data.user.id', $owner->id)
            ->assertJsonPath('data.user.email', $owner->email);

        $this->withToken($token)
            ->getJson("/api/posts/{$otherPost->id}")
            ->assertStatus(200)
            ->assertJsonPath('data.id', $otherPost->id)
            ->assertJsonPath('data.is_owner', false)
            ->assertJsonPath('data.user.id', $otherUser->id);

        $this->withToken($token)
            ->getJson('/api/posts/999999')
            ->assertStatus(404)
            ->assertHeader('Content-Type', 'application/problem+json')
            ->assertExactJson($this->expectedMessagePayload(
                'Artikel Tidak Ditemukan',
                'Artikel yang Anda cari tidak tersedia atau telah dihapus.',
                404,
                '/api/posts/999999',
            ));

        $this->withToken($token)
            ->getJson("/api/posts/{$ownPost->slug}")
            ->assertStatus(200)
            ->assertJsonPath('data.id', $ownPost->id)
            ->assertJsonPath('data.slug', $ownPost->slug);

        $this->withToken($token)
            ->getJson('/api/posts/bukan-angka')
            ->assertStatus(404)
            ->assertHeader('Content-Type', 'application/problem+json')
            ->assertExactJson($this->expectedMessagePayload(
                'Artikel Tidak Ditemukan',
                'Artikel yang Anda cari tidak tersedia atau telah dihapus.',
                404,
                '/api/posts/bukan-angka',
            ));
    }

    public function test_authenticated_user_can_create_post_and_invalid_input_returns_422(): void
    {
        $user = User::factory()->create();
        $token = $this->issueTokenFor($user);

        $this->withToken($token)
            ->postJson('/api/posts', [
                'title' => 'Artikel Arsitektur Laravel',
                'content' => 'Konten artikel yang valid dan cukup panjang untuk lulus validasi.',
            ])
            ->assertStatus(201)
            ->assertJson($this->expectedMessagePayload(
                'Artikel Tersimpan',
                'Artikel "Artikel Arsitektur Laravel" berhasil disimpan.',
                201,
                '/api/posts',
            ))
            ->assertJsonStructure([
                'type',
                'title',
                'status',
                'detail',
                'instance',
                'data' => $this->postResourceStructure(),
            ])
            ->assertJsonPath('data.user_id', $user->id)
            ->assertJsonPath('data.title', 'Artikel Arsitektur Laravel')
            ->assertJsonPath('data.is_owner', true)
            ->assertJsonPath('data.user.id', $user->id);

        $this->assertDatabaseHas('posts', [
            'user_id' => $user->id,
            'title' => 'Artikel Arsitektur Laravel',
        ]);

        $invalidPayloads = [
            [],
            ['title' => 'Hi', 'content' => 'Pendek'],
        ];

        $expectedValidation = $this->expectedMessagePayload(
            'Validasi Gagal',
            'Periksa kembali isian formulir yang ditandai sebelum melanjutkan.',
            422,
            '/api/posts',
        );

        foreach ($invalidPayloads as $payload) {
            $this->withToken($token)
                ->postJson('/api/posts', $payload)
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
                ->assertJsonValidationErrors(['title', 'content']);
        }

        $this->assertDatabaseCount('posts', 1);
    }

    public function test_only_post_owner_can_update_post_with_valid_payload(): void
    {
        $owner = User::factory()->create();
        $otherUser = User::factory()->create();
        $post = Post::factory()->for($owner)->create([
            'title' => 'Judul Awal',
            'content' => 'Konten awal artikel yang panjangnya mencukupi.',
        ]);

        $ownerToken = $this->issueTokenFor($owner);

        $this->withToken($ownerToken)
            ->putJson("/api/posts/{$post->id}", [
                'title' => 'No',
                'content' => 'Short',
            ])
            ->assertStatus(422)
            ->assertHeader('Content-Type', 'application/problem+json')
            ->assertJson($this->expectedMessagePayload(
                'Validasi Gagal',
                'Periksa kembali isian formulir yang ditandai sebelum melanjutkan.',
                422,
                "/api/posts/{$post->id}",
            ))
            ->assertJsonValidationErrors(['title', 'content']);

        $this->assertDatabaseHas('posts', [
            'id' => $post->id,
            'title' => 'Judul Awal',
        ]);

        $this->withToken($ownerToken)
            ->putJson("/api/posts/{$post->id}", [
                'title' => 'Judul Baru',
                'content' => 'Konten baru yang diperbarui dengan panjang memadai.',
            ])
            ->assertStatus(200)
            ->assertJson($this->expectedMessagePayload(
                'Artikel Diperbarui',
                'Perubahan pada artikel "Judul Baru" berhasil disimpan.',
                200,
                "/api/posts/{$post->id}",
            ))
            ->assertJsonStructure([
                'type',
                'title',
                'status',
                'detail',
                'instance',
                'data' => $this->postResourceStructure(),
            ])
            ->assertJsonPath('data.title', 'Judul Baru')
            ->assertJsonPath('data.is_owner', true);

        $this->assertDatabaseHas('posts', [
            'id' => $post->id,
            'title' => 'Judul Baru',
        ]);

        $this->withToken($ownerToken)
            ->putJson('/api/posts/999999', [
                'title' => 'Judul Tidak Ada',
                'content' => 'Konten valid untuk id yang tidak ditemukan di database.',
            ])
            ->assertStatus(404)
            ->assertHeader('Content-Type', 'application/problem+json')
            ->assertExactJson($this->expectedMessagePayload(
                'Artikel Tidak Ditemukan',
                'Artikel yang Anda cari tidak tersedia atau telah dihapus.',
                404,
                '/api/posts/999999',
            ));

        $this->app['auth']->forgetGuards();
        $otherToken = $this->issueTokenFor($otherUser);

        $this->withToken($otherToken)
            ->putJson("/api/posts/{$post->id}", [
                'title' => 'Judul Bajakan',
                'content' => 'Konten bajakan yang mencoba menimpa post orang lain.',
            ])
            ->assertStatus(403)
            ->assertHeader('Content-Type', 'application/problem+json')
            ->assertExactJson($this->expectedMessagePayload(
                'Akses Ditolak',
                'Anda tidak memiliki izin untuk mengubah atau menghapus artikel penulis lain.',
                403,
                "/api/posts/{$post->id}",
            ));

        $this->assertDatabaseHas('posts', [
            'id' => $post->id,
            'title' => 'Judul Baru',
        ]);
    }

    public function test_only_post_owner_can_delete_post(): void
    {
        $owner = User::factory()->create();
        $otherUser = User::factory()->create();
        $post = Post::factory()->for($owner)->create();

        $otherToken = $this->issueTokenFor($otherUser);

        $this->withToken($otherToken)
            ->deleteJson("/api/posts/{$post->id}")
            ->assertStatus(403)
            ->assertHeader('Content-Type', 'application/problem+json')
            ->assertExactJson($this->expectedMessagePayload(
                'Akses Ditolak',
                'Anda tidak memiliki izin untuk mengubah atau menghapus artikel penulis lain.',
                403,
                "/api/posts/{$post->id}",
            ));

        $this->assertDatabaseHas('posts', ['id' => $post->id]);

        $this->app['auth']->forgetGuards();
        $ownerToken = $this->issueTokenFor($owner);

        $this->withToken($ownerToken)
            ->deleteJson('/api/posts/999999')
            ->assertStatus(404)
            ->assertHeader('Content-Type', 'application/problem+json')
            ->assertExactJson($this->expectedMessagePayload(
                'Artikel Tidak Ditemukan',
                'Artikel yang Anda cari tidak tersedia atau telah dihapus.',
                404,
                '/api/posts/999999',
            ));

        $this->withToken($ownerToken)
            ->deleteJson("/api/posts/{$post->id}")
            ->assertStatus(200)
            ->assertExactJson($this->expectedMessagePayload(
                'Artikel Dihapus',
                'Artikel telah dihapus secara permanen.',
                200,
                "/api/posts/{$post->id}",
            ));

        $this->assertDatabaseMissing('posts', ['id' => $post->id]);
    }

    public function test_posts_can_be_searched_case_insensitively_across_title_and_content(): void
    {
        $user = User::factory()->create();
        $otherUser = User::factory()->create();

        $titleMatch = Post::factory()->for($user)->create([
            'title' => 'Laravel Sanctum Guide',
            'content' => 'Stateless API authentication walkthrough.',
        ]);

        $contentMatch = Post::factory()->for($otherUser)->create([
            'title' => 'Next.js App Router',
            'content' => 'Seamless integration with LARAVEL backend services.',
        ]);

        $dockerPost = Post::factory()->for($user)->create([
            'title' => 'Docker Compose Setup',
            'content' => 'Running PostgreSQL and OpenResty containers.',
        ]);

        $token = $this->issueTokenFor($user);

        $searchResponse = $this->withToken($token)
            ->getJson('/api/posts?search=lArAvEl')
            ->assertStatus(200)
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('meta.total', 2);

        $this->assertSame(
            [$contentMatch->id, $titleMatch->id],
            array_column($searchResponse->json('data'), 'id'),
        );

        $this->withToken($token)
            ->getJson('/api/posts?search='.urlencode('  docker  '))
            ->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.id', $dockerPost->id);

        $this->withToken($token)
            ->getJson('/api/posts?search='.urlencode('   '))
            ->assertStatus(200)
            ->assertJsonCount(3, 'data')
            ->assertJsonPath('meta.total', 3);

        $this->withToken($token)
            ->getJson('/api/posts?search=nonexistent-keyword')
            ->assertStatus(200)
            ->assertJsonCount(0, 'data')
            ->assertJsonPath('meta.total', 0);
    }

    public function test_posts_can_be_filtered_by_mine_and_sorted_oldest_or_latest(): void
    {
        $owner = User::factory()->create();
        $otherUser = User::factory()->create();

        $firstOther = Post::factory()->for($otherUser)->create();
        $firstOwner = Post::factory()->for($owner)->create();
        $secondOther = Post::factory()->for($otherUser)->create();
        $secondOwner = Post::factory()->for($owner)->create();

        $token = $this->issueTokenFor($owner);

        $latestResponse = $this->withToken($token)
            ->getJson('/api/posts')
            ->assertStatus(200)
            ->assertJsonPath('meta.total', 4);

        $this->assertSame(
            [$secondOwner->id, $secondOther->id, $firstOwner->id, $firstOther->id],
            array_column($latestResponse->json('data'), 'id'),
        );

        $oldestResponse = $this->withToken($token)
            ->getJson('/api/posts?sort=oldest')
            ->assertStatus(200)
            ->assertJsonPath('meta.total', 4);

        $this->assertSame(
            [$firstOther->id, $firstOwner->id, $secondOther->id, $secondOwner->id],
            array_column($oldestResponse->json('data'), 'id'),
        );

        $mineLatest = $this->withToken($token)
            ->getJson('/api/posts?mine=1')
            ->assertStatus(200)
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('meta.total', 2);

        $this->assertSame(
            [$secondOwner->id, $firstOwner->id],
            array_column($mineLatest->json('data'), 'id'),
        );

        foreach ($mineLatest->json('data') as $item) {
            $this->assertTrue($item['is_owner']);
            $this->assertSame($owner->id, $item['user_id']);
        }

        $mineOldest = $this->withToken($token)
            ->getJson('/api/posts?mine=true&sort=oldest')
            ->assertStatus(200)
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('meta.total', 2);

        $this->assertSame(
            [$firstOwner->id, $secondOwner->id],
            array_column($mineOldest->json('data'), 'id'),
        );

        $this->withToken($token)
            ->getJson('/api/posts?mine=0')
            ->assertStatus(200)
            ->assertJsonCount(4, 'data')
            ->assertJsonPath('meta.total', 4);
    }

    public function test_posts_support_combined_search_mine_sort_oldest_and_per_page_5(): void
    {
        $owner = User::factory()->create();
        $otherUser = User::factory()->create();

        $expectedOwnerPostIds = [];

        for ($index = 1; $index <= 7; $index++) {
            $expectedOwnerPostIds[] = Post::factory()->for($owner)->create([
                'title' => $index % 2 === 1 ? "Telemetry Report {$index}" : "Architecture Note {$index}",
                'content' => $index % 2 === 1 ? 'General system health summary.' : "Detailed TELEMETRY metrics batch {$index}.",
            ])->id;

            if ($index <= 3) {
                Post::factory()->for($otherUser)->create([
                    'title' => "Other Author Entry {$index}",
                    'content' => "Contains Telemetry keyword in content {$index}.",
                ]);
            }
        }

        Post::factory()->count(2)->for($owner)->create([
            'title' => 'Unrelated Release Notes',
            'content' => 'Nothing matching the filter keyword here.',
        ]);

        $token = $this->issueTokenFor($owner);

        $pageOne = $this->withToken($token)
            ->getJson('/api/posts?search=telemetry&mine=1&sort=oldest&per_page=5&page=1')
            ->assertStatus(200)
            ->assertJsonCount(5, 'data')
            ->assertJsonPath('meta.per_page', 5)
            ->assertJsonPath('meta.current_page', 1)
            ->assertJsonPath('meta.total', 7)
            ->assertJsonPath('meta.last_page', 2);

        $this->assertSame(
            array_slice($expectedOwnerPostIds, 0, 5),
            array_column($pageOne->json('data'), 'id'),
        );

        foreach ($pageOne->json('data') as $item) {
            $this->assertTrue($item['is_owner']);
            $this->assertSame($owner->id, $item['user_id']);
        }

        $pageTwo = $this->withToken($token)
            ->getJson('/api/posts?search=telemetry&mine=1&sort=oldest&per_page=5&page=2')
            ->assertStatus(200)
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('meta.per_page', 5)
            ->assertJsonPath('meta.current_page', 2)
            ->assertJsonPath('meta.total', 7)
            ->assertJsonPath('meta.last_page', 2);

        $this->assertSame(
            array_slice($expectedOwnerPostIds, 5, 2),
            array_column($pageTwo->json('data'), 'id'),
        );
    }

    public function test_user_can_create_and_update_posts_with_editorial_fields_and_validation(): void
    {
        $user = User::factory()->create();
        $token = $this->issueTokenFor($user);
        $svgBanner = 'data:image/svg+xml;utf8,'.rawurlencode('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 63"><rect width="120" height="63" fill="#0f172a"/></svg>');

        $draftResponse = $this->withToken($token)
            ->postJson('/api/posts', [
                'title' => 'Draf Editorial Dengan Sampul SVG',
                'content' => '<h2>Ringkasan</h2><p>Konten artikel editorial dengan struktur HTML lengkap dan rapi.</p>',
                'header_image' => $svgBanner,
                'status' => 'draft',
            ])
            ->assertStatus(201)
            ->assertJson($this->expectedMessagePayload(
                'Artikel Tersimpan',
                'Artikel "Draf Editorial Dengan Sampul SVG" berhasil disimpan.',
                201,
                '/api/posts',
            ))
            ->assertJsonStructure([
                'type',
                'title',
                'status',
                'detail',
                'instance',
                'data' => $this->postResourceStructure(),
            ])
            ->assertJsonPath('data.header_image', $svgBanner)
            ->assertJsonPath('data.status', 'draft')
            ->assertJsonPath('data.raw_status', 'draft')
            ->assertJsonPath('data.is_scheduled', false)
            ->assertJsonPath('data.views_count', 0);

        $draftId = $draftResponse->json('data.id');

        $this->assertDatabaseHas('posts', [
            'id' => $draftId,
            'status' => 'draft',
            'published_at' => null,
            'header_image' => $svgBanner,
        ]);

        $scheduledAt = now()->addDays(3)->startOfMinute();
        $scheduledResponse = $this->withToken($token)
            ->postJson('/api/posts', [
                'title' => 'Artikel Terjadwal Masa Depan',
                'content' => '<p>Artikel ini dijadwalkan terbit tiga hari mendatang secara otomatis.</p>',
                'status' => 'scheduled',
                'published_at' => $scheduledAt->toISOString(),
            ])
            ->assertStatus(201)
            ->assertJsonPath('data.status', 'scheduled')
            ->assertJsonPath('data.raw_status', 'scheduled')
            ->assertJsonPath('data.is_scheduled', true);

        $this->assertNotNull($scheduledResponse->json('data.published_at'));

        $defaultScheduledResponse = $this->withToken($token)
            ->postJson('/api/posts', [
                'title' => 'Artikel Terjadwal Tanpa Tanggal Eksplisit',
                'content' => '<p>Jika tanggal publikasi tidak dikirim, sistem menjadwalkan besok.</p>',
                'status' => 'scheduled',
            ])
            ->assertStatus(201)
            ->assertJsonPath('data.status', 'scheduled')
            ->assertJsonPath('data.is_scheduled', true);

        $this->assertNotNull($defaultScheduledResponse->json('data.published_at'));

        $this->withToken($token)
            ->putJson("/api/posts/{$draftId}", [
                'title' => 'Draf Resmi Diterbitkan',
                'content' => '<p>Konten artikel yang sudah siap diterbitkan ke publik hari ini.</p>',
                'header_image' => null,
                'status' => 'published',
            ])
            ->assertStatus(200)
            ->assertJsonPath('data.header_image', null)
            ->assertJsonPath('data.status', 'published')
            ->assertJsonPath('data.raw_status', 'published')
            ->assertJsonPath('data.is_scheduled', false);

        $updatedDraft = Post::findOrFail($draftId);
        $this->assertNotNull($updatedDraft->published_at);
        $this->assertNull($updatedDraft->header_image);

        $invalidResponse = $this->withToken($token)
            ->postJson('/api/posts', [
                'title' => 'Validasi Payload Editorial',
                'content' => 'Konten cukup panjang untuk menguji validasi field editorial tambahan.',
                'header_image' => 'https://contoh.id/'.str_repeat('a', 2049),
                'status' => 'archived',
                'published_at' => 'bukan-tanggal',
            ])
            ->assertStatus(422)
            ->assertHeader('Content-Type', 'application/problem+json')
            ->assertJson($this->expectedMessagePayload(
                'Validasi Gagal',
                'Periksa kembali isian formulir yang ditandai sebelum melanjutkan.',
                422,
                '/api/posts',
            ))
            ->assertJsonValidationErrors(['header_image', 'status', 'published_at']);

        $this->assertSame(
            'Tautan gambar header terlalu panjang.',
            $invalidResponse->json('errors.header_image.0'),
        );
        $this->assertSame(
            'Status artikel harus berupa draft, published, atau scheduled.',
            $invalidResponse->json('errors.status.0'),
        );
        $this->assertSame(
            'Tanggal publikasi harus berupa format tanggal yang valid.',
            $invalidResponse->json('errors.published_at.0'),
        );
    }

    public function test_posts_can_be_filtered_by_status_and_sorted_by_popularity(): void
    {
        $user = User::factory()->create();
        $token = $this->issueTokenFor($user);

        $publishedLow = Post::factory()->for($user)->create([
            'status' => 'published',
            'views_count' => 15,
        ]);
        $draftPost = Post::factory()->for($user)->create([
            'status' => 'draft',
            'published_at' => null,
            'views_count' => 0,
        ]);
        $scheduledPost = Post::factory()->for($user)->create([
            'status' => 'scheduled',
            'published_at' => now()->addDays(2),
            'views_count' => 5,
        ]);
        $publishedHigh = Post::factory()->for($user)->create([
            'status' => 'published',
            'views_count' => 120,
        ]);
        $publishedTie = Post::factory()->for($user)->create([
            'status' => 'published',
            'views_count' => 120,
        ]);

        $this->withToken($token)
            ->getJson('/api/posts?status=draft')
            ->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $draftPost->id)
            ->assertJsonPath('data.0.status', 'draft');

        $this->withToken($token)
            ->getJson('/api/posts?status=scheduled')
            ->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $scheduledPost->id)
            ->assertJsonPath('data.0.status', 'scheduled');

        $publishedOnly = $this->withToken($token)
            ->getJson('/api/posts?status=published&sort=popular')
            ->assertStatus(200)
            ->assertJsonCount(3, 'data');

        $this->assertSame(
            [$publishedTie->id, $publishedHigh->id, $publishedLow->id],
            array_column($publishedOnly->json('data'), 'id'),
        );

        $allPosts = $this->withToken($token)
            ->getJson('/api/posts?status=all&sort=popular')
            ->assertStatus(200)
            ->assertJsonCount(5, 'data');

        $this->assertSame(
            [$publishedTie->id, $publishedHigh->id, $publishedLow->id, $scheduledPost->id, $draftPost->id],
            array_column($allPosts->json('data'), 'id'),
        );
    }

    public function test_viewing_post_detail_tracks_daily_views_and_supports_track_view_zero(): void
    {
        $user = User::factory()->create();
        $token = $this->issueTokenFor($user);
        $post = Post::factory()->for($user)->create(['views_count' => 0]);

        $noTrackResponse = $this->withToken($token)
            ->getJson("/api/posts/{$post->id}?track_view=0")
            ->assertStatus(200)
            ->assertJsonPath('data.views_count', 0)
            ->assertJsonCount(14, 'data.daily_views');

        $this->assertSame(0, $noTrackResponse->json('data.daily_views.13.views'));
        $this->assertSame(now()->toDateString(), $noTrackResponse->json('data.daily_views.13.date'));
        $this->assertDatabaseCount('post_daily_views', 0);

        $this->withToken($token)
            ->getJson("/api/posts/{$post->id}")
            ->assertStatus(200)
            ->assertJsonPath('data.views_count', 1)
            ->assertJsonCount(14, 'data.daily_views')
            ->assertJsonPath('data.daily_views.13.views', 1);

        $secondView = $this->withToken($token)
            ->getJson("/api/posts/{$post->id}")
            ->assertStatus(200)
            ->assertJsonPath('data.views_count', 2)
            ->assertJsonCount(14, 'data.daily_views')
            ->assertJsonPath('data.daily_views.13.views', 2)
            ->assertJsonPath('data.daily_views.0.date', now()->subDays(13)->toDateString())
            ->assertJsonPath('data.daily_views.13.date', now()->toDateString());

        $this->assertMatchesRegularExpression(
            '/^\d{2} (Jan|Feb|Mar|Apr|Mei|Jun|Jul|Agu|Sep|Okt|Nov|Des)$/',
            $secondView->json('data.daily_views.13.label'),
        );

        $this->assertDatabaseHas('posts', [
            'id' => $post->id,
            'views_count' => 2,
        ]);
        $this->assertDatabaseHas('post_daily_views', [
            'post_id' => $post->id,
            'viewed_date' => now()->toDateString(),
            'views_count' => 2,
        ]);
    }

    public function test_due_scheduled_posts_are_automatically_promoted_to_published(): void
    {
        $user = User::factory()->create();
        $token = $this->issueTokenFor($user);

        $dueForIndex = Post::factory()->for($user)->create([
            'status' => 'scheduled',
            'published_at' => now()->subMinutes(5),
        ]);

        $dueForShow = Post::factory()->for($user)->create([
            'status' => 'scheduled',
            'published_at' => now()->subMinute(),
        ]);

        $futureScheduled = Post::factory()->for($user)->create([
            'status' => 'scheduled',
            'published_at' => now()->addDay(),
        ]);

        $this->withToken($token)
            ->getJson('/api/posts?status=published')
            ->assertStatus(200)
            ->assertJsonCount(2, 'data');

        $this->assertDatabaseHas('posts', ['id' => $dueForIndex->id, 'status' => 'published']);
        $this->assertDatabaseHas('posts', ['id' => $dueForShow->id, 'status' => 'published']);
        $this->assertDatabaseHas('posts', ['id' => $futureScheduled->id, 'status' => 'scheduled']);

        $anotherDue = Post::factory()->for($user)->create([
            'status' => 'scheduled',
            'published_at' => now()->subSeconds(10),
        ]);

        $this->withToken($token)
            ->getJson("/api/posts/{$anotherDue->id}?track_view=0")
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'published')
            ->assertJsonPath('data.raw_status', 'published')
            ->assertJsonPath('data.is_scheduled', false);

        $this->assertDatabaseHas('posts', ['id' => $anotherDue->id, 'status' => 'published']);
    }

    public function test_api_exception_handler_formats_403_and_404_exceptions_with_structured_messages(): void
    {
        Route::middleware('api')->group(function (): void {
            Route::get('/api/_test-forbidden', function (): void {
                throw new AuthorizationException;
            });

            Route::get('/api/_test-model-not-found', function (): void {
                throw new ModelNotFoundException;
            });
        });

        $this->getJson('/api/_test-forbidden')
            ->assertStatus(403)
            ->assertHeader('Content-Type', 'application/problem+json')
            ->assertExactJson($this->expectedMessagePayload(
                'Akses Ditolak',
                'Anda tidak memiliki izin untuk melakukan aksi ini.',
                403,
                '/api/_test-forbidden',
            ));

        $this->getJson('/api/_test-model-not-found')
            ->assertStatus(404)
            ->assertHeader('Content-Type', 'application/problem+json')
            ->assertExactJson($this->expectedMessagePayload(
                'Data Tidak Ditemukan',
                'Sumber daya atau artikel yang Anda minta tidak tersedia.',
                404,
                '/api/_test-model-not-found',
            ));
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

    public function test_posts_use_uuid_primary_keys_and_store_artikel_uploads_in_post_uuid_folder(): void
    {
        Storage::fake('public');

        $author = User::factory()->create();
        $token = $this->issueTokenFor($author);
        $draftUuid = (string) Str::uuid();

        $image = UploadedFile::fake()->image('cover.webp', 1200, 675);
        $uploadResponse = $this->withToken($token)->post('/api/uploads', [
            'file' => $image,
            'type' => 'artikel',
            'post_id' => $draftUuid,
        ]);

        $uploadResponse->assertCreated();
        $coverUrl = (string) $uploadResponse->json('url');

        $this->assertMatchesRegularExpression(
            '#/storage/uploads/artikel/'.preg_quote($draftUuid, '#').'/[0-9a-f-]{36}\.(webp|png|jpg)$#',
            $coverUrl,
        );

        $createResponse = $this->withToken($token)->postJson('/api/posts', [
            'id' => $draftUuid,
            'title' => 'Artikel dengan UUID dan Direktori Unggahan',
            'content' => '<p>Konten pengujian UUID primary key serta unggahan gambar artikel.</p>',
            'header_image' => $coverUrl,
            'status' => 'published',
        ]);

        $createResponse->assertCreated()
            ->assertJsonPath('data.id', $draftUuid);

        $this->assertTrue(Str::isUuid((string) $createResponse->json('data.id')));
        $this->getJson("/api/posts/{$draftUuid}?track_view=0")
            ->assertOk()
            ->assertJsonPath('data.id', $draftUuid);

        $relativeCoverPath = ltrim(Str::after((string) parse_url($coverUrl, PHP_URL_PATH), '/storage/'), '/');
        Storage::disk('public')->assertExists($relativeCoverPath);

        $this->withToken($token)->deleteJson("/api/posts/{$draftUuid}")->assertOk();
        Storage::disk('public')->assertMissing($relativeCoverPath);
    }

    private function issueTokenFor(User $user): string
    {
        return $user->createToken('test_token')->plainTextToken;
    }

    /**
     * Expected JSON keys returned by PostResource.
     *
     * @return array<int|string, mixed>
     */
    private function postResourceStructure(): array
    {
        return [
            'id',
            'user_id',
            'title',
            'content',
            'header_image',
            'status',
            'raw_status',
            'is_scheduled',
            'published_at',
            'views_count',
            'reading_time_minutes',
            'is_owner',
            'user' => ['id', 'name', 'email', 'is_current_user', 'created_at', 'updated_at'],
            'created_at',
            'updated_at',
        ];
    }
}
