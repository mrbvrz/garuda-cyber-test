<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\PostResource;
use App\Http\Resources\UserResource;
use App\Models\Post;
use App\Models\PostDailyView;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

class DashboardController extends Controller
{
    /**
     * Total archive counters for the "Total artikel" KPI card.
     */
    public function totalPosts(): JsonResponse
    {
        Post::promoteDueScheduledPosts();
        $statusCounts = $this->aggregateStatusCounts();

        return response()->json([
            'data' => [
                'total_posts' => Post::count(),
                'scheduled_posts' => (int) ($statusCounts['scheduled'] ?? 0),
                'draft_posts' => (int) ($statusCounts['draft'] ?? 0),
            ],
        ], 200);
    }

    /**
     * Personal post counters for the "Tulisan milik Anda" KPI card.
     */
    public function myPosts(Request $request): JsonResponse
    {
        Post::promoteDueScheduledPosts();
        $userId = $request->user()->id;
        $statusCounts = $this->aggregateStatusCounts($userId);

        return response()->json([
            'data' => [
                'my_posts' => Post::where('user_id', $userId)->count(),
                'my_published_posts' => (int) ($statusCounts['published'] ?? 0),
            ],
        ], 200);
    }

    /**
     * Reading counters for the "Total dibaca" KPI card.
     */
    public function views(Request $request): JsonResponse
    {
        Post::promoteDueScheduledPosts();
        $userId = $request->user()->id;

        $todayViews = PostDailyView::query()
            ->join('posts', 'posts.id', '=', 'post_daily_views.post_id')
            ->whereDate('post_daily_views.viewed_date', now()->toDateString())
            ->sum('post_daily_views.views_count');

        return response()->json([
            'data' => [
                'total_views' => (int) Post::sum('views_count'),
                'my_views' => (int) Post::where('user_id', $userId)->sum('views_count'),
                'today_views' => (int) $todayViews,
            ],
        ], 200);
    }

    /**
     * Registered author counter for the "Penulis terdaftar" KPI card.
     */
    public function usersCount(): JsonResponse
    {
        return response()->json([
            'data' => ['total_users' => User::count()],
        ], 200);
    }

    /**
     * Fourteen trailing daily view points for the daily views chart.
     */
    public function dailyViews(Request $request): JsonResponse
    {
        Post::promoteDueScheduledPosts();
        $userId = $request->user()->id;
        $startDate = now()->subDays(13)->toDateString();
        $today = now()->toDateString();

        $dailyRows = PostDailyView::query()
            ->join('posts', 'posts.id', '=', 'post_daily_views.post_id')
            ->whereDate('post_daily_views.viewed_date', '>=', $startDate)
            ->whereDate('post_daily_views.viewed_date', '<=', $today)
            ->groupBy('post_daily_views.viewed_date', 'posts.user_id')
            ->selectRaw('post_daily_views.viewed_date, posts.user_id, SUM(post_daily_views.views_count) as total_views')
            ->get();

        $viewsByDate = [];
        $myViewsByDate = [];

        foreach ($dailyRows as $row) {
            $dateKey = Carbon::parse($row->viewed_date)->toDateString();
            $count = (int) $row->total_views;
            $viewsByDate[$dateKey] = ($viewsByDate[$dateKey] ?? 0) + $count;

            if ((int) $row->user_id === (int) $userId) {
                $myViewsByDate[$dateKey] = ($myViewsByDate[$dateKey] ?? 0) + $count;
            }
        }

        $dailyViews = array_map(
            static function (Carbon $day) use ($viewsByDate, $myViewsByDate): array {
                $dateKey = $day->toDateString();

                return [
                    'date' => $dateKey,
                    'label' => PostDailyView::formatIndonesianLabel($day),
                    'views' => $viewsByDate[$dateKey] ?? 0,
                    'my_views' => $myViewsByDate[$dateKey] ?? 0,
                ];
            },
            PostDailyView::trailingDays(14),
        );

        return response()->json([
            'data' => ['daily_views' => $dailyViews],
        ], 200);
    }

    /**
     * Author contribution directory for the "Kontribusi seluruh penulis" card.
     */
    public function authors(): JsonResponse
    {
        Post::promoteDueScheduledPosts();

        $authors = User::withCount('posts')
            ->orderByDesc('posts_count')
            ->orderBy('id')
            ->get();

        return response()->json([
            'data' => ['authors' => UserResource::collection($authors)],
        ], 200);
    }

    /**
     * Personal status counters for the "Arsip saya" card.
     */
    public function myArchive(Request $request): JsonResponse
    {
        Post::promoteDueScheduledPosts();
        $userId = $request->user()->id;
        $statusCounts = $this->aggregateStatusCounts($userId);

        return response()->json([
            'data' => [
                'my_posts' => Post::where('user_id', $userId)->count(),
                'my_published_posts' => (int) ($statusCounts['published'] ?? 0),
                'my_draft_posts' => (int) ($statusCounts['draft'] ?? 0),
                'my_scheduled_posts' => (int) ($statusCounts['scheduled'] ?? 0),
            ],
        ], 200);
    }

    /**
     * Archive status counters for the "Distribusi Status Artikel" card.
     */
    public function statusCounts(): JsonResponse
    {
        Post::promoteDueScheduledPosts();
        $statusCounts = $this->aggregateStatusCounts();

        return response()->json([
            'data' => [
                'published_posts' => (int) ($statusCounts['published'] ?? 0),
                'draft_posts' => (int) ($statusCounts['draft'] ?? 0),
                'scheduled_posts' => (int) ($statusCounts['scheduled'] ?? 0),
            ],
        ], 200);
    }

    /**
     * Five latest posts for the "Artikel terbaru di arsip" card.
     */
    public function recentPosts(): JsonResponse
    {
        Post::promoteDueScheduledPosts();

        $recentPosts = Post::with('user')
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->limit(5)
            ->get();

        return response()->json([
            'data' => ['recent_posts' => PostResource::collection($recentPosts)],
        ], 200);
    }

    /**
     * Five most-read posts for the "Artikel Terpopuler" card.
     */
    public function topPosts(): JsonResponse
    {
        Post::promoteDueScheduledPosts();

        $topPosts = Post::with('user')
            ->orderByDesc('views_count')
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->limit(5)
            ->get();

        return response()->json([
            'data' => ['top_posts' => PostResource::collection($topPosts)],
        ], 200);
    }

    /**
     * Return a paginated, searchable directory of authors with post counts.
     */
    public function users(Request $request): AnonymousResourceCollection
    {
        $perPage = $this->resolvePerPage($request);
        $query = User::withCount('posts');

        $this->applyCaseInsensitiveSearch($query, $request, ['name', 'email']);

        $users = $query
            ->orderByDesc('posts_count')
            ->orderBy('id')
            ->paginate($perPage);

        return UserResource::collection($users);
    }

    private function aggregateStatusCounts(?int $userId = null): Collection
    {
        $query = Post::query()
            ->selectRaw('status, COUNT(*) as aggregate')
            ->groupBy('status');

        if ($userId !== null) {
            $query->where('user_id', $userId);
        }

        return $query->pluck('aggregate', 'status');
    }
}
