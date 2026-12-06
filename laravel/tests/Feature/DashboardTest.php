<?php

namespace Tests\Feature;

use App\Models\Post;
use App\Models\PostDailyView;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DashboardTest extends TestCase
{
    use RefreshDatabase;

    public function test_unauthenticated_requests_return_401_for_dashboard_endpoints(): void
    {
        $endpoints = [
            '/api/stats/total-posts',
            '/api/stats/my-posts',
            '/api/stats/views',
            '/api/stats/users',
            '/api/stats/daily-views',
            '/api/stats/authors',
            '/api/stats/my-archive',
            '/api/stats/status',
            '/api/stats/recent-posts',
            '/api/stats/top-posts',
            '/api/users',
        ];

        foreach ($endpoints as $uri) {
            $expectedUnauthenticated = [
                'type' => 'about:blank',
                'title' => 'Sesi Tidak Valid',
                'status' => 401,
                'detail' => 'Silakan masuk terlebih dahulu untuk mengakses layanan redaksi.',
                'instance' => $uri,
            ];

            $this->getJson($uri)
                ->assertStatus(401)
                ->assertHeader('Content-Type', 'application/problem+json')
                ->assertExactJson($expectedUnauthenticated);

            $this->get($uri)
                ->assertStatus(401)
                ->assertHeader('Content-Type', 'application/problem+json')
                ->assertExactJson($expectedUnauthenticated);
        }
    }

    public function test_authenticated_user_can_fetch_each_dashboard_card(): void
    {
        $currentUser = User::factory()->create(['name' => 'Nadira Kusuma']);
        $topAuthor = User::factory()->create(['name' => 'Raka Wijaya']);
        $inactiveAuthor = User::factory()->create(['name' => 'Sinta Dewi']);

        $createdPostIds = [];

        for ($index = 1; $index <= 5; $index++) {
            $createdPostIds[] = Post::factory()->for($topAuthor)->create()->id;
        }

        for ($index = 1; $index <= 3; $index++) {
            $createdPostIds[] = Post::factory()->for($currentUser)->create()->id;
        }

        $expectedRecentIds = array_reverse(array_slice($createdPostIds, -5));
        $token = $currentUser->createToken('test_token')->plainTextToken;

        $this->withToken($token)
            ->getJson('/api/stats/total-posts')
            ->assertStatus(200)
            ->assertExactJson([
                'data' => ['total_posts' => 8, 'scheduled_posts' => 0, 'draft_posts' => 0],
            ]);

        $this->withToken($token)
            ->getJson('/api/stats/my-posts')
            ->assertStatus(200)
            ->assertExactJson([
                'data' => ['my_posts' => 3, 'my_published_posts' => 3],
            ]);

        $this->withToken($token)
            ->getJson('/api/stats/users')
            ->assertStatus(200)
            ->assertExactJson(['data' => ['total_users' => 3]]);

        $this->withToken($token)
            ->getJson('/api/stats/views')
            ->assertStatus(200)
            ->assertExactJson([
                'data' => ['total_views' => 0, 'my_views' => 0, 'today_views' => 0],
            ]);

        $authorsResponse = $this->withToken($token)
            ->getJson('/api/stats/authors')
            ->assertStatus(200)
            ->assertJsonCount(3, 'data.authors')
            ->assertJsonStructure([
                'data' => [
                    'authors' => [
                        '*' => ['id', 'name', 'email', 'posts_count', 'is_current_user', 'created_at', 'updated_at'],
                    ],
                ],
            ]);

        $recentResponse = $this->withToken($token)
            ->getJson('/api/stats/recent-posts')
            ->assertStatus(200)
            ->assertJsonCount(5, 'data.recent_posts')
            ->assertJsonStructure([
                'data' => [
                    'recent_posts' => [
                        '*' => [
                            'id',
                            'user_id',
                            'title',
                            'content',
                            'is_owner',
                            'user' => ['id', 'name', 'email', 'is_current_user', 'created_at', 'updated_at'],
                            'created_at',
                            'updated_at',
                        ],
                    ],
                ],
            ]);

        $this->withToken($token)
            ->getJson('/api/stats/top-posts')
            ->assertStatus(200)
            ->assertJsonCount(5, 'data.top_posts');

        $authors = $authorsResponse->json('data.authors');
        $this->assertSame([$topAuthor->id, $currentUser->id, $inactiveAuthor->id], array_column($authors, 'id'));
        $this->assertSame([5, 3, 0], array_column($authors, 'posts_count'));
        $this->assertSame([false, true, false], array_column($authors, 'is_current_user'));

        $recentPosts = $recentResponse->json('data.recent_posts');
        $this->assertSame($expectedRecentIds, array_column($recentPosts, 'id'));

        foreach ($recentPosts as $post) {
            $this->assertSame($post['user_id'] === $currentUser->id, $post['is_owner']);
            $this->assertSame($post['user_id'] === $currentUser->id, $post['user']['is_current_user']);
        }
    }

    public function test_dashboard_cards_handle_empty_posts_cleanly(): void
    {
        $user = User::factory()->create();
        $token = $user->createToken('test_token')->plainTextToken;

        $this->withToken($token)
            ->getJson('/api/stats/total-posts')
            ->assertStatus(200)
            ->assertExactJson([
                'data' => ['total_posts' => 0, 'scheduled_posts' => 0, 'draft_posts' => 0],
            ]);

        $this->withToken($token)
            ->getJson('/api/stats/my-posts')
            ->assertStatus(200)
            ->assertExactJson([
                'data' => ['my_posts' => 0, 'my_published_posts' => 0],
            ]);

        $this->withToken($token)
            ->getJson('/api/stats/views')
            ->assertStatus(200)
            ->assertExactJson([
                'data' => ['total_views' => 0, 'my_views' => 0, 'today_views' => 0],
            ]);

        $this->withToken($token)
            ->getJson('/api/stats/users')
            ->assertStatus(200)
            ->assertExactJson(['data' => ['total_users' => 1]]);

        $this->withToken($token)
            ->getJson('/api/stats/status')
            ->assertStatus(200)
            ->assertExactJson([
                'data' => ['published_posts' => 0, 'draft_posts' => 0, 'scheduled_posts' => 0],
            ]);

        $this->withToken($token)
            ->getJson('/api/stats/my-archive')
            ->assertStatus(200)
            ->assertExactJson([
                'data' => [
                    'my_posts' => 0,
                    'my_published_posts' => 0,
                    'my_draft_posts' => 0,
                    'my_scheduled_posts' => 0,
                ],
            ]);

        $this->withToken($token)
            ->getJson('/api/stats/daily-views')
            ->assertStatus(200)
            ->assertJsonCount(14, 'data.daily_views');

        $this->withToken($token)
            ->getJson('/api/stats/top-posts')
            ->assertStatus(200)
            ->assertJsonCount(0, 'data.top_posts');

        $this->withToken($token)
            ->getJson('/api/stats/recent-posts')
            ->assertStatus(200)
            ->assertJsonCount(0, 'data.recent_posts');

        $this->withToken($token)
            ->getJson('/api/stats/authors')
            ->assertStatus(200)
            ->assertJsonCount(1, 'data.authors')
            ->assertJsonPath('data.authors.0.id', $user->id)
            ->assertJsonPath('data.authors.0.posts_count', 0)
            ->assertJsonPath('data.authors.0.is_current_user', true);
    }

    public function test_dashboard_cards_return_status_counts_daily_views_and_top_posts(): void
    {
        $currentUser = User::factory()->create(['name' => 'Nadira Kusuma']);
        $otherUser = User::factory()->create(['name' => 'Bagas Pratama']);

        $myTopPost = Post::factory()->for($currentUser)->create([
            'status' => 'published',
            'views_count' => 80,
        ]);
        $myDraftPost = Post::factory()->for($currentUser)->create([
            'status' => 'draft',
            'published_at' => null,
            'views_count' => 0,
        ]);
        $myDueScheduled = Post::factory()->for($currentUser)->create([
            'status' => 'scheduled',
            'published_at' => now()->subMinute(),
            'views_count' => 20,
        ]);

        $otherPopularPost = Post::factory()->for($otherUser)->create([
            'status' => 'published',
            'views_count' => 150,
        ]);
        $otherMidPost = Post::factory()->for($otherUser)->create([
            'status' => 'published',
            'views_count' => 45,
        ]);
        $otherLowPost = Post::factory()->for($otherUser)->create([
            'status' => 'published',
            'views_count' => 10,
        ]);
        $otherFutureScheduled = Post::factory()->for($otherUser)->create([
            'status' => 'scheduled',
            'published_at' => now()->addDays(2),
            'views_count' => 5,
        ]);

        $today = now()->toDateString();
        $threeDaysAgo = now()->subDays(3)->toDateString();
        $outsideWindow = now()->subDays(20)->toDateString();

        PostDailyView::create(['post_id' => $myTopPost->id, 'viewed_date' => $today, 'views_count' => 15]);
        PostDailyView::create(['post_id' => $myTopPost->id, 'viewed_date' => $threeDaysAgo, 'views_count' => 25]);
        PostDailyView::create(['post_id' => $myTopPost->id, 'viewed_date' => $outsideWindow, 'views_count' => 40]);

        PostDailyView::create(['post_id' => $otherPopularPost->id, 'viewed_date' => $today, 'views_count' => 30]);
        PostDailyView::create(['post_id' => $otherPopularPost->id, 'viewed_date' => $threeDaysAgo, 'views_count' => 120]);

        $token = $currentUser->createToken('test_token')->plainTextToken;

        $this->withToken($token)
            ->getJson('/api/stats/total-posts')
            ->assertStatus(200)
            ->assertExactJson([
                'data' => ['total_posts' => 7, 'scheduled_posts' => 1, 'draft_posts' => 1],
            ]);

        $this->withToken($token)
            ->getJson('/api/stats/my-posts')
            ->assertStatus(200)
            ->assertExactJson([
                'data' => ['my_posts' => 3, 'my_published_posts' => 2],
            ]);

        $this->withToken($token)
            ->getJson('/api/stats/views')
            ->assertStatus(200)
            ->assertExactJson([
                'data' => ['total_views' => 310, 'my_views' => 100, 'today_views' => 45],
            ]);

        $this->withToken($token)
            ->getJson('/api/stats/status')
            ->assertStatus(200)
            ->assertExactJson([
                'data' => ['published_posts' => 5, 'draft_posts' => 1, 'scheduled_posts' => 1],
            ]);

        $this->withToken($token)
            ->getJson('/api/stats/my-archive')
            ->assertStatus(200)
            ->assertExactJson([
                'data' => [
                    'my_posts' => 3,
                    'my_published_posts' => 2,
                    'my_draft_posts' => 1,
                    'my_scheduled_posts' => 0,
                ],
            ]);

        $dailyViewsResponse = $this->withToken($token)
            ->getJson('/api/stats/daily-views')
            ->assertStatus(200)
            ->assertJsonCount(14, 'data.daily_views')
            ->assertJsonStructure([
                'data' => [
                    'daily_views' => [
                        '*' => ['date', 'label', 'views', 'my_views'],
                    ],
                ],
            ]);

        $topPostsResponse = $this->withToken($token)
            ->getJson('/api/stats/top-posts')
            ->assertStatus(200)
            ->assertJsonCount(5, 'data.top_posts')
            ->assertJsonStructure([
                'data' => [
                    'top_posts' => [
                        '*' => ['id', 'title', 'status', 'views_count', 'reading_time_minutes', 'user'],
                    ],
                ],
            ]);

        $this->assertDatabaseHas('posts', [
            'id' => $myDueScheduled->id,
            'status' => 'published',
        ]);

        $dailyViews = $dailyViewsResponse->json('data.daily_views');
        $this->assertSame(now()->subDays(13)->toDateString(), $dailyViews[0]['date']);
        $this->assertSame($today, $dailyViews[13]['date']);
        $this->assertSame(45, $dailyViews[13]['views']);
        $this->assertSame(15, $dailyViews[13]['my_views']);

        $threeDaysAgoPoint = collect($dailyViews)->firstWhere('date', $threeDaysAgo);
        $this->assertNotNull($threeDaysAgoPoint);
        $this->assertSame(145, $threeDaysAgoPoint['views']);
        $this->assertSame(25, $threeDaysAgoPoint['my_views']);

        $this->assertSame(
            [$otherPopularPost->id, $myTopPost->id, $otherMidPost->id, $myDueScheduled->id, $otherLowPost->id],
            array_column($topPostsResponse->json('data.top_posts'), 'id'),
        );
        $this->assertNotContains($otherFutureScheduled->id, array_column($topPostsResponse->json('data.top_posts'), 'id'));
    }

    public function test_authenticated_user_can_list_users_with_pagination_and_search(): void
    {
        $currentUser = User::factory()->create([
            'name' => 'Nadira Kusuma',
            'email' => 'nadira@hsrtech.id',
        ]);
        $secondUser = User::factory()->create([
            'name' => 'Raka Wijaya',
            'email' => 'raka@engineering.id',
        ]);
        $thirdUser = User::factory()->create([
            'name' => 'Bima Pratama',
            'email' => 'bima@hsrtech.id',
        ]);
        $fourthUser = User::factory()->create([
            'name' => 'Dewi Lestari',
            'email' => 'dewi@engineering.id',
        ]);
        $fifthUser = User::factory()->create([
            'name' => 'Fajar Nugroho',
            'email' => 'fajar@ops.id',
        ]);
        $sixthUser = User::factory()->create([
            'name' => 'Citra Maharani',
            'email' => 'citra@ops.id',
        ]);
        $seventhUser = User::factory()->create([
            'name' => 'Gilang Saputra',
            'email' => 'gilang@ops.id',
        ]);

        Post::factory()->count(4)->for($thirdUser)->create();
        Post::factory()->count(2)->for($currentUser)->create();
        Post::factory()->count(2)->for($secondUser)->create();
        Post::factory()->count(1)->for($fourthUser)->create();

        $token = $currentUser->createToken('test_token')->plainTextToken;

        $pageOne = $this->withToken($token)
            ->getJson('/api/users?per_page=5&page=1')
            ->assertStatus(200)
            ->assertJsonCount(5, 'data')
            ->assertJsonPath('meta.per_page', 5)
            ->assertJsonPath('meta.current_page', 1)
            ->assertJsonPath('meta.total', 7)
            ->assertJsonPath('meta.last_page', 2)
            ->assertJsonStructure([
                'data' => [
                    '*' => ['id', 'name', 'email', 'posts_count', 'is_current_user', 'created_at', 'updated_at'],
                ],
                'links' => ['first', 'last', 'prev', 'next'],
                'meta' => ['current_page', 'last_page', 'per_page', 'total'],
            ]);

        $this->assertSame(
            [$thirdUser->id, $currentUser->id, $secondUser->id, $fourthUser->id, $fifthUser->id],
            array_column($pageOne->json('data'), 'id'),
        );
        $this->assertSame([4, 2, 2, 1, 0], array_column($pageOne->json('data'), 'posts_count'));
        $this->assertSame([false, true, false, false, false], array_column($pageOne->json('data'), 'is_current_user'));

        $pageTwo = $this->withToken($token)
            ->getJson('/api/users?per_page=5&page=2')
            ->assertStatus(200)
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('meta.per_page', 5)
            ->assertJsonPath('meta.current_page', 2)
            ->assertJsonPath('meta.total', 7)
            ->assertJsonPath('meta.last_page', 2);

        $this->assertSame(
            [$sixthUser->id, $seventhUser->id],
            array_column($pageTwo->json('data'), 'id'),
        );

        foreach (['/api/users', '/api/users?per_page=25'] as $uri) {
            $this->withToken($token)
                ->getJson($uri)
                ->assertStatus(200)
                ->assertJsonCount(7, 'data')
                ->assertJsonPath('meta.per_page', 10)
                ->assertJsonPath('meta.total', 7);
        }

        $nameSearch = $this->withToken($token)
            ->getJson('/api/users?search=NADIRA')
            ->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.id', $currentUser->id)
            ->assertJsonPath('data.0.posts_count', 2)
            ->assertJsonPath('data.0.is_current_user', true);

        $this->assertNotEmpty($nameSearch->json('data'));

        $emailSearch = $this->withToken($token)
            ->getJson('/api/users?search=ENGINEERING.ID')
            ->assertStatus(200)
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('meta.total', 2);

        $this->assertSame(
            [$secondUser->id, $fourthUser->id],
            array_column($emailSearch->json('data'), 'id'),
        );

        $this->withToken($token)
            ->getJson('/api/users?search=unknown-author')
            ->assertStatus(200)
            ->assertJsonCount(0, 'data')
            ->assertJsonPath('meta.total', 0);
    }
}
