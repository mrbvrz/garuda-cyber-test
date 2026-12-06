<?php

use App\Models\Post;
use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;

use function Pest\Laravel\assertDatabaseHas;
use function Pest\Laravel\assertDatabaseMissing;
use function Pest\Laravel\deleteJson;
use function Pest\Laravel\getJson;
use function Pest\Laravel\postJson;
use function Pest\Laravel\putJson;

uses()->group('posts');

beforeEach(function () {
    app('auth')->forgetGuards();

    $this->user = User::factory()->create([
        'password' => Hash::make('password123'),
    ]);
    $this->otherUser = User::factory()->create([
        'password' => Hash::make('password123'),
    ]);

    Sanctum::actingAs($this->user);
});

describe('Post CRUD - Create', function () {
    test('authenticated user can create a post', function () {
        $response = postJson('/api/posts', [
            'title' => 'My First Post',
            'content' => 'This is the content of my first post.',
        ]);

        $response->assertStatus(201);
        $response->assertJsonStructure([
            'type',
            'title',
            'status',
            'detail',
            'instance',
            'data' => ['id', 'title', 'content', 'user_id', 'is_owner', 'created_at', 'updated_at'],
        ]);

        assertDatabaseHas('posts', [
            'title' => 'My First Post',
            'user_id' => $this->user->id,
        ]);
    });

    test('create post fails with 422 for missing title', function () {
        $response = postJson('/api/posts', [
            'content' => 'Content without title',
        ]);

        $response->assertStatus(422);
        $response->assertJsonValidationErrors(['title']);
    });

    test('create post fails with 422 for missing content', function () {
        $response = postJson('/api/posts', [
            'title' => 'Title without content',
        ]);

        $response->assertStatus(422);
        $response->assertJsonValidationErrors(['content']);
    });

    test('create post fails with 401 for unauthenticated user', function () {
        app('auth')->forgetGuards();

        $response = postJson('/api/posts', [
            'title' => 'Unauthorized Post',
            'content' => 'Should fail',
        ]);

        $response->assertStatus(401);
    });

    test('mass assignment protection on create ignores user_id', function () {
        $response = postJson('/api/posts', [
            'title' => 'Hacked Post',
            'content' => 'Trying to assign to another user',
            'user_id' => $this->otherUser->id,
        ]);

        $response->assertStatus(201);
        $post = Post::where('title', 'Hacked Post')->first();
        expect($post->user_id)->toBe($this->user->id);
    });
});

describe('Post CRUD - Read', function () {
    beforeEach(function () {
        $this->post = Post::factory()->create(['user_id' => $this->user->id]);
        $this->otherPost = Post::factory()->create(['user_id' => $this->otherUser->id]);
    });

    test('authenticated user can list their own posts with mine=1 pagination', function () {
        Post::factory()->count(15)->create(['user_id' => $this->user->id]);

        $response = getJson('/api/posts?mine=1');

        $response->assertStatus(200);
        $response->assertJsonStructure([
            'data' => [
                '*' => ['id', 'title', 'content', 'user_id', 'created_at', 'updated_at'],
            ],
            'links' => ['first', 'last', 'prev', 'next'],
            'meta' => ['current_page', 'from', 'last_page', 'per_page', 'to', 'total'],
        ]);

        foreach ($response->json('data') as $post) {
            expect($post['user_id'])->toBe($this->user->id);
        }
    });

    test('pagination respects per_page parameter', function () {
        Post::factory()->count(25)->create(['user_id' => $this->user->id]);

        $response = getJson('/api/posts?per_page=5');

        $response->assertStatus(200);
        expect(count($response->json('data')))->toBe(5);
        expect($response->json('meta.per_page'))->toBe(5);
    });

    test('user can view post detail and gets 404 for nonexistent post', function () {
        $response = getJson("/api/posts/{$this->post->id}");

        $response->assertStatus(200);
        $response->assertJsonPath('data.id', $this->post->id);
        $response->assertJsonPath('data.title', $this->post->title);

        getJson('/api/posts/999999')->assertStatus(404);
    });

    test('public listing works and unauthenticated mine=1 returns empty data', function () {
        app('auth')->forgetGuards();

        getJson('/api/posts')
            ->assertStatus(200)
            ->assertJsonStructure(['data', 'links', 'meta']);

        $mineResponse = getJson('/api/posts?mine=1');
        $mineResponse->assertStatus(200);
        expect($mineResponse->json('data'))->toBeEmpty();
    });

    test('public listing only shows published and due scheduled posts, never drafts or future scheduled', function () {
        app('auth')->forgetGuards();

        $draft = Post::factory()->create(['user_id' => $this->user->id, 'status' => 'draft', 'published_at' => null]);
        $futureScheduled = Post::factory()->create(['user_id' => $this->user->id, 'status' => 'scheduled', 'published_at' => now()->addDay()]);
        $dueScheduled = Post::factory()->create(['user_id' => $this->user->id, 'status' => 'scheduled', 'published_at' => now()->subMinute()]);

        $res = getJson('/api/posts?status=draft');
        $res->assertStatus(200);
        $ids = array_column($res->json('data'), 'id');

        expect($ids)->toContain($dueScheduled->id);
        expect($ids)->not->toContain($draft->id);
        expect($ids)->not->toContain($futureScheduled->id);

        getJson("/api/posts/{$draft->id}")->assertStatus(404);
        getJson("/api/posts/{$futureScheduled->id}")->assertStatus(404);
        getJson("/api/posts/{$dueScheduled->id}?track_view=0")->assertStatus(200);
    });
});

describe('Post CRUD - Update', function () {
    beforeEach(function () {
        $this->post = Post::factory()->create(['user_id' => $this->user->id]);
        $this->otherPost = Post::factory()->create(['user_id' => $this->otherUser->id]);
    });

    test('user can update their own post', function () {
        $response = putJson("/api/posts/{$this->post->id}", [
            'title' => 'Updated Title',
            'content' => 'Updated content',
        ]);

        $response->assertStatus(200);
        $response->assertJsonPath('data.title', 'Updated Title');

        $this->post->refresh();
        expect($this->post->title)->toBe('Updated Title');
    });

    test('update fails with 422 for empty title', function () {
        $response = putJson("/api/posts/{$this->post->id}", [
            'title' => '',
            'content' => 'Some content',
        ]);

        $response->assertStatus(422);
        $response->assertJsonValidationErrors(['title']);
    });

    test('user cannot update other users post (403)', function () {
        $response = putJson("/api/posts/{$this->otherPost->id}", [
            'title' => 'Hacked Title',
            'content' => 'Hacked content',
        ]);

        $response->assertStatus(403);

        $this->otherPost->refresh();
        expect($this->otherPost->title)->not->toBe('Hacked Title');
    });

    test('mass assignment protection on update ignores user_id', function () {
        $response = putJson("/api/posts/{$this->post->id}", [
            'title' => 'Valid Title',
            'content' => 'Valid content',
            'user_id' => $this->otherUser->id,
        ]);

        $response->assertStatus(200);
        $this->post->refresh();
        expect($this->post->user_id)->toBe($this->user->id);
    });

    test('unauthenticated user cannot update post (401)', function () {
        app('auth')->forgetGuards();

        $response = putJson("/api/posts/{$this->post->id}", [
            'title' => 'Unauthorized Update',
            'content' => 'Unauthorized content',
        ]);

        $response->assertStatus(401);
    });
});

describe('Post CRUD - Delete', function () {
    beforeEach(function () {
        $this->post = Post::factory()->create(['user_id' => $this->user->id]);
        $this->otherPost = Post::factory()->create(['user_id' => $this->otherUser->id]);
    });

    test('user can delete their own post', function () {
        $response = deleteJson("/api/posts/{$this->post->id}");

        $response->assertStatus(200);
        $response->assertJsonPath('title', 'Artikel Dihapus');

        assertDatabaseMissing('posts', ['id' => $this->post->id]);
    });

    test('user cannot delete other users post (403)', function () {
        $response = deleteJson("/api/posts/{$this->otherPost->id}");

        $response->assertStatus(403);
        assertDatabaseHas('posts', ['id' => $this->otherPost->id]);
    });

    test('unauthenticated user cannot delete post (401)', function () {
        app('auth')->forgetGuards();

        $response = deleteJson("/api/posts/{$this->post->id}");

        $response->assertStatus(401);
    });
});

describe('Post CRUD - Server-side Pagination', function () {
    test('pagination meta contains correct structure', function () {
        Post::factory()->count(50)->create(['user_id' => $this->user->id]);

        $response = getJson('/api/posts?page=2&per_page=10');

        $response->assertStatus(200);
        $meta = $response->json('meta');

        expect($meta['current_page'])->toBe(2);
        expect($meta['per_page'])->toBe(10);
        expect($meta['total'])->toBe(50);
        expect($meta['last_page'])->toBe(5);
        expect($meta['from'])->toBe(11);
        expect($meta['to'])->toBe(20);
    });

    test('links contain proper pagination URLs', function () {
        Post::factory()->count(25)->create(['user_id' => $this->user->id]);

        $response = getJson('/api/posts?page=2&per_page=10');

        $links = $response->json('links');

        expect($links['first'])->toContain('page=1');
        expect($links['last'])->toContain('page=3');
        expect($links['prev'])->toContain('page=1');
        expect($links['next'])->toContain('page=3');
    });

    test('empty page returns empty data with correct meta', function () {
        $response = getJson('/api/posts?page=999&per_page=10');

        $response->assertStatus(200);
        expect($response->json('data'))->toBeEmpty();
        expect($response->json('meta.current_page'))->toBe(999);
    });
});
